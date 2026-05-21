// src/routes/products.js
const router = require('express').Router();
const {
  getProducts, getProduct, createProduct, updateProduct, deleteProduct, getLowStock
} = require('../controllers/productController');
const { authenticate, authorize } = require('../middleware/auth');
const {
  productRules, productUpdateRules, searchRules, idParam, validate
} = require('../middleware/validate');

/**
 * @swagger
 * /products:
 *   get:
 *     tags: [Products]
 *     summary: Search, filter, and sort products
 *     parameters:
 *       - in: query
 *         name: q
 *         schema: { type: string }
 *         description: Search by name or description
 *       - in: query
 *         name: category_id
 *         schema: { type: integer }
 *       - in: query
 *         name: min_price
 *         schema: { type: number }
 *       - in: query
 *         name: max_price
 *         schema: { type: number }
 *       - in: query
 *         name: min_qty
 *         schema: { type: integer }
 *       - in: query
 *         name: max_qty
 *         schema: { type: integer }
 *       - in: query
 *         name: sort_by
 *         schema: { type: string, enum: [name, price, quantity, created_at] }
 *       - in: query
 *         name: order
 *         schema: { type: string, enum: [asc, desc] }
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 20 }
 *     responses:
 *       200:
 *         description: Product list with pagination
 */
router.get('/', searchRules, validate, getProducts);

/**
 * @swagger
 * /products/low-stock:
 *   get:
 *     tags: [Products]
 *     summary: Get all products at or below reorder level
 *     security: [{ BearerAuth: [] }]
 *     responses:
 *       200: { description: Low stock products }
 */
router.get('/low-stock', authenticate, authorize('admin','manager'), getLowStock);

/**
 * @swagger
 * /products/{id}:
 *   get:
 *     tags: [Products]
 *     summary: Get product by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Product details }
 *       404: { description: Not found }
 */
router.get('/:id', idParam, validate, getProduct);

/**
 * @swagger
 * /products:
 *   post:
 *     tags: [Products]
 *     summary: Create a new product (Admin/Manager only)
 *     security: [{ BearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, price, category_id, quantity]
 *             properties:
 *               name:          { type: string, example: "White Bread" }
 *               description:   { type: string }
 *               price:         { type: number, example: 1500 }
 *               category_id:   { type: integer, example: 1 }
 *               quantity:      { type: integer, example: 100 }
 *               unit:          { type: string, example: "loaves" }
 *               reorder_level: { type: integer, example: 20 }
 *     responses:
 *       201: { description: Product created }
 *       422: { description: Validation error }
 */
router.post('/', authenticate, authorize('admin','manager'), productRules, validate, createProduct);

/**
 * @swagger
 * /products/{id}:
 *   put:
 *     tags: [Products]
 *     summary: Update product (Admin/Manager only)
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
 *               name:        { type: string }
 *               price:       { type: number }
 *               quantity:    { type: integer }
 *               category_id: { type: integer }
 *     responses:
 *       200: { description: Product updated }
 */
router.put('/:id', authenticate, authorize('admin','manager'), idParam, productUpdateRules, validate, updateProduct);

/**
 * @swagger
 * /products/{id}:
 *   delete:
 *     tags: [Products]
 *     summary: Delete product (Admin only)
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Product deleted }
 */
router.delete('/:id', authenticate, authorize('admin'), idParam, validate, deleteProduct);

module.exports = router;
