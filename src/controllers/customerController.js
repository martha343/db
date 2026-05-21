// src/controllers/customerController.js
const { pool } = require('../config/database');

// GET /customers  (admin/manager only)
const getCustomers = async (req, res, next) => {
  try {
    const { q, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    let where = "u.role = 'customer' AND u.is_active = TRUE";
    const params = [];

    if (q) {
      where += ' AND (u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)';
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }

    const [rows] = await pool.execute(
      `SELECT u.id, u.name, u.email, u.phone, u.created_at,
              c.company, c.address, c.city, c.notes,
              COUNT(DISTINCT o.id) AS total_orders,
              COALESCE(SUM(o.total_amount), 0) AS total_spent
       FROM users u
       LEFT JOIN customers c ON c.user_id = u.id
       LEFT JOIN orders o ON o.customer_id = u.id
       WHERE ${where}
       GROUP BY u.id
       ORDER BY u.created_at DESC
       LIMIT ${parseInt(limit)} OFFSET ${offset}`,
      params
    );

    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM users u WHERE ${where}`, params
    );

    res.json({
      success: true,
      data: rows,
      pagination: { total, page: parseInt(page), limit: parseInt(limit), total_pages: Math.ceil(total / limit) },
    });
  } catch (err) { next(err); }
};

// GET /customers/:id
const getCustomer = async (req, res, next) => {
  try {
    // Customers can only view their own profile
    const targetId = req.params.id;
    if (req.user.role === 'customer' && req.user.id != targetId) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const [rows] = await pool.execute(
      `SELECT u.id, u.name, u.email, u.phone, u.address, u.created_at,
              c.company, c.city, c.notes
       FROM users u
       LEFT JOIN customers c ON c.user_id = u.id
       WHERE u.id = ? AND u.role = 'customer'`,
      [targetId]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Customer not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
};

// PUT /customers/:id
const updateCustomer = async (req, res, next) => {
  try {
    const targetId = req.params.id;
    if (req.user.role === 'customer' && req.user.id != targetId) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const { name, phone, address, company, city, notes } = req.body;

    await pool.execute(
      `UPDATE users SET
         name    = COALESCE(?, name),
         phone   = COALESCE(?, phone),
         address = COALESCE(?, address)
       WHERE id = ?`,
      [name||null, phone||null, address||null, targetId]
    );

    await pool.execute(
      `INSERT INTO customers (user_id, company, address, city, notes)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         company = COALESCE(VALUES(company), company),
         address = COALESCE(VALUES(address), address),
         city    = COALESCE(VALUES(city),    city),
         notes   = COALESCE(VALUES(notes),   notes)`,
      [targetId, company||null, address||null, city||null, notes||null]
    );

    const [rows] = await pool.execute(
      `SELECT u.id, u.name, u.email, u.phone, u.address, c.company, c.city, c.notes
       FROM users u LEFT JOIN customers c ON c.user_id = u.id
       WHERE u.id = ?`,
      [targetId]
    );
    res.json({ success: true, message: 'Customer updated.', data: rows[0] });
  } catch (err) { next(err); }
};

// DELETE /customers/:id  (admin only)
const deleteCustomer = async (req, res, next) => {
  try {
    const [result] = await pool.execute(
      "UPDATE users SET is_active = FALSE WHERE id = ? AND role = 'customer'",
      [req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Customer not found.' });
    res.json({ success: true, message: 'Customer deactivated.' });
  } catch (err) { next(err); }
};

// GET /customers/:id/orders
const getCustomerOrders = async (req, res, next) => {
  try {
    const targetId = req.params.id;
    if (req.user.role === 'customer' && req.user.id != targetId) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const [rows] = await pool.execute(
      `SELECT o.*, COUNT(oi.id) AS item_count
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE o.customer_id = ?
       GROUP BY o.id
       ORDER BY o.placed_at DESC`,
      [targetId]
    );
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

module.exports = { getCustomers, getCustomer, updateCustomer, deleteCustomer, getCustomerOrders };
