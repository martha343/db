// src/routes/categories.js
const router = require('express').Router();
const { getCategories, createCategory, updateCategory, deleteCategory } = require('../controllers/categoryController');
const { authenticate, authorize } = require('../middleware/auth');
const { body } = require('express-validator');
const { idParam, validate } = require('../middleware/validate');

/**
 * @swagger
 * /categories:
 *   get:
 *     tags: [Categories]
 *     summary: Get all product categories
 *     responses:
 *       200: { description: List of categories with product counts }
 */
router.get('/', getCategories);

/**
 * @swagger
 * /categories:
 *   post:
 *     tags: [Categories]
 *     summary: Create a new category (Admin/Manager)
 *     security: [{ BearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name:        { type: string, example: "Cakes" }
 *               description: { type: string }
 *     responses:
 *       201: { description: Category created }
 */
router.post('/',
  authenticate, authorize('admin','manager'),
  [body('name').trim().notEmpty().isLength({ max: 80 })],
  validate,
  createCategory
);

/**
 * @swagger
 * /categories/{id}:
 *   put:
 *     tags: [Categories]
 *     summary: Update a category (Admin/Manager)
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
 *               description: { type: string }
 *     responses:
 *       200: { description: Category updated }
 */
router.put('/:id', authenticate, authorize('admin','manager'), idParam, validate, updateCategory);

/**
 * @swagger
 * /categories/{id}:
 *   delete:
 *     tags: [Categories]
 *     summary: Delete a category (Admin only — only if no active products)
 *     security: [{ BearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Category deleted }
 *       409: { description: Has active products }
 */
router.delete('/:id', authenticate, authorize('admin'), idParam, validate, deleteCategory);

module.exports = router;
