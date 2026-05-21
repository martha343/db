// src/routes/orders.js
const router = require('express').Router();
const { placeOrder, getOrders, getOrder, updateOrderStatus } = require('../controllers/orderController');
const { authenticate, authorize } = require('../middleware/auth');
const { orderRules, idParam, validate } = require('../middleware/validate');
const { body } = require('express-validator');

/**
 * @swagger
 * /orders:
 *   post:
 *     tags: [Orders]
 *     summary: Place a new order
 *     security: [{ BearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [items]
 *             properties:
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   required: [product_id, quantity]
 *                   properties:
 *                     product_id: { type: integer, example: 1 }
 *                     quantity:   { type: integer, example: 3 }
 *               delivery_address: { type: string, example: "Nyarugenge, Kigali" }
 *               notes:            { type: string }
 *     responses:
 *       201: { description: Order placed successfully }
 *       400: { description: Insufficient stock }
 */
router.post('/', authenticate, orderRules, validate, placeOrder);

/**
 * @swagger
 * /orders:
 *   get:
 *     tags: [Orders]
 *     summary: Get orders (all for admin/manager, own for customer)
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, confirmed, processing, shipped, delivered, cancelled]
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Orders list }
 */
router.get('/', authenticate, getOrders);

/**
 * @swagger
 * /orders/{id}:
 *   get:
 *     tags: [Orders]
 *     summary: Get order details with items and tracking history
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Order details with tracking }
 *       404: { description: Order not found }
 */
router.get('/:id', authenticate, idParam, validate, getOrder);

/**
 * @swagger
 * /orders/{id}/status:
 *   put:
 *     tags: [Orders]
 *     summary: Update order status and add tracking entry (Admin/Manager only)
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [status]
 *             properties:
 *               status:   { type: string, enum: [confirmed, processing, shipped, delivered, cancelled] }
 *               location: { type: string, example: "Kigali Distribution Hub" }
 *               notes:    { type: string, example: "Out for delivery" }
 *     responses:
 *       200: { description: Status updated }
 */
router.put('/:id/status',
  authenticate,
  authorize('admin','manager'),
  idParam,
  [body('status').notEmpty()],
  validate,
  updateOrderStatus
);

module.exports = router;
