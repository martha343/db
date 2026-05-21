// src/config/swagger.js
const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'XM Bakeries API',
      version: '1.0.0',
      description: `
## XM Bakeries Backend API

A complete bakery management system with:
- 🔐 JWT Authentication & Role-based Access Control
- 🥖 Product & Inventory Management
- 👥 Customer Management
- 📦 Order Placement & Tracking
- 📊 Sales & Inventory Reports
- 🔍 Advanced Search, Filter & Sort

**Test Credentials:**
- Admin: \`admin@xmbakeries.com\` / \`Admin@1234\`
      `,
      contact: {
        name: 'XM Bakeries Dev Team',
        email: 'dev@xmbakeries.com',
      },
    },
    servers: [
      { url: 'http://localhost:3000/api/v1', description: 'Development Server' },
      { url: 'https://xm-bakeries.onrender.com/api/v1', description: 'Production Server' },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Enter JWT token obtained from /auth/login',
        },
      },
      schemas: {
        Error: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            message: { type: 'string' },
            errors: { type: 'array', items: { type: 'object' } },
          },
        },
        Success: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string' },
            data:    { type: 'object' },
          },
        },
        Pagination: {
          type: 'object',
          properties: {
            total:       { type: 'integer' },
            page:        { type: 'integer' },
            limit:       { type: 'integer' },
            total_pages: { type: 'integer' },
          },
        },
      },
    },
    tags: [
      { name: 'Auth',      description: 'Authentication & Registration' },
      { name: 'Products',  description: 'Product CRUD & Search' },
      { name: 'Categories',description: 'Product Categories' },
      { name: 'Customers', description: 'Customer Management' },
      { name: 'Orders',    description: 'Order Placement & Management' },
      { name: 'Tracking',  description: 'Order Delivery Tracking' },
      { name: 'Inventory', description: 'Inventory Management & Logs' },
      { name: 'Reports',   description: 'Sales & Inventory Reports' },
    ],
  },
  apis: ['./src/routes/*.js'],
};

module.exports = swaggerJsdoc(options);
