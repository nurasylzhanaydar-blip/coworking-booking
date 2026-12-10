const express = require('express');
const pool = require('../config/db');
const authMiddleware = require('../middleware/authMiddleware');
const roleMiddleware = require('../middleware/roleMiddleware');

const router = express.Router();

// Жаңа брондау жасау (Авторизацияланған қолданушы)
router.post('/', authMiddleware, async (req, res) => {
  const { workspace_id, start_time, end_time } = req.body;
  const userId = req.user.id;

  if (!workspace_id || !start_time || !end_time) {
    return res.status(400).json({
      message: 'workspace_id, start_time және end_time міндетті',
    });
  }

  const start = new Date(start_time);
  const end = new Date(end_time);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return res.status(400).json({ message: 'Уақыт аралығы қате көрсетілген' });
  }

  const durationHours = (end - start) / (1000 * 60 * 60);
  if (durationHours < 0.5) {
    return res.status(400).json({ message: 'Ең кемі 30 минутқа брондауға болады' });
  }

  // Транзакция: жұмыс орнының жолы құлыпталады, сондықтан бір уақытта келген екі сұраныс
  // бір уақыт аралығын екі рет брондай алмайды (race condition).
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Жұмыс орнын және сағаттық бағасын алу (құлыппен)
    const wsResult = await client.query(
      'SELECT id, hourly_rate, is_available FROM workspaces WHERE id = $1 FOR UPDATE',
      [Number(workspace_id)]
    );

    if (wsResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Жұмыс орны табылмады' });
    }

    const workspace = wsResult.rows[0];
    if (!workspace.is_available) {
      await client.query('ROLLBACK');
      return res.status(400).json({ message: 'Бұл жұмыс орны уақытша қолжетімсіз' });
    }

    // 2. Сол уақыт аралығында қабаттасқан бронь бар-жоғын тексеру
    const overlapResult = await client.query(
      `SELECT id FROM bookings
       WHERE workspace_id = $1
         AND status != 'cancelled'
         AND start_time < $2
         AND end_time > $3`,
      [Number(workspace_id), end.toISOString(), start.toISOString()]
    );

    if (overlapResult.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        message: 'Бұл уақыт аралығында жұмыс орны бос емес',
      });
    }

    // 3. Жалпы бағаны есептеу және сақтау
    const totalPrice = Number((durationHours * Number(workspace.hourly_rate)).toFixed(2));

    const insertResult = await client.query(
      `INSERT INTO bookings (user_id, workspace_id, start_time, end_time, total_price, status)
       VALUES ($1, $2, $3, $4, $5, 'confirmed')
       RETURNING *`,
      [userId, Number(workspace_id), start.toISOString(), end.toISOString(), totalPrice]
    );

    await client.query('COMMIT');

    res.status(201).json({
      message: 'Брондау сәтті расталды',
      booking: insertResult.rows[0],
    });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Booking POST қатесі:', err);
    res.status(500).json({ message: 'Брондау кезінде қате шықты' });
  } finally {
    client.release();
  }
});

// Ағымдағы қолданушының өз брондары
router.get('/my', authMiddleware, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         b.id,
         b.start_time,
         b.end_time,
         b.total_price,
         b.status,
         w.title AS workspace_title,
         z.name AS zone_name
       FROM bookings b
       JOIN workspaces w ON b.workspace_id = w.id
       JOIN zones z ON w.zone_id = z.id
       WHERE b.user_id = $1
       ORDER BY b.start_time DESC`,
      [req.user.id]
    );

    res.json(result.rows);
  } catch (err) {
    console.error('My bookings GET қатесі:', err);
    res.status(500).json({ message: 'Брондауларды жүктеу қатесі' });
  }
});

// Броньды болдырмау (Өз броны болса немесе admin болса)
router.patch('/:id/cancel', authMiddleware, async (req, res) => {
  const { id } = req.params;

  try {
    const existing = await pool.query('SELECT * FROM bookings WHERE id = $1', [Number(id)]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ message: 'Брондау табылмады' });
    }

    const booking = existing.rows[0];
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Бұл броньды өзгертуге құқығыңыз жоқ' });
    }

    const updated = await pool.query(
      `UPDATE bookings SET status = 'cancelled' WHERE id = $1 RETURNING *`,
      [Number(id)]
    );

    res.json({ message: 'Брондау күші жойылды', booking: updated.rows[0] });
  } catch (err) {
    console.error('Cancel booking қатесі:', err);
    res.status(500).json({ message: 'Брондауды өзгерту қатесі' });
  }
});

// Барлық брондауларды көру (Тек Admin — 4 кестеден JOIN)
router.get('/all', authMiddleware, roleMiddleware('admin'), async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        b.id,
        b.start_time,
        b.end_time,
        b.total_price,
        b.status,
        u.full_name AS client_name,
        u.email AS client_email,
        w.title AS workspace_title,
        z.name AS zone_name
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      JOIN workspaces w ON b.workspace_id = w.id
      JOIN zones z ON w.zone_id = z.id
      ORDER BY b.created_at DESC
    `);

    res.json(result.rows);
  } catch (err) {
    console.error('All bookings GET қатесі:', err);
    res.status(500).json({ message: 'Жалпы брондауларды жүктеу қатесі' });
  }
});

module.exports = router;