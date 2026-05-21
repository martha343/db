// src/routes/customers.js
const router = require('express').Router();
const { getCustomers, getCustomer, updateCustomer, deleteCustomer, getCustomerOrders } = require('../controllers/customerController');
const { authenticate, authorize } = require('../middleware/auth');
const { customerRules, idParam, validate } = require('../middleware/validate');

/**
 * @swagger
 * /customers:
 *   get:
 *     tags: [Customers]
 *     summary: Get all customers (Admin/Manager only)
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: q
 *         schema: { type: string }
 *         description: Search by name, email or phone
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Customer list with order stats }
 */
router.get('/', authenticate, authorize('admin','manager'), getCustomers);

/**
 * @swagger
 * /customers/{id}:
 *   get:
 *     tags: [Customers]
 *     summary: Get customer by ID (admin/manager or own profile)
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Customer details }
 */
router.get('/:id', authenticate, idParam, validate, getCustomer);

/**
 * @swagger
 * /customers/{id}:
 *   put:
 *     tags: [Customers]
 *     summary: Update customer profile
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               name:    { type: string }
 *               phone:   { type: string }
 *               address: { type: string }
 *               company: { type: string }
 *               city:    { type: string }
 *               notes:   { type: string }
 *     responses:
 *       200: { description: Customer updated }
 */
router.put('/:id', authenticate, idParam, customerRules, validate, updateCustomer);

/**
 * @swagger
 * /customers/{id}:
 *   delete:
 *     tags: [Customers]
 *     summary: Deactivate customer account (Admin only)
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Customer deactivated }
 */
router.delete('/:id', authenticate, authorize('admin'), idParam, validate, deleteCustomer);

/**
 * @swagger
 * /customers/{id}/orders:
 *   get:
 *     tags: [Customers]
 *     summary: Get all orders for a specific customer
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Customer order history }
 */
router.get('/:id/orders', authenticate, idParam, validate, getCustomerOrders);

module.exports = router;
