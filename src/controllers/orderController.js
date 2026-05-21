// src/controllers/orderController.js
const { pool } = require('../config/database');

// Generate unique order number
const generateOrderNumber = () => {
  const date = new Date();
  const prefix = 'XMB';
  const datePart = date.toISOString().slice(0,10).replace(/-/g,'');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${datePart}-${rand}`;
};

// POST /orders  — Place a new order
const placeOrder = async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const { items, delivery_address, notes } = req.body;
    const customerId = req.user.id;

    // Validate all products & check stock
    let totalAmount = 0;
    const validatedItems = [];

    for (const item of items) {
      const [rows] = await conn.execute(
        'SELECT id, name, price, quantity FROM products WHERE id = ? AND is_active = TRUE',
        [item.product_id]
      );
      if (!rows.length) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: `Product ID ${item.product_id} not found.` });
      }
      const product = rows[0];
      if (product.quantity < item.quantity) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for "${product.name}". Available: ${product.quantity}`,
        });
      }
      validatedItems.push({ ...item, unit_price: product.price, name: product.name, current_qty: product.quantity });
      totalAmount += product.price * item.quantity;
    }

    // Create order
    const orderNumber = generateOrderNumber();
    const [orderResult] = await conn.execute(
      `INSERT INTO orders (order_number, customer_id, total_amount, delivery_address, notes, status)
       VALUES (?, ?, ?, ?, ?, 'pending')`,
      [orderNumber, customerId, totalAmount, delivery_address || null, notes || null]
    );
    const orderId = orderResult.insertId;

    // Insert order items & deduct inventory
    for (const item of validatedItems) {
      await conn.execute(
        'INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES (?, ?, ?, ?)',
        [orderId, item.product_id, item.quantity, item.unit_price]
      );

      const newQty = item.current_qty - item.quantity;
      await conn.execute('UPDATE products SET quantity = ? WHERE id = ?', [newQty, item.product_id]);

      await conn.execute(
        `INSERT INTO inventory_logs (product_id, change_type, quantity_delta, quantity_after, reference_id, reference_type, note, created_by)
         VALUES (?, 'sale', ?, ?, ?, 'order', ?, ?)`,
        [item.product_id, -item.quantity, newQty, orderId, `Sold via order ${orderNumber}`, customerId]
      );
    }

    // Initial tracking entry
    await conn.execute(
      `INSERT INTO order_tracking (order_id, status, location, notes, updated_by)
       VALUES (?, 'Order Placed', 'XM Bakeries - Kigali', 'Order received and pending confirmation', ?)`,
      [orderId, customerId]
    );

    await conn.commit();

    const [order] = await conn.execute(
      `SELECT o.*, u.name AS customer_name
       FROM orders o JOIN users u ON u.id = o.customer_id
       WHERE o.id = ?`,
      [orderId]
    );

    const [orderItems] = await conn.execute(
      `SELECT oi.*, p.name AS product_name FROM order_items oi
       JOIN products p ON p.id = oi.product_id WHERE oi.order_id = ?`,
      [orderId]
    );

    res.status(201).json({
      success: true,
      message: 'Order placed successfully.',
      data: { ...order[0], items: orderItems },
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
};

// GET /orders  (admin/manager: all | customer: own)
const getOrders = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20, sort_by = 'placed_at', order = 'DESC' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const conditions = [];
    const params = [];

    if (req.user.role === 'customer') {
      conditions.push('o.customer_id = ?');
      params.push(req.user.id);
    }
    if (status) { conditions.push('o.status = ?'); params.push(status); }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';
    const sortDir = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const [rows] = await pool.execute(
      `SELECT o.id, o.order_number, o.status, o.total_amount,
              o.delivery_address, o.placed_at, o.delivered_at,
              u.id AS customer_id, u.name AS customer_name, u.email AS customer_email,
              COUNT(oi.id) AS item_count
       FROM orders o
       JOIN users u ON u.id = o.customer_id
       LEFT JOIN order_items oi ON oi.order_id = o.id
       ${where}
       GROUP BY o.id
       ORDER BY o.${sort_by} ${sortDir}
       LIMIT ${parseInt(limit)} OFFSET ${offset}`,
      params
    );

    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM orders o ${where}`, params
    );

    res.json({
      success: true,
      data: rows,
      pagination: { total, page: parseInt(page), limit: parseInt(limit), total_pages: Math.ceil(total / limit) },
    });
  } catch (err) { next(err); }
};

// GET /orders/:id
const getOrder = async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone
       FROM orders o JOIN users u ON u.id = o.customer_id
       WHERE o.id = ?`,
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'Order not found.' });

    const order = rows[0];
    if (req.user.role === 'customer' && order.customer_id !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const [items] = await pool.execute(
      `SELECT oi.*, p.name AS product_name, p.unit
       FROM order_items oi JOIN products p ON p.id = oi.product_id
       WHERE oi.order_id = ?`,
      [req.params.id]
    );

    const [tracking] = await pool.execute(
      `SELECT ot.*, u.name AS updated_by_name
       FROM order_tracking ot LEFT JOIN users u ON u.id = ot.updated_by
       WHERE ot.order_id = ? ORDER BY ot.created_at ASC`,
      [req.params.id]
    );

    res.json({ success: true, data: { ...order, items, tracking } });
  } catch (err) { next(err); }
};

