// src/controllers/inventoryController.js
const { pool } = require('../config/database');

// GET /inventory  — Overview of all products with stock levels
const getInventory = async (req, res, next) => {
  try {
    const { low_stock, category_id, page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const conditions = ['p.is_active = TRUE'];
    const params = [];

    if (category_id) { conditions.push('p.category_id = ?'); params.push(category_id); }
    if (low_stock === 'true') conditions.push('p.quantity <= p.reorder_level');

    const where = conditions.join(' AND ');

    const [rows] = await pool.execute(
      `SELECT p.id, p.name, p.quantity, p.unit, p.reorder_level, p.price,
              c.name AS category,
              CASE WHEN p.quantity = 0 THEN 'out_of_stock'
                   WHEN p.quantity <= p.reorder_level THEN 'low'
                   ELSE 'ok' END AS stock_status,
              (p.quantity * p.price) AS stock_value
       FROM products p JOIN categories c ON c.id = p.category_id
       WHERE ${where}
       ORDER BY stock_status ASC, p.quantity ASC
       LIMIT ${parseInt(limit)} OFFSET ${offset}`,
      params
    );

    const [[summary]] = await pool.execute(
      `SELECT
         COUNT(*) AS total_products,
         SUM(p.quantity) AS total_units,
         SUM(p.quantity * p.price) AS total_stock_value,
         SUM(CASE WHEN p.quantity = 0 THEN 1 ELSE 0 END) AS out_of_stock,
         SUM(CASE WHEN p.quantity > 0 AND p.quantity <= p.reorder_level THEN 1 ELSE 0 END) AS low_stock
       FROM products p WHERE p.is_active = TRUE`
    );

    res.json({ success: true, summary, data: rows });
  } catch (err) { next(err); }
};

// POST /inventory/:productId/adjust
const adjustInventory = async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const { quantity_delta, change_type, note } = req.body;
    const productId = req.params.productId;

    const [rows] = await conn.execute('SELECT id, name, quantity FROM products WHERE id = ? AND is_active = TRUE', [productId]);
    if (!rows.length) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Product not found.' });
    }

    const product = rows[0];
    const newQty = product.quantity + parseInt(quantity_delta);

    if (newQty < 0) {
      await conn.rollback();
      return res.status(400).json({ success: false, message: `Cannot reduce below 0. Current stock: ${product.quantity}` });
    }

    await conn.execute('UPDATE products SET quantity = ? WHERE id = ?', [newQty, productId]);
    await conn.execute(
      `INSERT INTO inventory_logs (product_id, change_type, quantity_delta, quantity_after, note, created_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [productId, change_type, quantity_delta, newQty, note || null, req.user.id]
    );

    await conn.commit();
    res.json({
      success: true,
      message: 'Inventory adjusted.',
      data: { product: product.name, previous_qty: product.quantity, adjustment: quantity_delta, new_qty: newQty },
    });
  } catch (err) { await conn.rollback(); next(err); } finally { conn.release(); }
};

// GET /inventory/:productId/logs
const getInventoryLogs = async (req, res, next) => {
  try {
    const { page = 1, limit = 30 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const [logs] = await pool.execute(
      `SELECT il.*, p.name AS product_name, u.name AS created_by_name
       FROM inventory_logs il
       JOIN products p ON p.id = il.product_id
       LEFT JOIN users u ON u.id = il.created_by
       WHERE il.product_id = ?
       ORDER BY il.created_at DESC
       LIMIT ${parseInt(limit)} OFFSET ${offset}`,
      [req.params.productId]
    );
    res.json({ success: true, data: logs });
  } catch (err) { next(err); }
};

// ─── REPORTS ─────────────────────────────────────────────────────────────────

// GET /reports/sales
const getSalesReport = async (req, res, next) => {
  try {
    const { from, to, group_by = 'day' } = req.query;
    const dateFrom = from || new Date(new Date().setDate(1)).toISOString().slice(0,10);
    const dateTo   = to   || new Date().toISOString().slice(0,10);

    const groupFmt = group_by === 'month' ? '%Y-%m' : group_by === 'year' ? '%Y' : '%Y-%m-%d';

    const [daily] = await pool.execute(
      `SELECT DATE_FORMAT(o.placed_at, '${groupFmt}') AS period,
              COUNT(DISTINCT o.id) AS orders,
              SUM(o.total_amount) AS revenue,
              AVG(o.total_amount) AS avg_order_value
       FROM orders o
       WHERE o.status != 'cancelled'
         AND DATE(o.placed_at) BETWEEN ? AND ?
       GROUP BY period ORDER BY period ASC`,
      [dateFrom, dateTo]
    );

    const [topProducts] = await pool.execute(
      `SELECT p.id, p.name, SUM(oi.quantity) AS units_sold,
              SUM(oi.subtotal) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN products p ON p.id = oi.product_id
       WHERE o.status != 'cancelled'
         AND DATE(o.placed_at) BETWEEN ? AND ?
       GROUP BY p.id ORDER BY revenue DESC LIMIT 10`,
      [dateFrom, dateTo]
    );

    const [[totals]] = await pool.execute(
      `SELECT COUNT(DISTINCT o.id) AS total_orders,
              COALESCE(SUM(o.total_amount), 0) AS total_revenue,
              COUNT(DISTINCT o.customer_id) AS unique_customers
       FROM orders o
       WHERE o.status != 'cancelled'
         AND DATE(o.placed_at) BETWEEN ? AND ?`,
      [dateFrom, dateTo]
    );

    const [byStatus] = await pool.execute(
      `SELECT status, COUNT(*) AS count FROM orders
       WHERE DATE(placed_at) BETWEEN ? AND ? GROUP BY status`,
      [dateFrom, dateTo]
    );

    res.json({
      success: true,
      period: { from: dateFrom, to: dateTo, group_by },
      totals,
      data: daily,
      top_products: topProducts,
      by_status: byStatus,
    });
  } catch (err) { next(err); }
};

// GET /reports/inventory
const getInventoryReport = async (req, res, next) => {
  try {
    const [[summary]] = await pool.execute(
      `SELECT
         COUNT(*) AS total_products,
         SUM(quantity) AS total_units,
         ROUND(SUM(quantity * price), 2) AS total_value,
         SUM(CASE WHEN quantity = 0 THEN 1 ELSE 0 END) AS out_of_stock,
         SUM(CASE WHEN quantity > 0 AND quantity <= reorder_level THEN 1 ELSE 0 END) AS low_stock
       FROM products WHERE is_active = TRUE`
    );

    const [byCategory] = await pool.execute(
      `SELECT c.name AS category, COUNT(p.id) AS product_count,
              SUM(p.quantity) AS total_units,
              ROUND(SUM(p.quantity * p.price), 2) AS stock_value
       FROM products p JOIN categories c ON c.id = p.category_id
       WHERE p.is_active = TRUE
       GROUP BY c.id ORDER BY stock_value DESC`
    );

    const [recentMovements] = await pool.execute(
      `SELECT il.change_type, SUM(ABS(il.quantity_delta)) AS units,
              COUNT(*) AS transactions, DATE(il.created_at) AS date
       FROM inventory_logs il
       WHERE il.created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY)
       GROUP BY il.change_type, DATE(il.created_at)
       ORDER BY date DESC, units DESC`
    );

    res.json({ success: true, summary, by_category: byCategory, recent_movements: recentMovements });
  } catch (err) { next(err); }
};

module.exports = { getInventory, adjustInventory, getInventoryLogs, getSalesReport, getInventoryReport };
