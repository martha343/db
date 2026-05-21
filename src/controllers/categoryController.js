// src/controllers/categoryController.js
const { pool } = require('../config/database');

const getCategories = async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT c.*, COUNT(p.id) AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = TRUE
       GROUP BY c.id ORDER BY c.name ASC`
    );
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
};

const createCategory = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const [result] = await pool.execute(
      'INSERT INTO categories (name, description) VALUES (?, ?)',
      [name, description || null]
    );
    const [rows] = await pool.execute('SELECT * FROM categories WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Category created.', data: rows[0] });
  } catch (err) { next(err); }
};

const updateCategory = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const [result] = await pool.execute(
      'UPDATE categories SET name = COALESCE(?, name), description = COALESCE(?, description) WHERE id = ?',
      [name||null, description||null, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Category not found.' });
    const [rows] = await pool.execute('SELECT * FROM categories WHERE id = ?', [req.params.id]);
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
};

const deleteCategory = async (req, res, next) => {
  try {
    const [[{ count }]] = await pool.execute(
      'SELECT COUNT(*) AS count FROM products WHERE category_id = ? AND is_active = TRUE',
      [req.params.id]
    );
    if (count > 0) return res.status(409).json({ success: false, message: `Cannot delete: ${count} active product(s) in this category.` });
    await pool.execute('DELETE FROM categories WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Category deleted.' });
  } catch (err) { next(err); }
};

module.exports = { getCategories, createCategory, updateCategory, deleteCategory };
