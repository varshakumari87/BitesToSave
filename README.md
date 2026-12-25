# BitesToSave

**Good Food. Greater Good.**

BitesToSave is a full-stack food redistribution platform that helps restaurants list surplus food and connects it with NGOs and customers. The platform supports food donations, discounted food sales, NGO requests, customer orders, and delivery coordination—helping reduce food waste while making food more accessible.

## Key Features

- **Role-based access:** Separate workflows for restaurants, NGOs, customers, delivery partners, and administrators.
- **Food donation management:** Restaurants can create and manage surplus-food donation listings.
- **Discounted food sales:** Customers can discover available sale listings and place orders.
- **NGO food requests:** NGOs can browse donation listings and submit and track requests.
- **Order and payment flow:** Customer orders, order tracking, and Razorpay payment integration.
- **Delivery partner workflow:** Delivery partners can manage availability, receive assigned deliveries, and update delivery progress.
- **AI-assisted descriptions:** Restaurants and admins can generate food descriptions using Google Gemini.
- **Food recommendations:** A dedicated recommendation API supports food discovery.
- **Location support:** Restaurant and NGO location features, with map-based UI support.
- **Admin management:** Administrative routes and dashboards for platform oversight.

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, React Router |
| Maps | Leaflet, React Leaflet |
| Backend | Node.js, Express 5 |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens (JWT), bcryptjs |
| Payments | Razorpay |
| AI integration | Google Gemini API |
| API testing | Postman |

## Project Structure

```text
BitesToSave/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── services/
│   ├── uploads/
│   ├── .env.example
│   └── server.js
├── frontend/
│   ├── public/
│   └── src/
├── .postman/
└── README.md
```

## Getting Started

### Prerequisites

- Node.js and npm
- A MongoDB database (local MongoDB or MongoDB Atlas)
- A Google Gemini API key for AI food-description generation
- Razorpay test credentials if you want to test online payments

### 1. Clone the repository

```bash
git clone https://github.com/varshakumari87/BitesToSave.git
cd BitesToSave
```

### 2. Configure the backend

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` directory using `.env.example` as the template:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
JWT_EXPIRES_IN=7d
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

Replace the placeholder values with your own credentials. Keep your real `.env` file private; never commit API keys, database credentials, JWT secrets, or payment secrets.

Start the backend:

```bash
npm run dev
```

The API runs at `http://localhost:5000`. The health-check endpoint is `http://localhost:5000/api/health`.

### 3. Configure and start the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite will print the local frontend URL (normally `http://localhost:5173`).

### 4. Payment setup

To test online payments, configure your own Razorpay test credentials using the environment variable names expected by the backend payment configuration. Do not use live payment credentials for local testing or commit any payment secrets.

## Environment Variables

The backend environment template is available at [`backend/.env.example`](backend/.env.example).

| Variable | Purpose |
|---|---|
| `PORT` | Backend server port |
| `CLIENT_URL` | Allowed frontend origin for CORS |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign authentication tokens |
| `JWT_EXPIRES_IN` | JWT expiry duration |
| `GEMINI_API_KEY` | Google Gemini API key |
| `GEMINI_MODEL` | Gemini model used by the AI service |

Payment credentials should also be configured locally as required by the backend payment integration.

## Security Notes

- Do not commit `.env` files or real credentials.
- Uploaded food images are stored locally during development and are excluded from Git.
- Use test credentials when developing payment workflows.
- Use a strong, unique JWT secret outside local development.

## Project Goal

BitesToSave aims to make surplus-food redistribution easier by bringing restaurants, NGOs, customers, and delivery partners into one platform. By improving the way surplus food is listed, requested, purchased, and delivered, the project supports food-waste reduction and community food access.

## Repository

[https://github.com/varshakumari87/BitesToSave](https://github.com/varshakumari87/BitesToSave)
