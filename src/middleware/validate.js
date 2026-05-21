// src/middleware/validate.js
const { validationResult, body, query, param } = require('express-validator');

/**
 * Run validation results and return errors if any
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(e => ({ field: e.path, message: e.msg })),
    });
  }
  next();
};

// ─── Auth Rules ──────────────────────────────────────────────────────────────
const registerRules = [
  body('name').trim().notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 120 }).withMessage('Name must be 2–120 characters'),
  body('email').trim().normalizeEmail().isEmail().withMessage('Valid email required'),
  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[A-Z]/).withMessage('Password must contain an uppercase letter')
    .matches(/[0-9]/).withMessage('Password must contain a number')
    .matches(/[@$!%*?&#]/).withMessage('Password must contain a special character'),
  body('phone').optional().isMobilePhone().withMessage('Invalid phone number'),
  body('role').optional().isIn(['admin','customer','manager']).withMessage('Invalid role'),
];

const loginRules = [
  body('email').trim().normalizeEmail().isEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password is required'),
];

// ─── Product Rules ───────────────────────────────────────────────────────────
const productRules = [
  body('name').trim().notEmpty().withMessage('Product name is required')
    .isLength({ max: 150 }).withMessage('Name max 150 characters'),
  body('price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('category_id').isInt({ min: 1 }).withMessage('Valid category ID required'),
  body('quantity').isInt({ min: 0 }).withMessage('Quantity must be 0 or more'),
  body('unit').optional().trim().isLength({ max: 30 }),
  body('reorder_level').optional().isInt({ min: 0 }),
  body('description').optional().trim().isLength({ max: 1000 }),
];

const productUpdateRules = [
  body('name').optional().trim().notEmpty().isLength({ max: 150 }),
  body('price').optional().isFloat({ min: 0 }),
  body('category_id').optional().isInt({ min: 1 }),
  body('quantity').optional().isInt({ min: 0 }),
  body('unit').optional().trim().isLength({ max: 30 }),
  body('reorder_level').optional().isInt({ min: 0 }),
  body('description').optional().trim().isLength({ max: 1000 }),
];

// ─── Customer Rules ──────────────────────────────────────────────────────────
const customerRules = [
  body('company').optional().trim().isLength({ max: 150 }),
  body('address').optional().trim(),
  body('city').optional().trim().isLength({ max: 80 }),
  body('notes').optional().trim(),
];

// ─── Order Rules ─────────────────────────────────────────────────────────────
const orderRules = [
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.product_id').isInt({ min: 1 }).withMessage('Valid product ID required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('delivery_address').optional().trim(),
  body('notes').optional().trim(),
];

// ─── Search Rules ────────────────────────────────────────────────────────────
const searchRules = [
  query('q').optional().trim().isLength({ max: 200 }),
  query('min_price').optional().isFloat({ min: 0 }),
  query('max_price').optional().isFloat({ min: 0 }),
  query('category_id').optional().isInt({ min: 1 }),
  query('min_qty').optional().isInt({ min: 0 }),
  query('max_qty').optional().isInt({ min: 0 }),
  query('sort_by').optional().isIn(['name','price','quantity','created_at']),
  query('order').optional().isIn(['asc','desc','ASC','DESC']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
];

// ─── Inventory Adjustment Rules ──────────────────────────────────────────────
const inventoryAdjustRules = [
  body('quantity_delta').isInt().withMessage('quantity_delta must be an integer'),
  body('change_type').isIn(['purchase','adjustment','return','expired'])
    .withMessage('Invalid change type'),
  body('note').optional().trim(),
];

// ─── Param Rules ─────────────────────────────────────────────────────────────
const idParam = param('id').isInt({ min: 1 }).withMessage('Invalid ID parameter');

module.exports = {
  validate,
  registerRules,
  loginRules,
  productRules,
  productUpdateRules,
  customerRules,
  orderRules,
  searchRules,
  inventoryAdjustRules,
  idParam,
};
