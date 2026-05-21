// src/controllers/authController.js
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/database');

const generateToken = (user) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
  );

// POST /auth/register
const register = async (req, res, next) => {
  try {
    const { name, email, password, phone, address, role } = req.body;

    // Only admins can create admin/manager accounts
    const assignedRole =
      req.user?.role === 'admin' && role ? role : 'customer';

    const [existing] = await pool.execute(
      'SELECT id FROM users WHERE email = ?', [email]
    );
    if (existing.length) {
      return res.status(409).json({ success: false, message: 'Email already registered.' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const [result] = await pool.execute(
      `INSERT INTO users (name, email, password, phone, address, role)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, email, hashedPassword, phone || null, address || null, assignedRole]
    );

    const userId = result.insertId;

    // Create customer profile automatically
    if (assignedRole === 'customer') {
      await pool.execute(
        'INSERT INTO customers (user_id) VALUES (?)', [userId]
      );
    }

    const [userRow] = await pool.execute(
      'SELECT id, name, email, role, phone, created_at FROM users WHERE id = ?',
      [userId]
    );

    const token = generateToken(userRow[0]);

    res.status(201).json({
      success: true,
      message: 'Registration successful.',
      data: { user: userRow[0], token },
    });
  } catch (err) { next(err); }
};

// POST /auth/login
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const [rows] = await pool.execute(
      'SELECT id, name, email, password, role, is_active FROM users WHERE email = ?',
      [email]
    );

    if (!rows.length) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const user = rows[0];
    if (!user.is_active) {
      return res.status(403).json({ success: false, message: 'Account has been deactivated.' });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const token = generateToken(user);
    const { password: _, ...safeUser } = user;

    res.json({
      success: true,
      message: 'Login successful.',
      data: { user: safeUser, token },
    });
  } catch (err) { next(err); }
};

// GET /auth/me
const getMe = async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.name, u.email, u.role, u.phone, u.address, u.is_active,
              u.created_at, c.company, c.city
       FROM users u
       LEFT JOIN customers c ON c.user_id = u.id
       WHERE u.id = ?`,
      [req.user.id]
    );
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
};

// PUT /auth/change-password
const changePassword = async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body;

    const [rows] = await pool.execute(
      'SELECT password FROM users WHERE id = ?', [req.user.id]
    );

    const match = await bcrypt.compare(current_password, rows[0].password);
    if (!match) {
      return res.status(400).json({ success: false, message: 'Current password incorrect.' });
    }

    const hashed = await bcrypt.hash(new_password, 12);
    await pool.execute('UPDATE users SET password = ? WHERE id = ?', [hashed, req.user.id]);

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) { next(err); }
};

module.exports = { register, login, getMe, changePassword };
