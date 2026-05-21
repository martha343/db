// src/routes/reports.js
const router = require('express').Router();
const { getSalesReport, getInventoryReport } = require('../controllers/inventoryController');
const { authenticate, authorize } = require('../middleware/auth');

/**
 * @swagger
 * /reports/sales:
 *   get:
 *     tags: [Reports]
 *     summary: Generate sales report
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: from
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: to
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: group_by
 *         schema: { type: string, enum: [day, month, year] }
 *     responses:
 *       200:
 *         description: Sales report with totals and top products
 */
router.get('/sales', authenticate, authorize('admin','manager'), getSalesReport);

/**
 * @swagger
 * /reports/inventory:
 *   get:
 *     tags: [Reports]
 *     summary: Generate inventory report
 *     security: [{ BearerAuth: [] }]
 *     responses:
 *       200:
 *         description: Inventory report by category with movement data
 */
router.get('/inventory', authenticate, authorize('admin','manager'), getInventoryReport);

module.exports = router;
