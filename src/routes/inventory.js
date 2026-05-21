// src/routes/inventory.js
const router = require('express').Router();
const {
  getInventory, adjustInventory, getInventoryLogs, getSalesReport, getInventoryReport
} = require('../controllers/inventoryController');
const { authenticate, authorize } = require('../middleware/auth');
const { inventoryAdjustRules, idParam, validate } = require('../middleware/validate');

/**
 * @swagger
 * /inventory:
 *   get:
 *     tags: [Inventory]
 *     summary: Get full inventory overview with stock status
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: low_stock
 *         schema: { type: boolean }
 *         description: Filter only low-stock items
 *       - in: query
 *         name: category_id
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Inventory with summary stats }
 */
router.get('/', authenticate, authorize('admin','manager'), getInventory);

/**
 * @swagger
 * /inventory/{productId}/adjust:
 *   post:
 *     tags: [Inventory]
 *     summary: Manually adjust inventory quantity
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [quantity_delta, change_type]
 *             properties:
 *               quantity_delta: { type: integer, example: 50, description: "Positive to add, negative to remove" }
 *               change_type:    { type: string, enum: [purchase, adjustment, return, expired] }
 *               note:           { type: string, example: "New batch received" }
 *     responses:
 *       200: { description: Inventory adjusted }
 *       400: { description: Cannot go below zero }
 */
router.post('/:productId/adjust',
  authenticate,
  authorize('admin','manager'),
  inventoryAdjustRules,
  validate,
  adjustInventory
);

/**
 * @swagger
 * /inventory/{productId}/logs:
 *   get:
 *     tags: [Inventory]
 *     summary: Get inventory movement history for a product
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: productId
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Inventory logs }
 */
router.get('/:productId/logs', authenticate, authorize('admin','manager'), getInventoryLogs);

// ─── Reports ─────────────────────────────────────────────────
/**
 * @swagger
 * /reports/sales:
 *   get:
 *     tags: [Reports]
 *     summary: Generate sales report with daily/monthly breakdown
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: from
 *         schema: { type: string, format: date }
 *         example: "2024-01-01"
 *       - in: query
 *         name: to
 *         schema: { type: string, format: date }
 *         example: "2024-12-31"
 *       - in: query
 *         name: group_by
 *         schema: { type: string, enum: [day, month, year], default: day }
 *     responses:
 *       200: { description: Sales report with totals, top products, and period breakdown }
 */

/**
 * @swagger
 * /reports/inventory:
 *   get:
 *     tags: [Reports]
 *     summary: Generate inventory status report
 *     security: [{ BearerAuth: [] }]
 *     responses:
 *       200: { description: Inventory report with category breakdown }
 */

module.exports = router;
