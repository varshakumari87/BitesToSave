# BitesToSave

<p align="center">
  <strong>Good Food. Greater Good.</strong><br />
  A food redistribution platform connecting restaurants, NGOs, customers, and delivery partners.
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" />
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" />
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-Backend-339933?logo=node.js&logoColor=white" />
  <img alt="Express" src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white" />
  <img alt="MongoDB" src="https://img.shields.io/badge/MongoDB-Database-47A248?logo=mongodb&logoColor=white" />
</p>

BitesToSave is a full-stack web application designed to make surplus food easier to redistribute. Restaurants can list extra food for donation or discounted sale, NGOs can request donations, customers can order affordable meals, and delivery partners can coordinate deliveries.

The goal is simple: **reduce avoidable food waste while making food more accessible to the community.**

## Table of Contents

- [Why BitesToSave?](#why-bitestosave)
- [Features](#features)
- [User Roles](#user-roles)
- [Technology Stack](#technology-stack)
- [Application Architecture](#application-architecture)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [API Overview](#api-overview)
- [Security](#security)
- [Future Improvements](#future-improvements)

## Why BitesToSave?

Restaurants and food businesses can have surplus food that is still suitable for consumption. At the same time, NGOs and individuals may need access to affordable food.

BitesToSave brings these workflows together in one platform:

- Redistribute surplus food through donation listings.
- Make eligible surplus meals available at discounted prices.
- Give NGOs a way to request and track donations.
- Support customer ordering with pickup or delivery options.
- Coordinate deliveries through delivery-partner workflows.

## Features

- **Role-based authentication and access:** Separate experiences and protected workflows for restaurants, NGOs, customers, delivery partners, and administrators.
- **Food listing management:** Create, view, update, and manage surplus-food listings.
- **Donation workflow:** NGOs can discover available donation listings and submit requests; restaurants can manage incoming requests.
- **Discounted food marketplace:** Customers can browse sale listings and place food orders.
- **Order management and tracking:** Customer order history, restaurant order management, and order-status updates.
- **Online payments:** Razorpay checkout integration with server-side payment verification.
- **Delivery coordination:** Delivery-partner approval, availability management, assignment, and delivery-status updates.
- **AI-assisted food descriptions:** Google Gemini integration for generating food descriptions.
- **Food recommendations:** A recommendation API to support food discovery.
- **Location and maps:** Map-based location interfaces for restaurant and NGO workflows.
- **Admin tools:** Administrative views for users, food listings, orders, and donation requests.

## User Roles

| Role | Main capabilities |
|---|---|
| Restaurant | Manage food listings, donations, donation requests, and customer orders. |
| NGO | Browse donation listings, submit requests, view request history, and manage location details. |
| Customer | Browse discounted food, choose pickup or delivery, pay online, and track orders. |
| Delivery partner | Manage availability, view assigned deliveries, update delivery progress, and review delivery history. |
| Admin | Oversee users, food listings, orders, and donation requests. |

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | React 19, Vite, React Router |
| Styling | CSS |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens (JWT), bcryptjs |
| Payments | Razorpay |
| AI integration | Google Gemini API |
| Maps | Leaflet, React Leaflet |
| API testing | Postman |

## Application Architecture

BitesToSave uses a React frontend that communicates with a Node.js and Express REST API. The backend handles authentication, role-based access, business logic, database operations, payment verification, and integrations.

```text
React + Vite frontend
        |
        | HTTP / REST API
        v
Node.js + Express backend
        |
        +---- MongoDB (Mongoose)
        |
        +---- Razorpay (online payments)
        |
        +---- Google Gemini (AI descriptions)
```

## Project Structure

```text
BitesToSave/
├── backend/
│   ├── config/          # Database and integration configuration
│   ├── controllers/     # Request handling and business logic
│   ├── middleware/      # Authentication and upload middleware
│   ├── models/          # Mongoose data models
│   ├── routes/          # REST API routes
│   ├── services/        # External service integrations
│   ├── uploads/         # Local uploaded files (not committed)
│   ├── .env.example     # Backend environment template
│   └── server.js        # Express application entry point
├── frontend/
│   ├── public/          # Static public assets
│   └── src/
│       ├── components/  # Reusable UI components
│       ├── pages/       # Application pages
│       ├── utils/       # Frontend utilities
│       ├── App.jsx
│       └── main.jsx
├── .postman/            # Postman workspace resources
├── postman/             # Postman workspace globals
└── README.md
```

## Getting Started

### Prerequisites

Install or prepare the following:

- [Node.js](https://nodejs.org/) and npm
- A [MongoDB](https://www.mongodb.com/) database (local or Atlas)
- A [Razorpay](https://razorpay.com/) account and test API keys for online payment testing
- A [Google AI Studio](https://aistudio.google.com/) API key for AI food descriptions

### 1. Clone the repository

```bash
git clone https://github.com/varshakumari87/BitesToSave.git
cd BitesToSave
```

### 2. Install backend dependencies

```bash
cd backend
npm install
```

### 3. Configure backend environment variables

Create your local environment file from the example:

**Windows PowerShell**
```powershell
Copy-Item .env.example .env
```

**macOS / Linux**
```bash
cp .env.example .env
```

Open `backend/.env` and replace the placeholder values with your own credentials. See [Environment Configuration](#environment-configuration) below.

### 4. Start the backend

From the `backend` directory:

```bash
npm run dev
```

The API starts at:

```text
http://localhost:5000
```

Check the API and database connection:

```text
http://localhost:5000/api/health
```

A successful health response reports the API status and MongoDB connection state.

### 5. Install and start the frontend

Open a second terminal from the project root:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL printed by Vite (usually):

```text
http://localhost:5173
```

## Environment Configuration

The template is maintained at [backend/.env.example](backend/.env.example). Configure the following values in your local `backend/.env` file:

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | Backend port; defaults to `5000`. |
| `CLIENT_URL` | Recommended | Frontend origin allowed by CORS; local default is `http://localhost:5173`. |
| `MONGO_URI` | Yes | MongoDB connection string. |
| `JWT_SECRET` | Yes | Long, unique secret used to sign authentication tokens. |
| `JWT_EXPIRES_IN` | No | Token expiry duration; example: `7d`. |
| `RAZORPAY_KEY_ID` | Yes | Razorpay key ID. Use test credentials during development. |
| `RAZORPAY_KEY_SECRET` | Yes | Razorpay key secret. Keep it private. |
| `RAZORPAY_CURRENCY` | No | Payment currency; defaults to `INR`. |
| `GEMINI_API_KEY` | For AI features | Google Gemini API key. |
| `GEMINI_MODEL` | No | Gemini model name; template default: `gemini-2.5-flash`. |

Do not commit your real `.env` file or share secrets in screenshots, issue reports, or public messages.

## API Overview

The backend exposes REST endpoints under these route prefixes:

| Prefix | Purpose |
|---|---|
| `/api/auth` | Registration, login, and account operations |
| `/api/food` | Food listings and food management |
| `/api/requests` | NGO donation requests |
| `/api/orders` | Customer and restaurant order workflows |
| `/api/payments` | Razorpay order creation and payment verification |
| `/api/delivery-partners` | Delivery partner operations |
| `/api/restaurants` | Restaurant information and location |
| `/api/admin` | Administrative operations |
| `/api/ai` | AI-assisted food description |
| `/api/recommendations` | Food recommendation endpoints |
| `/api/ngo-location` | NGO location settings |

Health check: `GET /api/health`

For request and response details, inspect the route and controller files in `backend/routes/` and `backend/controllers/`.

## Security

- Passwords are hashed before storage.
- Protected API routes use JWT authentication and role checks.
- Payment verification is performed on the backend.
- CORS is configured through the `CLIENT_URL` environment variable.
- Environment files, dependency folders, build output, and uploaded runtime images are excluded from version control.
- Use Razorpay test credentials during development.
- Use a strong, unique JWT secret and never commit API keys or database credentials.

## Future Improvements

Potential areas for continued development include:

- Automated tests for critical API and payment workflows.
- Deployment configuration for the frontend and backend.
- Improved monitoring and error reporting.
- More detailed recommendation and analytics capabilities.

## Repository

[github.com/varshakumari87/BitesToSave](https://github.com/varshakumari87/BitesToSave)

---

**BitesToSave — Good Food. Greater Good.**
