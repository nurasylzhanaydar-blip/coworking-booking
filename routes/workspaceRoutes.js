const express = require('express');
const pool = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

const router = express.Router();

// Барлық аймақтарды алу (Public)
router.get('/zones', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM zones ORDER BY id ASC');
    res.json(result.rows);
  } catch (err) {
    console.error('Zones GET қатесі:', err);
    res.status(500).json({ message: 'Аймақтарды жүктеу қатесі' });
  }
});

// Жаңа аймақ қосу (Тек Admin)
router.post('/zones', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  const { name, description } = req.body;
  if (!name) {
    return res.status(400).json({ message: 'Аймақ атауы міндетті' });
  }

  try {
    const result = await pool.query(
      'INSERT INTO zones (name, description) VALUES ($1, $2) RETURNING *',
      [name.trim(), description || null]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ message: 'Мұндай аймақ атауы бар' });
    }
    console.error('Zones POST қатесі:', err);
    res.status(500).json({ message: 'Аймақ қосу қатесі' });
  }
});

// Барлық жұмыс орындарын аймақ атауымен бірге алу (JOIN + zone_id сүзгісі)
router.get('/', async (req, res) => {
  const { zone_id } = req.query;

  try {
    let query = `
      SELECT
        w.id,
        w.zone_id,
        z.name AS zone_name,
        w.title,
        w.capacity,
        w.hourly_rate,
        w.is_available,
        w.created_at
      FROM workspaces w
      JOIN zones z ON w.zone_id = z.id
    `;
    const params = [];

    if (zone_id) {
      query += ' WHERE w.zone_id = $1';
      params.push(Number(zone_id));
    }

    query += ' ORDER BY w.id ASC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('Workspaces GET қатесі:', err);
    res.status(500).json({ message: 'Жұмыс орындарын жүктеу қатесі' });
  }
});

// Жаңа жұмыс орнын қосу (Тек Admin)
router.post('/', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  const { zone_id, title, capacity, hourly_rate, is_available } = req.body;

  if (!zone_id || !title || hourly_rate === undefined) {
    return res.status(400).json({
      message: 'zone_id, title және hourly_rate міндетті',
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO workspaces (zone_id, title, capacity, hourly_rate, is_available)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        Number(zone_id),
        title.trim(),
        Number(capacity) || 1,
        Number(hourly_rate),
        is_available !== undefined ? Boolean(is_available) : true,
      ]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Workspaces POST қатесі:', err);
    res.status(500).json({ message: 'Жұмыс орнын қосу қатесі' });
  }
});

// Жұмыс орнын жаңарту (Тек Admin)
router.put('/:id', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  const { id } = req.params;
  const { zone_id, title, capacity, hourly_rate, is_available } = req.body;

  try {
    const result = await pool.query(
      `UPDATE workspaces
       SET zone_id = COALESCE($1, zone_id),
           title = COALESCE($2, title),
           capacity = COALESCE($3, capacity),
           hourly_rate = COALESCE($4, hourly_rate),
           is_available = COALESCE($5, is_available)
       WHERE id = $6
       RETURNING *`,
      [
        zone_id !== undefined ? Number(zone_id) : null,
        title ? title.trim() : null,
        capacity !== undefined ? Number(capacity) : null,
        hourly_rate !== undefined ? Number(hourly_rate) : null,
        is_available !== undefined ? Boolean(is_available) : null,
        Number(id),
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Жұмыс орны табылмады' });
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Workspaces PUT қатесі:', err);
    res.status(500).json({ message: 'Жұмыс орнын жаңарту қатесі' });
  }
});

// Жұмыс орнын өшіру (Тек Admin)
router.delete('/:id', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      'DELETE FROM workspaces WHERE id = $1 RETURNING id',
      [Number(id)]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Жұмыс орны табылмады' });
    }

    res.json({ message: 'Жұмыс орны өшірілді', deletedId: result.rows[0].id });
  } catch (err) {
    console.error('Workspaces DELETE қатесі:', err);
    res.status(500).json({ message: 'Жұмыс орнын өшіру қатесі' });
  }
});

module.exports = router;