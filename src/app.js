// src/app.js — XM Bakeries Backend Application
require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const rateLimit  = require('express-rate-limit');
const swaggerUi  = require('swagger-ui-express');
const swaggerSpec = require('./config/swagger');
const { testConnection } = require('./config/database');
const { errorHandler, notFound } = require('./middleware/errorHandler');

// ─── Route imports ────────────────────────────────────────────
const authRoutes      = require('./routes/auth');
const productRoutes   = require('./routes/products');
const categoryRoutes  = require('./routes/categories');
const customerRoutes  = require('./routes/customers');
const orderRoutes     = require('./routes/orders');
const inventoryRoutes = require('./routes/inventory');
const reportRoutes    = require('./routes/reports');

const app  = express();
const PORT = process.env.PORT || 3000;
const API  = '/api/v1';

// ─── Security & Parsing Middleware ────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: '*', methods: ['GET','POST','PUT','DELETE','PATCH','OPTIONS'] }));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// ─── Rate Limiting ────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max:      parseInt(process.env.RATE_LIMIT_MAX)        || 100,
  message:  { success: false, message: 'Too many requests. Please try again later.' },
  standardHeaders: true,
  legacyHeaders:   false,
});
app.use(`${API}/auth`, rateLimit({ windowMs: 15*60*1000, max: 20, message: { success: false, message: 'Too many auth attempts.' } }));
app.use(API, limiter);

// ─── Swagger UI ───────────────────────────────────────────────
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customSiteTitle: 'XM Bakeries API Docs',
  customCss: '.swagger-ui .topbar { background-color: #b5451b; }',
  swaggerOptions: { persistAuthorization: true },
}));

// ─── API Routes ───────────────────────────────────────────────
app.use(`${API}/auth`,       authRoutes);
app.use(`${API}/products`,   productRoutes);
app.use(`${API}/categories`, categoryRoutes);
app.use(`${API}/customers`,  customerRoutes);
app.use(`${API}/orders`,     orderRoutes);
app.use(`${API}/inventory`,  inventoryRoutes);
app.use(`${API}/reports`,    reportRoutes);

// ─── Health Check ─────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    app: process.env.APP_NAME || 'XM Bakeries API',
    version: process.env.APP_VERSION || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
});

app.get('/', (req, res) => {
  res.json({
    message: '🥖 Welcome to XM Bakeries API',
    docs:    `http://localhost:${PORT}/api-docs`,
    health:  `http://localhost:${PORT}/health`,
    version: '1.0.0',
  });
});

// ─── Error Handling ───────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ─── Start Server ─────────────────────────────────────────────
const start = async () => {
  await testConnection();
  app.listen(PORT, () => {
    console.log(`\n🥖 XM Bakeries API running on port ${PORT}`);
    console.log(`📚 Swagger Docs: http://localhost:${PORT}/api-docs`);
    console.log(`🔍 Health Check: http://localhost:${PORT}/health\n`);
  });
};

start().catch(console.error);

module.exports = app;
