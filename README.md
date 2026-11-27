# E-Commerce and Inventory Management System

A backend for an online store, built for the **Backend Development capstone (Project 4)**.
Customers browse and buy products, sellers manage their products and stock, and admins
oversee the whole store. Stock is kept accurate even when many customers buy at the same time,
and people are notified in real time when orders or stock change.

**Stack:** Node.js · Express.js · MongoDB · Mongoose · JWT · bcrypt · Socket.IO · responsive HTML/CSS/JavaScript storefront · Jest · Supertest

## Features

- Registration and login for customers and sellers, plus admin accounts (created by admins)
- JWT access and refresh tokens with rotation and logout, bcrypt password hashing
- Role-based access control: customer, seller, admin
- Categories and products, with search, filters, sorting and pagination
- Shopping cart with server-calculated totals and per-item limits
- Checkout that re-checks prices and stock, with a simulated payment
- Order status flow with allowed transitions only, and cancellation that restores stock
- Inventory management: manual stock changes, a full audit log, low-stock alerts
- Reports built with aggregation pipelines: sales by day, best sellers, inventory by category, order status
- Real-time Socket.IO notifications and an internal EventEmitter event bus
- Responsive storefront and seller/admin workspace served by Express, using the same authenticated API and MongoDB data
- Centralized error handling and consistent JSON responses
- 71 automated tests, plus a Postman collection with 43 requests

## Prerequisites

- Node.js 20.19.0 or newer (required by the installed Mongoose version)
- MongoDB 6 or newer running locally (or a MongoDB Atlas connection string)
- Docker Desktop is an alternative for running MongoDB locally

## Installation

```bash
git clone <your-repo-url> ecommerce-inventory-system
cd ecommerce-inventory-system
npm install
cp .env.example .env        # then edit .env and set real secrets
```

## Environment variables

| Name | Required | Example | Purpose |
|---|---|---|---|
| `PORT` | no | `5000` | HTTP port |
| `MONGO_URI` | yes | `mongodb://127.0.0.1:27017/ecommerce_inventory` | Database connection |
| `JWT_ACCESS_SECRET` | yes | random 32+ chars | Signs access tokens |
| `JWT_REFRESH_SECRET` | yes | a different random string | Signs refresh tokens |
| `ACCESS_TOKEN_TTL` | no | `15m` | Access token lifetime |
| `REFRESH_TOKEN_TTL` | no | `7d` | Refresh token lifetime |
| `BCRYPT_ROUNDS` | no | `10` | Password hashing cost |
| `CLIENT_ORIGIN` | no | `http://localhost:3000` | Allowed origin for CORS and Socket.IO |

`.env` is listed in `.gitignore` and must never be committed.

## Running the project

Start MongoDB first. With Docker Desktop running, you can use this persistent local database:

```bash
docker run -d --name ecommerce-mongo -p 27017:27017 -v ecommerce-mongo-data:/data/db mongo:7
```

If you already have a MongoDB server, make sure `MONGO_URI` in `.env` points to it.
The server requires both JWT secrets in `.env`; copy `.env.example` and replace its placeholder secrets.

```bash
npm run seed     # optional: load sample users, categories and products; drops the configured database first
npm start        # production mode
npm run dev      # development mode with auto-restart (nodemon)
```

The server starts on `http://localhost:5000`. Check it with `GET /health`.
Open `http://localhost:5000` for the frontend. Customers can browse products, manage a cart, check out, and view orders. Sellers and admins get a role-based workspace for catalog, inventory, order, and report management. The UI is served from `public/`, so it uses the same origin as the API and needs no separate frontend server or API URL configuration.

### Sample accounts (after `npm run seed`)

| Role | Email | Password |
|---|---|---|
| Admin | admin@store.com | DemoPassword@2026 |
| Seller — TechNest | seller1@store.com | DemoPassword@2026 |
| Seller — PageTurner Books | seller2@store.com | DemoPassword@2026 |
| Customer | customer1@store.com | DemoPassword@2026 |

The seeded storefront includes image-backed, in-stock sample products across Electronics,
Books, Clothing, and Home & Living. Customers can filter by category or use a product's
seller link to browse that seller's collection, then add items to the bag and check out.

## Running the tests

```bash
npm test
```

Tests use a separate database (`ecommerce_inventory_test`) so real data is never touched.
Set `MONGO_URI_TEST` to change it. The suite covers:

| Suite | What it checks |
|---|---|
| auth | Registration, login, tokens, rotation, logout, role rules, deactivated accounts |
| catalog | Product create/edit/hide, ownership rules, search/filter/sort/pagination, categories |
| cart | Adding, updating and removing items, per-item and stock limits, client prices ignored |
| orders | Checkout, free shipping, stock rollback on failure, race for the last unit, status flow, cancellation, privacy |
| inventory | Stock adjustments, negative-stock protection, logs, low-stock lists, ownership |
| reports | Best sellers, sales totals (cancelled orders excluded), per-seller scoping, inventory summary |
| socket | Auth on connect, order and status notifications, low-stock alerts to the right seller only |

Each test covers one or more of the required cases: success, validation failure, not found,
no token, insufficient role, duplicate or conflict, and the business rules for the project.

## API testing with Postman

Import `postman/ecommerce-inventory.postman_collection.json`. Run the folders in order (Auth first).
Login requests save the tokens into collection variables, so the other requests work straight away.

## Project structure

```
src/
  app.js                 Express app: middleware and routes
  server.js              Starts HTTP, Socket.IO and the event listeners
  config/
    index.js             Environment variables
    business.js          Business rules: limits, shipping, status flow
    db.js                MongoDB connection
  models/                Mongoose schemas: User, Category, Product, Cart, Order, InventoryLog
  routes/                URL definitions and validation rules
  controllers/           Request handling, one file per resource
  services/              Business logic: cart, orders, inventory, access checks, tokens
  middlewares/           authenticate, authorize, validate, notFound, errorHandler
  events/                EventEmitter bus (appEvents.js) and listeners
  sockets/               Socket.IO setup, JWT check on connect, rooms
  utils/                 ApiError, pagination, response helpers
seed/seed.js             Sample data
tests/                   Jest + Supertest suites
postman/                 Postman collection
docs/                    API, database design, project report
```

Routes only describe URLs and validation. Controllers handle the request. Services hold the
rules, such as stock reservation and status changes. This keeps each part easy to test and change.

## Key design decisions

- **Stock is reserved in one atomic database update**, so two buyers can never both get the last unit.
- **Prices are read from the product at checkout** and copied into the order. The client's prices are ignored.
- **Orders keep snapshots** of product name and price, so old orders do not change when products change.
- **Products are hidden, not deleted**, because past orders still refer to them.
- **Refresh tokens are stored as hashes** and rotated on every use.
- **Sellers only see their own lines** of mixed orders, so one seller never sees another seller's sales.
- **Cancellation runs once**: a conditional update makes sure stock is restored a single time.

See `docs/API.md` for every endpoint and `docs/DATABASE_DESIGN.md` for the collections, indexes and stock consistency rules.

## Known limitations

- Payments are simulated. No real payment gateway is connected.
- Status is tracked per order, not per seller, so a mixed order moves through the flow as one unit.
- Stock compensation uses explicit "put stock back" steps because the project runs on a standalone
  MongoDB server. A replica set with transactions would make this stronger.
- Coupons, reviews and wishlists are listed as future work in the report.
# Clay-Coast-Store
