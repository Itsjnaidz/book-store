# Book Store Backend API

A RESTful backend for an online bookstore. It provides user authentication, role-based access control, book and category management, shopping carts, coupons, checkout, order management, payment processing, AI-powered book discovery, and administrative features.

## 1. Technologies Used

- Node.js
- Express.js 5
- MongoDB
- Mongoose
- JSON Web Token (JWT)
- bcryptjs
- Zod
- PayMongo
- Google Gemini API
- Swagger UI
- Jest and Supertest

## 2. Project Requirements

Install the following before running the project:

- Node.js and npm
- MongoDB Atlas account or a compatible MongoDB instance
- Visual Studio Code (recommended)
- Postman for API testing

## 3. Installation

Open a terminal and navigate to the backend directory:

```bash
cd C:\Users\User\book-store\backend
```

Install the dependencies:

```bash
npm install
```

## 4. Environment Configuration

Create a `.env` file in the backend root directory using `.env.example` as a reference.

Configure the following variables:

| Variable | Description |
|---|---|
| PORT | Backend server port |
| MONGO_URI | MongoDB connection string |
| JWT_SECRET | Secret used for JWT authentication |
| JWT_EXPIRES_IN | JWT expiration duration |
| PAYMONGO_SECRET_KEY | PayMongo API secret key |
| PAYMONGO_WEBHOOK_SECRET | PayMongo webhook signing secret |
| GEMINI_API_KEY | Google Gemini API key |
| FRONTEND_URL | Allowed frontend origin |
| PAYMENT_PROVIDER | Payment provider selection |
| MOCK_WEBHOOK_SECRET | Mock webhook verification secret |
| EXPIRY_SWEEP_SECONDS | Order expiry sweep interval |
| RATE_LIMIT_MAX | General rate limit |
| LOGIN_RATE_LIMIT_MAX | Login rate limit |

Never share or commit your actual `.env` file. Use secure, unique secrets.

## 5. Running the Backend

**Development mode:**

```bash
npm run dev
```

**Production mode:**

```bash
npm start
```

The default local API address is:

```text
http://localhost:5000/api/v1
```

## 6. API Documentation

The project includes Swagger/OpenAPI documentation.

Open Swagger UI in your browser to view available endpoints, request formats, and response information:

http://localhost:5000/api-docs

## 7. Main API Modules

| Module | Endpoint | Purpose |
|---|---|---|
| Health | `/health` | Server health check |
| Authentication | `/auth` | Registration, login, and user authentication |
| Categories | `/categories` | Book category management |
| Products | `/products` | Book management and catalog |
| Cart | `/cart` | Shopping cart operations |
| Coupons | `/coupons` | Coupon validation and management |
| Orders | `/orders` | Checkout and order management |
| Admin | `/admin` | Administrative dashboard and stock logs |
| Course Lists | `/course-lists` | Course-based book lists |
| AI | `/ai` | AI-powered book discovery |
| Webhooks | `/webhooks` | Payment event handling |

The complete route definitions and access permissions are maintained in the source code and API documentation.

## 8. Authentication and Authorization

The API uses JSON Web Tokens (JWT) for authentication.

Users must provide a valid bearer token when accessing protected endpoints.

Two primary roles are supported:

- **Customer:** Accesses customer functions such as cart and orders.
- **Admin:** Accesses administrative functions such as product, category, and order management.

Example authorization header:

```text
Authorization: Bearer YOUR_ACCESS_TOKEN
```

## 9. Automated Testing

Run the automated test suite:

```bash
npm test
```

The latest automated test run completed successfully:

- Test Suites: 6 passed, 6 total
- Tests: 53 passed, 53 total
- Snapshots: 0 total

## 10. Postman API Testing

The project includes a Postman collection and environment.

The files are located in the `postman` directory:

- `Book Store API.postman_collection.json`
- `Book Store - Local.postman_environment.json`

Use Postman to test:

1. Authentication
2. User roles
3. Book and category operations
4. Shopping cart
5. Coupon validation
6. Course lists
7. AI book discovery
8. Checkout and orders
9. Payment webhooks
10. Administrative operations

Set the base URL to:

```text
http://localhost:5000/api/v1
```

## 11. Available npm Scripts

| Command | Description |
|---|---|
| `npm start` | Starts the server |
| `npm run dev` | Starts the development server with Nodemon |
| `npm test` | Runs automated tests |
| `npm run seed` | Seeds the database |
| `npm run reset` | Resets the database |
| `npm run db:fresh` | Resets and reseeds the database |

**Warning:** Database reset commands can delete existing data. Use them only when intentionally resetting your development database.

## 12. Security Features

The backend includes security-related functionality such as:

- JWT authentication
- Role-based authorization
- Password hashing
- Request validation
- Rate limiting
- CORS configuration
- Helmet security headers
- NoSQL injection protection
- Request ID tracking
- Sanitized error responses

See `docs/security.md` for additional security information.

## 13. Additional Documentation

The `docs` directory contains:

- `ai-integration.md`
- `business-rules.md`
- `security.md`

These documents provide additional information about the system's functionality and implementation.

## 14. Project Status

The backend includes the main modules for bookstore operations, customer and administrator functionality, order processing, payment integration, and automated testing.

Frontend development and full frontend-to-backend integration are separate remaining development tasks.