// PUT /orders/:id/status  (admin/manager)
const updateOrderStatus = async (req, res, next) => {
  try {
    const { status, location, notes } = req.body;
    const validStatuses = ['confirmed','processing','shipped','delivered','cancelled'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: `Invalid status. Use: ${validStatuses.join(', ')}` });
    }

    const [order] = await pool.execute('SELECT * FROM orders WHERE id = ?', [req.params.id]);
    if (!order.length) return res.status(404).json({ success: false, message: 'Order not found.' });

    const timestamps = {};
    if (status === 'confirmed')   timestamps.confirmed_at  = new Date();
    if (status === 'shipped')     timestamps.shipped_at    = new Date();
    if (status === 'delivered')   timestamps.delivered_at  = new Date();

    const setClause = ['status = ?', ...Object.keys(timestamps).map(k => `${k} = ?`)].join(', ');
    await pool.execute(
      `UPDATE orders SET ${setClause} WHERE id = ?`,
      [status, ...Object.values(timestamps), req.params.id]
    );

    // Add tracking entry
    await pool.execute(
      `INSERT INTO order_tracking (order_id, status, location, notes, updated_by)
       VALUES (?, ?, ?, ?, ?)`,
      [req.params.id, status.charAt(0).toUpperCase() + status.slice(1),
       location || 'XM Bakeries Network', notes || null, req.user.id]
    );

    // If cancelled, restore inventory
    if (status === 'cancelled' && order[0].status !== 'cancelled') {
      const [items] = await pool.execute('SELECT * FROM order_items WHERE order_id = ?', [req.params.id]);
      for (const item of items) {
        await pool.execute('UPDATE products SET quantity = quantity + ? WHERE id = ?', [item.quantity, item.product_id]);
        const [[prod]] = await pool.execute('SELECT quantity FROM products WHERE id = ?', [item.product_id]);
        await pool.execute(
          `INSERT INTO inventory_logs (product_id, change_type, quantity_delta, quantity_after, reference_id, reference_type, note, created_by)
           VALUES (?, 'return', ?, ?, ?, 'order', 'Order cancelled - stock restored', ?)`,
          [item.product_id, item.quantity, prod.quantity, req.params.id, req.user.id]
        );
      }
    }

    res.json({ success: true, message: `Order status updated to "${status}".` });
  } catch (err) { next(err); }
};

module.exports = { placeOrder, getOrders, getOrder, updateOrderStatus };
