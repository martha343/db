// src/routes/auth.js
const router = require('express').Router();
const { register, login, getMe, changePassword } = require('../controllers/authController');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { registerRules, loginRules, validate } = require('../middleware/validate');
const { body } = require('express-validator');

/**
 * @swagger
 * /auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Register a new user account
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password]
 *             properties:
 *               name:     { type: string, example: "John Doe" }
 *               email:    { type: string, example: "john@example.com" }
 *               password: { type: string, example: "Password@1" }
 *               phone:    { type: string, example: "+250780123456" }
 *               address:  { type: string, example: "Kigali, Rwanda" }
 *     responses:
 *       201: { description: Registration successful }
 *       409: { description: Email already exists }
 *       422: { description: Validation failed }
 */
router.post('/register', optionalAuth, registerRules, validate, register);

/**
 * @swagger
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login and receive JWT token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email:    { type: string, example: "admin@xmbakeries.com" }
 *               password: { type: string, example: "Admin@1234" }
 *     responses:
 *       200: { description: Login successful with JWT token }
 *       401: { description: Invalid credentials }
 */
router.post('/login', loginRules, validate, login);

/**
 * @swagger
 * /auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Get current authenticated user profile
 *     security: [{ BearerAuth: [] }]
 *     responses:
 *       200: { description: User profile }
 *       401: { description: Not authenticated }
 */
router.get('/me', authenticate, getMe);

/**
 * @swagger
 * /auth/change-password:
 *   put:
 *     tags: [Auth]
 *     summary: Change current user password
 *     security: [{ BearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [current_password, new_password]
 *             properties:
 *               current_password: { type: string }
 *               new_password:     { type: string, example: "NewPass@123" }
 *     responses:
 *       200: { description: Password changed }
 *       400: { description: Incorrect current password }
 */
router.put('/change-password', authenticate, [
  body('current_password').notEmpty(),
  body('new_password').isLength({ min: 8 }).matches(/[A-Z]/).matches(/[0-9]/).matches(/[@$!%*?&#]/),
], validate, changePassword);

module.exports = router;
