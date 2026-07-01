// src/controllers/billingController.js
const { query, transaction } = require('../config/database');
const PDFDocument = require('pdfkit');
const { success, created, paginated, NotFoundError, BadRequestError } = require('../utils/response');

async function getInvoices(req, res, next) {
  try {
    const { status, guest_id, from, to, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const where  = ['1=1'];
    const params = [];
    if (status)   { where.push('i.status = ?');              params.push(status); }
    if (guest_id) { where.push('i.guest_id = ?');             params.push(guest_id); }
    if (from)     { where.push('DATE(i.created_at) >= ?');    params.push(from); }
    if (to)       { where.push('DATE(i.created_at) <= ?');    params.push(to); }

    const baseSQL = `FROM invoices i JOIN guests g ON i.guest_id = g.id WHERE ${where.join(' AND ')}`;
    const [{ total }] = await query(`SELECT COUNT(*) AS total ${baseSQL}`, params);
    const rows = await query(
      `SELECT i.id, i.invoice_number, i.invoice_type, i.status,
              i.subtotal, i.total_amount, i.paid_amount, i.balance_due, i.created_at,
              g.name AS guest_name, g.phone AS guest_phone
       ${baseSQL} ORDER BY i.created_at DESC LIMIT ? OFFSET ?`,
      [...params, parseInt(limit), offset]
    );
    return paginated(res, rows, total, page, limit);
  } catch (err) { next(err); }
}

async function getInvoice(req, res, next) {
  try {
    const [inv] = await query(
      `SELECT i.*, g.name AS guest_name, g.phone, g.email, g.address, g.gstin,
              b.booking_ref, r.room_number
       FROM invoices i JOIN guests g ON i.guest_id = g.id
       LEFT JOIN bookings b ON i.booking_id = b.id
       LEFT JOIN rooms r ON b.room_id = r.id
       WHERE i.id = ?`,
      [req.params.id]
    );
    if (!inv) throw new NotFoundError('Invoice not found');
    const items = await query('SELECT * FROM invoice_items WHERE invoice_id = ?', [inv.id]);
    const payments = await query(
      `SELECT p.*, u.name AS received_by_name
       FROM payments p LEFT JOIN users u ON p.received_by = u.id
       WHERE p.invoice_id = ? ORDER BY p.payment_date`,
      [inv.id]
    );
    return success(res, { ...inv, items, payments });
  } catch (err) { next(err); }
}

async function createInvoice(req, res, next) {
  try {
    const { booking_id, guest_id, invoice_type, items: lineItems, discount_amount = 0 } = req.body;
    if (!guest_id || !invoice_type || !lineItems?.length)
      throw new BadRequestError('guest_id, invoice_type, items required');

    const subtotal = lineItems.reduce((s, i) => s + (i.quantity || 1) * i.unit_price, 0);
    const taxable  = subtotal - discount_amount;
    const cgst     = +(taxable * 0.06).toFixed(2);
    const sgst     = +(taxable * 0.06).toFixed(2);
    const total    = +(taxable + cgst + sgst).toFixed(2);
    const invNo    = 'INV-' + new Date().getFullYear() + '-' + Date.now().toString().slice(-6);

    const id = await transaction(async (conn) => {
      const [r] = await conn.execute(
        `INSERT INTO invoices
           (invoice_number, invoice_type, booking_id, guest_id, subtotal, discount_amount,
            cgst_amount, sgst_amount, total_amount, status, created_by)
         VALUES (?,?,?,?,?,?,?,?,?,'issued',?)`,
        [invNo, invoice_type, booking_id||null, guest_id, subtotal, discount_amount,
         cgst, sgst, total, req.user.id]
      );
      for (const item of lineItems) {
        await conn.execute(
          'INSERT INTO invoice_items (invoice_id,description,item_type,quantity,unit_price,total) VALUES (?,?,?,?,?,?)',
          [r.insertId, item.description, item.item_type||'other',
           item.quantity||1, item.unit_price, (item.quantity||1)*item.unit_price]
        );
      }
      return r.insertId;
    });
    return created(res, { id, invoice_number: invNo, total_amount: total }, 'Invoice created');
  } catch (err) { next(err); }
}

async function recordPayment(req, res, next) {
  try {
    const { amount, payment_mode, transaction_ref, notes } = req.body;
    if (!amount || !payment_mode) throw new BadRequestError('amount and payment_mode required');

    const [inv] = await query('SELECT id, total_amount, paid_amount, status FROM invoices WHERE id = ?', [req.params.id]);
    if (!inv) throw new NotFoundError('Invoice not found');
    if (inv.status === 'paid') throw new BadRequestError('Invoice already fully paid');

    await transaction(async (conn) => {
      await conn.execute(
        `INSERT INTO payments (invoice_id,amount,payment_mode,transaction_ref,received_by,notes)
         VALUES (?,?,?,?,?,?)`,
        [inv.id, amount, payment_mode, transaction_ref||null, req.user.id, notes||null]
      );
      const newPaid = parseFloat(inv.paid_amount) + parseFloat(amount);
      const newStatus = newPaid >= parseFloat(inv.total_amount) ? 'paid' : 'partial';
      await conn.execute(
        'UPDATE invoices SET paid_amount = ?, status = ? WHERE id = ?',
        [newPaid, newStatus, inv.id]
      );
    });
    return success(res, {}, 'Payment recorded');
  } catch (err) { next(err); }
}

async function getInvoicePdf(req, res, next) {
  try {
    const [inv] = await query(
      `SELECT i.*, g.name AS guest_name, g.phone, g.email, g.gstin, g.address,
              b.booking_ref, r.room_number, rt.name AS room_type
       FROM invoices i JOIN guests g ON i.guest_id = g.id
       LEFT JOIN bookings b ON i.booking_id = b.id
       LEFT JOIN rooms r ON b.room_id = r.id
       LEFT JOIN room_types rt ON r.room_type_id = rt.id
       WHERE i.id = ?`,
      [req.params.id]
    );
    if (!inv) throw new NotFoundError('Invoice not found');

    const items = await query('SELECT * FROM invoice_items WHERE invoice_id = ?', [inv.id]);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="Invoice-${inv.invoice_number}.pdf"`);

    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    doc.pipe(res);

    // Header
    doc.fontSize(22).font('Helvetica-Bold').text(process.env.HOTEL_NAME || 'LuxStay Hotels', { align: 'center' });
    doc.fontSize(10).font('Helvetica').text(process.env.HOTEL_ADDRESS || '', { align: 'center' });
    doc.text(`GSTIN: ${process.env.HOTEL_GSTIN || ''} | Phone: ${process.env.HOTEL_PHONE || ''}`, { align: 'center' });
    doc.moveDown();
    doc.fontSize(16).font('Helvetica-Bold').text('TAX INVOICE', { align: 'center' });
    doc.moveDown(0.5);

    // Invoice meta
    doc.fontSize(10).font('Helvetica');
    const col1x = 50, col2x = 350;
    doc.text(`Invoice No: ${inv.invoice_number}`, col1x); doc.moveUp(); doc.text(`Date: ${inv.created_at?.slice(0,10)}`, col2x);
    doc.text(`Guest: ${inv.guest_name}`, col1x);          doc.moveUp(); doc.text(`Room: ${inv.room_number || 'N/A'}`, col2x);
    doc.text(`Phone: ${inv.phone}`, col1x);               doc.moveUp(); doc.text(`Booking: ${inv.booking_ref || 'N/A'}`, col2x);
    if (inv.gstin) doc.text(`Guest GSTIN: ${inv.gstin}`, col1x);
    doc.moveDown();

    // Table header
    doc.rect(50, doc.y, 495, 20).fill('#1e2030').fillColor('white');
    const y = doc.y + 5;
    doc.fontSize(9).text('Description', 55, y);
    doc.text('Qty', 290, y); doc.text('Rate', 340, y); doc.text('Amount', 430, y);
    doc.fillColor('black').moveDown(1.5);

    let rowY = doc.y;
    items.forEach((item, i) => {
      const bg = i % 2 === 0 ? '#f8f8f8' : '#ffffff';
      doc.rect(50, rowY, 495, 18).fill(bg).fillColor('black');
      doc.fontSize(9).text(item.description, 55, rowY + 4);
      doc.text(String(item.quantity), 290, rowY + 4);
      doc.text(`₹${parseFloat(item.unit_price).toLocaleString('en-IN')}`, 330, rowY + 4);
      doc.text(`₹${parseFloat(item.total).toLocaleString('en-IN')}`, 420, rowY + 4);
      rowY += 20;
    });

    doc.moveDown(2);
    const summaryX = 350;
    doc.fontSize(10);
    doc.text(`Subtotal:`,     summaryX).moveUp().text(`₹${parseFloat(inv.subtotal).toLocaleString('en-IN')}`, 480, doc.y, { width: 60, align: 'right' });
    doc.text(`CGST (6%):`,    summaryX).moveUp().text(`₹${parseFloat(inv.cgst_amount).toLocaleString('en-IN')}`, 480, doc.y, { width: 60, align: 'right' });
    doc.text(`SGST (6%):`,    summaryX).moveUp().text(`₹${parseFloat(inv.sgst_amount).toLocaleString('en-IN')}`, 480, doc.y, { width: 60, align: 'right' });
    doc.rect(summaryX, doc.y, 200, 1).fill('#333').fill('black');
    doc.moveDown(0.3).font('Helvetica-Bold').fontSize(12);
    doc.text(`Total:`,        summaryX).moveUp().text(`₹${parseFloat(inv.total_amount).toLocaleString('en-IN')}`, 480, doc.y, { width: 60, align: 'right' });
    doc.font('Helvetica').fontSize(10);
    doc.text(`Paid:`,         summaryX).moveUp().text(`₹${parseFloat(inv.paid_amount).toLocaleString('en-IN')}`, 480, doc.y, { width: 60, align: 'right' });
    doc.text(`Balance Due:`,  summaryX).moveUp().text(`₹${parseFloat(inv.balance_due).toLocaleString('en-IN')}`, 480, doc.y, { width: 60, align: 'right' });

    doc.moveDown(3).fontSize(9).text('Thank you for staying with us!', { align: 'center' });
    doc.text(`SAC Code: ${process.env.HOTEL_SAC_CODE || '996311'} | Subject to ${process.env.HOTEL_ADDRESS ? 'Mumbai' : 'local'} jurisdiction`, { align: 'center' });
    doc.end();
  } catch (err) { next(err); }
}

async function getExpenses(req, res, next) {
  try {
    const { from, to, category_id } = req.query;
    const where = ['1=1']; const params = [];
    if (from)        { where.push('e.expense_date >= ?'); params.push(from); }
    if (to)          { where.push('e.expense_date <= ?'); params.push(to); }
    if (category_id) { where.push('e.category_id = ?');   params.push(category_id); }
    const rows = await query(
      `SELECT e.*, ec.name AS category_name, u.name AS created_by_name
       FROM expenses e JOIN expense_categories ec ON e.category_id = ec.id
       LEFT JOIN users u ON e.created_by = u.id
       WHERE ${where.join(' AND ')} ORDER BY e.expense_date DESC`,
      params
    );
    return success(res, rows);
  } catch (err) { next(err); }
}

async function createExpense(req, res, next) {
  try {
    const { category_id, description, amount, expense_date, payment_mode, notes } = req.body;
    if (!category_id || !description || !amount || !expense_date || !payment_mode)
      throw new BadRequestError('category_id, description, amount, expense_date, payment_mode required');
    const result = await query(
      `INSERT INTO expenses (category_id,description,amount,expense_date,payment_mode,notes,created_by)
       VALUES (?,?,?,?,?,?,?)`,
      [category_id, description, amount, expense_date, payment_mode, notes||null, req.user.id]
    );
    return created(res, { id: result.insertId }, 'Expense recorded');
  } catch (err) { next(err); }
}

module.exports = { getInvoices, getInvoice, createInvoice, recordPayment, getInvoicePdf, getExpenses, createExpense };
