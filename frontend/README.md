# 🍱 BitesToSave

### GOOD FOOD. GREATER GOOD.

**BitesToSave** is a full-stack food redistribution platform that connects restaurants with surplus food to NGOs, shelters, and customers. It helps reduce food waste by enabling food donations and discounted food sales through a single platform.

## 🌟 Key Features

- **Role-based authentication:** Separate experiences for restaurants, NGOs, customers, administrators, and delivery partners.
- **Food donations:** Restaurants can list surplus food for donation.
- **Discounted food sales:** Customers can discover and purchase affordable surplus food.
- **NGO food requests:** NGOs can browse available donations and submit requests.
- **Order management:** Customers can place and track food orders.
- **Online payments:** Integrated Razorpay payment workflow.
- **Delivery management:** Delivery partner approval, availability, assignment, and order status updates.
- **Location-based services:** Map and location features for food discovery and delivery coordination.
- **Dashboards:** Role-specific dashboards for managing platform activities.

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, Vite, React Router |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens, bcryptjs |
| Payments | Razorpay |
| Maps | Leaflet, React Leaflet |
| AI integration | Google Gemini API |

## 📁 Project Structure

```text
BitesToSave/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── scripts/
│   ├── uploads/
│   ├── .env.example
│   └── server.js
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   └── utils/
│   └── package.json
│
├── .gitignore
└── README.md
```

## ⚙️ Installation and Setup

### Prerequisites

- Node.js and npm
- MongoDB database
- Git

### 1. Clone the repository

```bash
git clone https://github.com/varshakumari87/BitesToSave.git
cd BitesToSave
```

### 2. Set up the backend

```bash
cd backend
npm install
```

Create a `.env` file inside the `backend` directory using `.env.example` as a template.

Configure the required environment variables:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_secret
JWT_EXPIRES_IN=7d
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
```

Add any additional payment credentials required by your backend configuration.

Start the backend:

```bash
npm run dev
```

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local frontend URL displayed by Vite, usually:

```text
http://localhost:5173
```

The backend runs on:

```text
http://localhost:5000
```

## 🔐 Security

- Environment files and API credentials are excluded from version control.
- Passwords are hashed before storage.
- Protected routes use JWT authentication.
- Role-based authorization restricts access to appropriate features.

## 🎯 Project Objective

BitesToSave aims to make surplus food redistribution easier, reduce avoidable food waste, support NGOs, and make affordable food more accessible.

## 👩‍💻 Author

**Varsha Kumari**

GitHub: [@varshakumari87](https://github.com/varshakumari87)

---

*Building a future where good food doesn't go to waste.*