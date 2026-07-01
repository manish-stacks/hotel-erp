// src/config/database.js
const mysql = require('mysql2/promise');
const logger = require('../utils/logger');

const pool = mysql.createPool({
  host:               process.env.DB_HOST     || 'localhost',
  port:               parseInt(process.env.DB_PORT || '3306'),
  user:               process.env.DB_USER,
  password:           process.env.DB_PASSWORD,
  database:           process.env.DB_NAME     || 'luxstay',
  waitForConnections: true,
  connectionLimit:    parseInt(process.env.DB_POOL_MAX || '10'),
  queueLimit:         0,
  timezone:           '+05:30',
  charset:            'utf8mb4',
  dateStrings:        true,
});

pool.getConnection()
  .then(conn => {
    logger.info('✅ MySQL connected successfully');
    conn.release();
  })
  .catch(err => {
    logger.error('❌ MySQL connection failed:', err.message);
    process.exit(1);
  });

/**
 * Execute a query with automatic connection handling.
 * @param {string} sql
 * @param {Array}  params
 * @returns {Promise<Array>}
 */
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Run multiple queries in a single transaction.
 * @param {Function} callback - receives `conn`, must throw on failure
 */
async function transaction(callback) {
  const conn = await pool.getConnection();
  await conn.beginTransaction();
  try {
    const result = await callback(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { pool, query, transaction };
