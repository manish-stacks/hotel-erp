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

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    doc.pipe(res);

    const NAVY = '#1e2030', ACCENT = '#4f46e5', GREY = '#6b7280', LINE = '#e5e7eb';
    const L = 40, R = 555, W = R - L;
    const money = (n) => 'INR ' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    // ── Header band ──
    doc.rect(0, 0, 595, 90).fill(NAVY);
    doc.fillColor('white').fontSize(22).font('Helvetica-Bold')
      .text(process.env.HOTEL_NAME || 'LuxStay Hotels & Resorts', L, 26);
    doc.fontSize(8.5).font('Helvetica').fillColor('#c7c9d9')
      .text(process.env.HOTEL_ADDRESS || 'New Delhi, India', L, 54)
      .text(`GSTIN: ${process.env.HOTEL_GSTIN || '07AAACL1234A1Z5'}   |   Phone: ${process.env.HOTEL_PHONE || '+91 11 4000 0000'}`, L, 67);
    doc.fillColor('white').fontSize(18).font('Helvetica-Bold').text('TAX INVOICE', L, 30, { width: W, align: 'right' });
    doc.fontSize(9).font('Helvetica').fillColor('#c7c9d9').text(inv.invoice_number, L, 56, { width: W, align: 'right' });

    // ── Bill-to / meta ──
    let y = 110;
    doc.fillColor(NAVY).fontSize(9).font('Helvetica-Bold').text('BILLED TO', L, y);
    doc.text('INVOICE DETAILS', 320, y);
    y += 15;
    doc.font('Helvetica').fillColor('#111').fontSize(10);
    doc.text(inv.guest_name || '', L, y, { width: 260 });
    doc.fillColor(GREY).fontSize(9)
      .text(inv.phone || '', L, y + 15)
      .text(inv.email || '', L, y + 28)
      .text(inv.gstin ? `GSTIN: ${inv.gstin}` : '', L, y + 41);

    const metaR = (label, val, dy) => {
      doc.fillColor(GREY).fontSize(9).font('Helvetica').text(label, 320, y + dy);
      doc.fillColor('#111').font('Helvetica-Bold').text(val || '-', 410, y + dy, { width: 145, align: 'right' });
    };
    metaR('Date', (inv.created_at ? String(inv.created_at).slice(0, 10) : ''), 0);
    metaR('Booking', inv.booking_ref || 'N/A', 14);
    metaR('Room', inv.room_number ? `${inv.room_number} (${inv.room_type || ''})` : 'N/A', 28);
    metaR('Status', String(inv.status || '').toUpperCase(), 42);

    // ── Items table ──
    y += 70;
    doc.rect(L, y, W, 22).fill(NAVY);
    doc.fillColor('white').fontSize(9).font('Helvetica-Bold');
    doc.text('DESCRIPTION', L + 10, y + 7);
    doc.text('QTY', 330, y + 7, { width: 40, align: 'right' });
    doc.text('RATE', 400, y + 7, { width: 70, align: 'right' });
    doc.text('AMOUNT', 475, y + 7, { width: 70, align: 'right' });
    y += 22;

    const typeLabel = { room: 'Accommodation', food: 'Food & Beverage', laundry: 'Laundry', tax: 'Taxes', other: 'Other' };
    const order = ['room', 'food', 'laundry', 'other', 'tax'];
    const grouped = {};
    items.forEach(it => { (grouped[it.item_type] || (grouped[it.item_type] = [])).push(it); });

    doc.font('Helvetica').fontSize(9);
    for (const type of order) {
      const list = grouped[type];
      if (!list || !list.length) continue;
      // section label
      doc.fillColor(ACCENT).fontSize(8).font('Helvetica-Bold').text((typeLabel[type] || type).toUpperCase(), L + 6, y + 5);
      y += 18;
      doc.font('Helvetica').fillColor('#111').fontSize(9);
      list.forEach((it, i) => {
        if (i % 2 === 0) { doc.rect(L, y, W, 18).fill('#f7f7fb'); doc.fillColor('#111'); }
        doc.fillColor('#111').text(it.description, L + 12, y + 5, { width: 300 });
        doc.text(String(it.quantity), 330, y + 5, { width: 40, align: 'right' });
        doc.text(money(it.unit_price), 390, y + 5, { width: 80, align: 'right' });
        doc.text(money(it.total), 470, y + 5, { width: 75, align: 'right' });
        y += 18;
      });
      y += 4;
      if (y > 680) { doc.addPage(); y = 50; }
    }

    // ── Totals ──
    doc.moveTo(L, y).lineTo(R, y).strokeColor(LINE).stroke();
    y += 10;
    const totRow = (label, val, opts = {}) => {
      doc.font(opts.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(opts.big ? 12 : 10)
        .fillColor(opts.color || '#111');
      doc.text(label, 330, y, { width: 120, align: 'right' });
      doc.text(money(val), 455, y, { width: 100, align: 'right' });
      y += opts.big ? 20 : 16;
    };
    totRow('Subtotal', inv.subtotal);
    totRow('CGST (6%)', inv.cgst_amount);
    totRow('SGST (6%)', inv.sgst_amount);
    doc.moveTo(330, y + 2).lineTo(R, y + 2).strokeColor(NAVY).stroke();
    y += 8;
    totRow('TOTAL', inv.total_amount, { bold: true, big: true, color: NAVY });
    totRow('Paid', inv.paid_amount, { color: '#0f7a52' });
    if (Number(inv.balance_due) > 0) totRow('Balance Due', inv.balance_due, { bold: true, color: '#b8382c' });

    // ── Footer ──
    doc.fontSize(8.5).font('Helvetica').fillColor(GREY)
      .text('Thank you for staying with us. We hope to welcome you again soon!', L, 770, { width: W, align: 'center' })
      .text(`SAC Code: ${process.env.HOTEL_SAC_CODE || '996311'}  |  This is a computer-generated invoice.`, L, 783, { width: W, align: 'center' });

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

async function getExpenseCategories(req, res, next) {
  try {
    const rows = await query('SELECT id, name FROM expense_categories ORDER BY name');
    return success(res, rows);
  } catch (err) { next(err); }
}

module.exports = { getInvoices, getInvoice, createInvoice, recordPayment, getInvoicePdf, getExpenses, createExpense, getExpenseCategories };
