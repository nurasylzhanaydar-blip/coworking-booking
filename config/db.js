const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

pool.on('connect', () => {
  console.log('PostgreSQL деректер қорына қосылды');
});

pool.on('error', (err) => {
  console.error('PostgreSQL қосылым қатесі:', err);
});

module.exports = pool;