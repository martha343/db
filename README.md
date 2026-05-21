#  XM Bakeries Backend API

A complete Node.js + MySQL backend system for **XM Bakeries**, located in Kigali City, Nyarugenge District, Gitega Sector.

---

##  Table of Contents
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Database Schema (ERD)](#database-schema)
- [Project Structure](#project-structure)
- [Setup & Installation](#setup--installation)
- [API Endpoints](#api-endpoints)
- [Authentication](#authentication)
- [Deployment](#deployment)

---

##  Features

| Feature | Description |
|---------|-------------|
|  Auth | JWT-based login, registration, bcrypt password hashing |
|  RBAC | Role-based access: Admin / Manager / Customer |
|  Products | Full CRUD, search by name/description, filter by price/category/quantity |
|  Search | Multi-criteria search with sort and pagination |
|  Customers | CRUD, order history, profile management |
|  Orders | Place orders, automatic inventory deduction, order items |
|  Tracking | Real-time order status updates with location tracking |
|  Reports | Sales reports (daily/monthly), inventory reports |
|  Inventory | Stock management, adjustment logs, low-stock alerts |
|  Swagger | Full API documentation at `/api-docs` |

---

## 🛠 Tech Stack

- **Runtime**: Node.js (Express.js)
- **Database**: MySQL 8.x (with connection pooling)
- **Auth**: JSON Web Tokens (JWT) + bcryptjs
- **Validation**: express-validator
- **Security**: helmet, cors, express-rate-limit
- **Docs**: swagger-jsdoc + swagger-ui-express
- **Logging**: morgan

---

## 🗄 Database Schema

```
┌─────────────┐       ┌──────────────┐       ┌─────────────────┐
│    users    │       │   products   │       │   categories    │
├─────────────┤       ├──────────────┤       ├─────────────────┤
│ id (PK)     │       │ id (PK)      │       │ id (PK)         │
│ name        │       │ name         │◄──────│ name            │
│ email       │       │ price        │       │ description     │
│ password    │       │ category_id  │       └─────────────────┘
│ phone       │       │ quantity     │
│ role        │       │ reorder_lvl  │
│ is_active   │       │ is_active    │
└──────┬──────┘       └──────┬───────┘
       │                     │
       │  ┌──────────────┐   │   ┌─────────────────┐
       └─►│   orders     │   └──►│ inventory_logs  │
          ├──────────────┤       ├─────────────────┤
          │ id (PK)      │       │ product_id (FK) │
          │ order_number │       │ change_type     │
          │ customer_id  │       │ quantity_delta  │
          │ status       │       │ quantity_after  │
          │ total_amount │       └─────────────────┘
          └──────┬───────┘
                 │
       ┌─────────┴──────────┐
       │                    │
┌──────▼───────┐   ┌────────▼──────┐
│ order_items  │   │order_tracking │
├──────────────┤   ├───────────────┤
│ order_id(FK) │   │ order_id (FK) │
│ product_id   │   │ status        │
│ quantity     │   │ location      │
│ unit_price   │   │ notes         │
│ subtotal     │   └───────────────┘
└──────────────┘
```

---

##  Project Structure

```
xm-bakeries/
├── src/
│   ├── app.js                  # Entry point
│   ├── config/
│   │   ├── database.js         # MySQL connection pool
│   │   ├── initDB.js           # DB setup script
│   │   └── swagger.js          # Swagger config
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── productController.js
│   │   ├── customerController.js
│   │   ├── orderController.js
│   │   ├── inventoryController.js
│   │   └── categoryController.js
│   ├── middleware/
│   │   ├── auth.js             # JWT + RBAC
│   │   ├── validate.js         # Input validation rules
│   │   └── errorHandler.js     # Global error handler
│   └── routes/
│       ├── auth.js
│       ├── products.js
│       ├── categories.js
│       ├── customers.js
│       ├── orders.js
│       ├── inventory.js
│       └── reports.js
├── docs/
│   └── XM_Bakeries_API.postman_collection.json
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

##  Setup & Installation

### 1. Clone & Install
```bash
git clone https://github.com/your-repo/xm-bakeries.git
cd xm-bakeries
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Edit .env with your MySQL credentials
```

### 3. Initialize Database
```bash
node src/config/initDB.js
```

### 4. Start Server
```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

### 5. Access API Docs
```
http://localhost:3000/api-docs
```

---

##  API Endpoints

### Authentication
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/v1/auth/register` | Register new user | Public |
| POST | `/api/v1/auth/login` | Login → JWT token | Public |
| GET | `/api/v1/auth/me` | Get own profile | Any |
| PUT | `/api/v1/auth/change-password` | Change password | Any |

### Products
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/v1/products` | Search/filter/sort products | Public |
| GET | `/api/v1/products/:id` | Get product details | Public |
| POST | `/api/v1/products` | Create product | Admin/Manager |
| PUT | `/api/v1/products/:id` | Update product | Admin/Manager |
| DELETE | `/api/v1/products/:id` | Delete product | Admin |
| GET | `/api/v1/products/low-stock` | Low stock alerts | Admin/Manager |

### Orders
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/v1/orders` | Place order | Any |
| GET | `/api/v1/orders` | List orders | Any (filtered) |
| GET | `/api/v1/orders/:id` | Order + tracking | Any (own) |
| PUT | `/api/v1/orders/:id/status` | Update status | Admin/Manager |

### Inventory
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/v1/inventory` | Inventory overview | Admin/Manager |
| POST | `/api/v1/inventory/:id/adjust` | Adjust stock | Admin/Manager |
| GET | `/api/v1/inventory/:id/logs` | Movement history | Admin/Manager |

### Reports
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/v1/reports/sales` | Sales report | Admin/Manager |
| GET | `/api/v1/reports/inventory` | Inventory report | Admin/Manager |

---

##  Authentication

All protected routes require:
```
Authorization: Bearer <JWT_TOKEN>
```

### Roles
| Role | Capabilities |
|------|-------------|
| `admin` | Full access to everything |
| `manager` | Products, orders, inventory, reports |
| `customer` | Place orders, view own orders |

### Default Admin
- **Email**: `admin@xmbakeries.com`
- **Password**: `Admin@1234`

---

## Search & Filter (Products)

```
GET /api/v1/products?q=bread&min_price=500&max_price=5000&category_id=1&sort_by=price&order=asc&page=1&limit=20
```

| Parameter | Type | Description |
|-----------|------|-------------|
| `q` | string | Search name/description |
| `category_id` | int | Filter by category |
| `min_price` | float | Minimum price (RWF) |
| `max_price` | float | Maximum price (RWF) |
| `min_qty` | int | Minimum stock quantity |
| `max_qty` | int | Maximum stock quantity |
| `sort_by` | enum | `name`, `price`, `quantity`, `created_at` |
| `order` | enum | `asc` or `desc` |
| `page` | int | Page number |
| `limit` | int | Items per page (max 100) |

---

## ☁️ Deployment (Render.com)

1. Push code to GitHub
2. Create a new **Web Service** on [Render](https://render.com)
3. Connect your repository
4. Set environment variables (from `.env.example`)
5. Build command: `npm install`
6. Start command: `npm start`

For MySQL, use [Railway](https://railway.app) or [PlanetScale](https://planetscale.com) as your managed database.

---

## 🧪 Testing with Postman

1. Import `docs/XM_Bakeries_API.postman_collection.json` into Postman
2. Run **"Login Admin"** first — token auto-saves to collection variable
3. All subsequent requests use `{{TOKEN}}` automatically

---

*Built for XM Bakeries, Kigali, Rwanda 🇷🇼*
