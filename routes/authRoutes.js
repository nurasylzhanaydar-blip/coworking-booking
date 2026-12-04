const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');

const router = express.Router();

// Тіркелу (әрдайым 'user' рөлімен тіркеледі)
router.post('/register', async (req, res) => {
  const { full_name, email, password } = req.body;

  if (!full_name || !email || !password) {
    return res.status(400).json({ message: 'Аты-жөні, email және құпиясөз міндетті' });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: 'Құпиясөз кемінде 6 таңбадан тұруы керек' });
  }

  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [
      email.trim().toLowerCase(),
    ]);

    if (existing.rows.length > 0) {
      return res.status(409).json({ message: 'Бұл email тіркелген' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, 'user')
       RETURNING id, full_name, email, role, created_at`,
      [full_name.trim(), email.trim().toLowerCase(), passwordHash]
    );

    const user = result.rows[0];
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, full_name: user.full_name },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    return res.status(201).json({
      message: 'Тіркелу сәтті өтті',
      token,
      user,
    });
  } catch (err) {
    console.error('Register қатесі:', err);
    return res.status(500).json({ message: 'Сервер қатесі' });
  }
});

// Кіру (login) — 'user' және 'admin' екеуі де осы маршрутпен кіреді
router.post('/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email және құпиясөз енгізіңіз' });
  }

  try {
    const result = await pool.query(
      'SELECT id, full_name, email, password_hash, role FROM users WHERE email = $1',
      [email.trim().toLowerCase()]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ message: 'Email немесе құпиясөз қате' });
    }

    const user = result.rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({ message: 'Email немесе құпиясөз қате' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, full_name: user.full_name },
      process.env.JWT_SECRET,
      { expiresIn: '24h' }
    );

    return res.json({
      message: 'Жүйеге сәтті кірдіңіз',
      token,
      user: {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Login қатесі:', err);
    return res.status(500).json({ message: 'Сервер қатесі' });
  }
});

// Ағымдағы қолданушы ақпараты (токенді тексеру)
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, full_name, email, role, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Қолданушы табылмады' });
    }

    return res.json({ user: result.rows[0] });
  } catch (err) {
    console.error('Me қатесі:', err);
    return res.status(500).json({ message: 'Сервер қатесі' });
  }
});

module.exports = router;