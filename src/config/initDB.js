// src/config/initDB.js
// Run: node src/config/initDB.js
const mysql = require('mysql2/promise');
require('dotenv').config();

const SQL_STATEMENTS = [
  // ─── Create database ────────────────────────────────────────
  `CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME || 'xm_bakeries'}\`
   CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,

  `USE \`${process.env.DB_NAME || 'xm_bakeries'}\``,

  // ─── Users / Auth ────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS users (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(120) NOT NULL,
    email       VARCHAR(180) NOT NULL UNIQUE,
    password    VARCHAR(255) NOT NULL,
    phone       VARCHAR(20),
    address     TEXT,
    role        ENUM('admin','customer','manager') NOT NULL DEFAULT 'customer',
    is_active   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_email (email),
    INDEX idx_role  (role)
  ) ENGINE=InnoDB`,

  // ─── Categories ──────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS categories (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(80) NOT NULL UNIQUE,
    description TEXT,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`,

  // ─── Products ────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS products (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(150) NOT NULL,
    description   TEXT,
    price         DECIMAL(10,2) NOT NULL,
    category_id   INT UNSIGNED NOT NULL,
    quantity      INT UNSIGNED NOT NULL DEFAULT 0,
    unit          VARCHAR(30) NOT NULL DEFAULT 'pieces',
    reorder_level INT UNSIGNED NOT NULL DEFAULT 10,
    is_active     BOOLEAN NOT NULL DEFAULT TRUE,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
    INDEX idx_category (category_id),
    INDEX idx_price    (price),
    INDEX idx_quantity (quantity),
    FULLTEXT INDEX ft_name_desc (name, description)
  ) ENGINE=InnoDB`,

  // ─── Customers (extended profile linked to users) ────────────
  `CREATE TABLE IF NOT EXISTS customers (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     INT UNSIGNED NOT NULL UNIQUE,
    company     VARCHAR(150),
    address     TEXT,
    city        VARCHAR(80),
    notes       TEXT,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  ) ENGINE=InnoDB`,

  // ─── Orders ──────────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS orders (
    id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_number    VARCHAR(20) NOT NULL UNIQUE,
    customer_id     INT UNSIGNED NOT NULL,
    status          ENUM('pending','confirmed','processing','shipped','delivered','cancelled') NOT NULL DEFAULT 'pending',
    total_amount    DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    delivery_address TEXT,
    notes           TEXT,
    placed_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    confirmed_at    DATETIME,
    shipped_at      DATETIME,
    delivered_at    DATETIME,
    updated_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES users(id) ON DELETE RESTRICT,
    INDEX idx_customer (customer_id),
    INDEX idx_status   (status),
    INDEX idx_placed   (placed_at)
  ) ENGINE=InnoDB`,

  // ─── Order Items ─────────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS order_items (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id    INT UNSIGNED NOT NULL,
    product_id  INT UNSIGNED NOT NULL,
    quantity    INT UNSIGNED NOT NULL,
    unit_price  DECIMAL(10,2) NOT NULL,
    subtotal    DECIMAL(12,2) GENERATED ALWAYS AS (quantity * unit_price) STORED,
    FOREIGN KEY (order_id)   REFERENCES orders(id)   ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
    INDEX idx_order   (order_id),
    INDEX idx_product (product_id)
  ) ENGINE=InnoDB`,

  // ─── Order Tracking ──────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS order_tracking (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id    INT UNSIGNED NOT NULL,
    status      VARCHAR(80) NOT NULL,
    location    VARCHAR(255),
    notes       TEXT,
    updated_by  INT UNSIGNED,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id)   REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (updated_by) REFERENCES users(id)  ON DELETE SET NULL,
    INDEX idx_order (order_id)
  ) ENGINE=InnoDB`,

  // ─── Inventory Logs ──────────────────────────────────────────
  `CREATE TABLE IF NOT EXISTS inventory_logs (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    product_id   INT UNSIGNED NOT NULL,
    change_type  ENUM('purchase','sale','adjustment','return','expired') NOT NULL,
    quantity_delta INT NOT NULL,
    quantity_after INT UNSIGNED NOT NULL,
    reference_id INT UNSIGNED,
    reference_type VARCHAR(30),
    note         TEXT,
    created_by   INT UNSIGNED,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (created_by) REFERENCES users(id)    ON DELETE SET NULL,
    INDEX idx_product    (product_id),
    INDEX idx_created_at (created_at)
  ) ENGINE=InnoDB`,

  // ─── Seed: Default Categories ─────────────────────────────────
  `INSERT IGNORE INTO categories (name, description) VALUES
    ('Bread',       'All types of bread products'),
    ('Pastries',    'Cakes, muffins, and sweet pastries'),
    ('Ingredients', 'Raw baking ingredients like flour and sugar'),
    ('Beverages',   'Drinks and juices'),
    ('Packaging',   'Bags, boxes and wrapping materials')`,

  // ─── Seed: Admin User (password: Admin@1234) ─────────────────
  // bcrypt hash of "Admin@1234"
  `INSERT IGNORE INTO users (name, email, password, role, phone) VALUES
    ('XM Admin', 'admin@xmbakeries.com',
     '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TiGkpBOGZ1NJ8XdGq8NnHCy4rLSe',
     'admin', '+250780000000')`,
];

async function initDB() {
  // Connect without specifying database first
  const conn = await mysql.createConnection({
    host:     process.env.DB_HOST || 'localhost',
    port:     process.env.DB_PORT || 3306,
    user:     process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: false,
  });

  console.log('🔧 Initializing XM Bakeries Database...\n');

  for (const sql of SQL_STATEMENTS) {
    const preview = sql.trim().slice(0, 60).replace(/\n/g, ' ');
    try {
      await conn.execute(sql);
      console.log(`  ✅ ${preview}…`);
    } catch (err) {
      console.error(`  ❌ FAILED: ${preview}…`);
      console.error(`     Reason: ${err.message}`);
    }
  }

  await conn.end();
  console.log('\n✅ Database initialization complete!');
  console.log('   Default admin → admin@xmbakeries.com / Admin@1234\n');
}

initDB().catch(console.error);
