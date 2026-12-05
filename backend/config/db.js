// backend/config/db.js
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

const tlsCa = process.env.DB_TLS_CA_B64;
const tlsServerName = process.env.DB_TLS_SERVER_NAME;

if (process.env.NODE_ENV === 'production' && (!tlsCa || !tlsServerName)) {
  throw new Error('DB_TLS_CA_B64 and DB_TLS_SERVER_NAME are required in production');
}

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306,
  ssl: tlsCa
    ? {
        ca: Buffer.from(tlsCa, 'base64').toString('utf8'),
        servername: tlsServerName,
        rejectUnauthorized: true
      }
    : undefined,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: '+05:30', // IST
  namedPlaceholders: true // Allows :param syntax
});

// Test Connection
pool.getConnection()
  .then(conn => {
    console.log('✅ MySQL Connected:', conn.threadId);
    conn.release();
  })
  .catch(err => {
    console.error('❌ MySQL Connection Failed:', err.message);
    process.exit(1);
  });

export default pool;