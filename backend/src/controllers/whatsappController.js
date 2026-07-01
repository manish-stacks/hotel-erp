// src/controllers/whatsappController.js
const axios  = require('axios');
const { query } = require('../config/database');
const { success, created, BadRequestError } = require('../utils/response');
const logger = require('../utils/logger');

const BASE_URL   = process.env.WHATSAPP_API_URL    || 'https://graph.facebook.com/v18.0';
const PHONE_ID   = process.env.WHATSAPP_PHONE_NUMBER_ID;
const TOKEN      = process.env.WHATSAPP_ACCESS_TOKEN;
const VERIFY_TOK = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;

const TEMPLATES = {
  booking_confirm:  'booking_confirmation',
  checkin_confirm:  'checkin_confirmation',
  checkout:         'checkout_summary',
  invoice:          'invoice_ready',
  payment_receipt:  'payment_receipt',
};

async function sendWhatsApp(phone, templateName, parameters = []) {
  if (!PHONE_ID || !TOKEN) {
    logger.warn('WhatsApp not configured — skipping send');
    return null;
  }
  try {
    const response = await axios.post(
      `${BASE_URL}/${PHONE_ID}/messages`,
      {
        messaging_product: 'whatsapp',
        to: phone.replace(/\D/g, ''),
        type: 'template',
        template: {
          name:     templateName,
          language: { code: 'en' },
          components: parameters.length ? [{
            type:       'body',
            parameters: parameters.map(p => ({ type: 'text', text: String(p) })),
          }] : [],
        },
      },
      { headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' } }
    );
    return response.data?.messages?.[0]?.id;
  } catch (err) {
    logger.error('WhatsApp send failed:', err.response?.data || err.message);
    return null;
  }
}

/**
 * POST /api/v1/whatsapp/send
 */
async function sendMessage(req, res, next) {
  try {
    const { guest_id, phone, message_type, parameters = [] } = req.body;
    if (!phone || !message_type) throw new BadRequestError('phone and message_type required');

    const templateName = TEMPLATES[message_type];
    if (!templateName)  throw new BadRequestError(`Unknown message_type: ${message_type}`);

    const msgId = await sendWhatsApp(phone, templateName, parameters);
    const status = msgId ? 'sent' : 'failed';

    await query(
      `INSERT INTO whatsapp_logs (guest_id,phone,message_type,template_name,status,provider_msg_id,sent_at)
       VALUES (?,?,?,?,?,?,NOW())`,
      [guest_id||null, phone, message_type, templateName, status, msgId||null]
    );

    return success(res, { status, provider_msg_id: msgId }, `WhatsApp ${status}`);
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/whatsapp/logs
 */
async function getLogs(req, res, next) {
  try {
    const rows = await query(
      `SELECT wl.*, g.name AS guest_name
       FROM whatsapp_logs wl LEFT JOIN guests g ON wl.guest_id=g.id
       ORDER BY wl.created_at DESC LIMIT 100`
    );
    return success(res, rows);
  } catch (err) { next(err); }
}

/**
 * GET /api/v1/whatsapp/webhook  (Meta verification)
 * POST /api/v1/whatsapp/webhook (Incoming messages)
 */
function webhook(req, res) {
  if (req.method === 'GET') {
    const mode      = req.query['hub.mode'];
    const token     = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];
    if (mode === 'subscribe' && token === VERIFY_TOK) {
      logger.info('WhatsApp webhook verified');
      return res.status(200).send(challenge);
    }
    return res.status(403).send('Forbidden');
  }
  // POST — incoming message/delivery receipt
  logger.info('WhatsApp webhook event:', JSON.stringify(req.body).slice(0, 200));
  res.status(200).send('EVENT_RECEIVED');
}

// ─── Helper: send booking confirmation ───────────────────────
async function sendBookingConfirmation(guestId, phone, guestName, bookingRef, roomType, checkin, checkout) {
  await sendWhatsApp(phone, TEMPLATES.booking_confirm, [guestName, bookingRef, roomType, checkin, checkout]);
  await query(
    `INSERT INTO whatsapp_logs (guest_id,phone,message_type,template_name,status,sent_at)
     VALUES (?,?,'booking_confirm',?,'sent',NOW())`,
    [guestId, phone, TEMPLATES.booking_confirm]
  );
}

module.exports = { sendMessage, getLogs, webhook, sendBookingConfirmation };
