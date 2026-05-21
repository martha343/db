// src/controllers/productController.js
const { pool } = require('../config/database');

// ─── Helper: build WHERE clause from filters ──────────────────
const buildFilters = (q) => {
  const conditions = ['p.is_active = TRUE'];
  const params = [];

  if (q.q) {
    conditions.push('(p.name LIKE ? OR p.description LIKE ?)');
    params.push(`%${q.q}%`, `%${q.q}%`);
  }
  if (q.category_id) { conditions.push('p.category_id = ?'); params.push(q.category_id); }
  if (q.min_price)   { conditions.push('p.price >= ?');       params.push(q.min_price); }
  if (q.max_price)   { conditions.push('p.price <= ?');       params.push(q.max_price); }
  if (q.min_qty)     { conditions.push('p.quantity >= ?');    params.push(q.min_qty); }
  if (q.max_qty)     { conditions.push('p.quantity <= ?');    params.push(q.max_qty); }

  return { where: conditions.join(' AND '), params };
};

// GET /products  (search + filter + sort + paginate)
const getProducts = async (req, res, next) => {
  try {
    const {
      sort_by = 'created_at',
      order   = 'DESC',
      page    = 1,
      limit   = 20,
    } = req.query;

    const allowedSort = { name: 'p.name', price: 'p.price', quantity: 'p.quantity', created_at: 'p.created_at' };
    const sortCol  = allowedSort[sort_by] || 'p.created_at';
    const sortDir  = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    const offset   = (parseInt(page) - 1) * parseInt(limit);

    const { where, params } = buildFilters(req.query);

    const [rows] = await pool.execute(
      `SELECT p.id, p.name, p.description, p.price, p.quantity, p.unit,
              p.reorder_level, p.created_at,
              c.id AS category_id, c.name AS category_name,
              CASE WHEN p.quantity <= p.reorder_level THEN TRUE ELSE FALSE END AS low_stock
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE ${where}
       ORDER BY ${sortCol} ${sortDir}
       LIMIT ${parseInt(limit)} OFFSET ${offset}`,
      params
    );

    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM products p WHERE ${where}`,
      params
    );

    res.json({
      success: true,
      data: rows,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        total_pages: Math.ceil(total / limit),
      },
    });
  } catch (err) { next(err); }
};

// GET /products/:id
const getProduct = async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT p.*, c.name AS category_name
       FROM products p JOIN categories c ON c.id = p.category_id
       WHERE p.id = ? AND p.is_active = TRUE`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Product not found.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) { next(err); }
};

// POST /products
const createProduct = async (req, res, next) => {
  try {
    const { name, description, price, category_id, quantity, unit, reorder_level } = req.body;

    // Verify category exists
    const [cat] = await pool.execute('SELECT id FROM categories WHERE id = ?', [category_id]);
    if (!cat.length) return res.status(404).json({ success: false, message: 'Category not found.' });

    const [result] = await pool.execute(
      `INSERT INTO products (name, description, price, category_id, quantity, unit, reorder_level)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [name, description || null, price, category_id, quantity || 0,
       unit || 'pieces', reorder_level || 10]
    );

    // Log initial inventory
    if (quantity > 0) {
      await pool.execute(
        `INSERT INTO inventory_logs (product_id, change_type, quantity_delta, quantity_after, note, created_by)
         VALUES (?, 'purchase', ?, ?, 'Initial stock', ?)`,
        [result.insertId, quantity, quantity, req.user.id]
      );
    }

    const [product] = await pool.execute('SELECT * FROM products WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Product created.', data: product[0] });
  } catch (err) { next(err); }
};

// PUT /products/:id
const updateProduct = async (req, res, next) => {
  try {
    const { name, description, price, category_id, quantity, unit, reorder_level } = req.body;

    const [existing] = await pool.execute('SELECT * FROM products WHERE id = ? AND is_active = TRUE', [req.params.id]);
    if (!existing.length) return res.status(404).json({ success: false, message: 'Product not found.' });

    const old = existing[0];
    const newQty = quantity !== undefined ? parseInt(quantity) : old.quantity;

    await pool.execute(
      `UPDATE products SET
         name         = COALESCE(?, name),
         description  = COALESCE(?, description),
         price        = COALESCE(?, price),
         category_id  = COALESCE(?, category_id),
         quantity     = ?,
         unit         = COALESCE(?, unit),
         reorder_level= COALESCE(?, reorder_level)
       WHERE id = ?`,
      [name||null, description||null, price||null, category_id||null,
       newQty, unit||null, reorder_level||null, req.params.id]
    );

    // Log inventory change if qty changed
    if (quantity !== undefined && newQty !== old.quantity) {
      const delta = newQty - old.quantity;
      await pool.execute(
        `INSERT INTO inventory_logs (product_id, change_type, quantity_delta, quantity_after, note, created_by)
         VALUES (?, 'adjustment', ?, ?, 'Manual adjustment', ?)`,
        [req.params.id, delta, newQty, req.user.id]
      );
    }

    const [updated] = await pool.execute('SELECT * FROM products WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Product updated.', data: updated[0] });
  } catch (err) { next(err); }
};

// DELETE /products/:id  (soft delete)
const deleteProduct = async (req, res, next) => {
  try {
    const [result] = await pool.execute(
      'UPDATE products SET is_active = FALSE WHERE id = ?', [req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Product not found.' });
    res.json({ success: true, message: 'Product deleted.' });
  } catch (err) { next(err); }
};

// GET /products/low-stock
const getLowStock = async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT p.*, c.name AS category_name,
              (p.reorder_level - p.quantity) AS units_below_reorder
       FROM products p
       JOIN categories c ON c.id = p.category_id
       WHERE p.quantity <= p.reorder_level AND p.is_active = TRUE
       ORDER BY units_below_reorder DESC`
    );
    res.json({ success: true, data: rows, count: rows.length });
  } catch (err) { next(err); }
};

module.exports = { getProducts, getProduct, createProduct, updateProduct, deleteProduct, getLowStock };
