require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const path = require("path");

const connectDB = require("./config/db");

// =========================================
// IMPORT ROUTES
// =========================================

const authRoutes = require("./routes/authRoutes");
const foodRoutes = require("./routes/foodRoutes");
const foodRequestRoutes = require("./routes/foodRequestRoutes");
const aiRoutes = require("./routes/aiRoutes");
const orderRoutes = require("./routes/orderRoutes");
const addressRoutes = require("./routes/addressRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const deliveryPartnerRoutes = require("./routes/deliveryPartnerRoutes");
const restaurantRoutes = require("./routes/restaurantRoutes");
const adminRoutes = require("./routes/adminRoutes");
const recommendationRoutes = require("./routes/recommendationRoutes");
const ngoLocationRoutes = require("./routes/ngoLocationRoutes");

// =========================================
// INITIALIZE EXPRESS
// =========================================

const app = express();

app.disable("x-powered-by");

// =========================================
// CORS CONFIGURATION
// =========================================

// Supports one or more frontend URLs separated by commas.
//
// Example:
// CLIENT_URL=http://localhost:5173
//
// Multiple origins:
// CLIENT_URL=http://localhost:5173,http://localhost:5174

const allowedOrigins = (
    process.env.CLIENT_URL || "http://localhost:5173"
)
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const CORS_ERROR_MESSAGE = "Origin is not allowed by CORS.";

app.use(
    cors({
        origin(origin, callback) {
            // Requests without an Origin header include
            // server-to-server requests and API testing tools.

            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }

            return callback(
                new Error(CORS_ERROR_MESSAGE)
            );
        },

        methods: [
            "GET",
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
            "OPTIONS"
        ],

        allowedHeaders: [
            "Content-Type",
            "Authorization"
        ],

        optionsSuccessStatus: 204
    })
);

// =========================================
// BODY PARSING
// =========================================

// Parse JSON requests.
app.use(
    express.json({
        limit: "1mb"
    })
);

// Parse URL-encoded requests.
app.use(
    express.urlencoded({
        extended: true,
        limit: "1mb"
    })
);

// =========================================
// STATIC FILES
// =========================================

// Serve uploaded food images.
//
// Example:
// http://localhost:5000/uploads/food-image.jpg

const uploadsDirectory = path.join(
    __dirname,
    "uploads"
);

app.use(
    "/uploads",
    express.static(uploadsDirectory)
);

// =========================================
// ROOT API ROUTE
// =========================================

app.get("/", (req, res) => {
    const isConnected =
        mongoose.connection.readyState === 1;

    return res.status(200).json({
        message: "BitesToSave API is running.",
        database: isConnected
            ? "connected"
            : "disconnected"
    });
});

// =========================================
// HEALTH CHECK
// =========================================

// Can be used to check whether the API and
// MongoDB connection are available.
//
// GET /api/health

app.get("/api/health", (req, res) => {
    const isConnected =
        mongoose.connection.readyState === 1;

    return res.status(
        isConnected ? 200 : 503
    ).json({
        status: isConnected
            ? "ok"
            : "unavailable",

        database: isConnected
            ? "connected"
            : "disconnected",

        timestamp: new Date().toISOString()
    });
});

// =========================================
// API ROUTES
// =========================================

// Authentication
// Login, registration and account operations
app.use("/api/auth", authRoutes);

// Food listings
// Donations, food sales and listing management
app.use("/api/food", foodRoutes);

// Food donation requests
app.use("/api/requests", foodRequestRoutes);

// AI features
app.use("/api/ai", aiRoutes);

// Customer and restaurant orders
app.use("/api/orders", orderRoutes);

// Customer addresses
app.use("/api/addresses", addressRoutes);

// Payment and Razorpay operations
app.use("/api/payments", paymentRoutes);

// Delivery partner operations
app.use(
    "/api/delivery-partners",
    deliveryPartnerRoutes
);

// Restaurant information and location
app.use("/api/restaurants", restaurantRoutes);

// Admin dashboard and management
app.use("/api/admin", adminRoutes);

// Food recommendations
app.use(
    "/api/recommendations",
    recommendationRoutes
);

// NGO location settings
app.use(
    "/api/ngo-location",
    ngoLocationRoutes
);

// =========================================
// HANDLE UNKNOWN API ROUTES
// =========================================

app.use((req, res) => {
    return res.status(404).json({
        message: `Route not found: ${req.method} ${req.originalUrl}`
    });
});

// =========================================
// GLOBAL ERROR HANDLER
// =========================================

app.use((err, req, res, next) => {
    console.error("API error:", err.message);

    // Avoid sending another response when
    // a response has already been started.

    if (res.headersSent) {
        return next(err);
    }

    // -------------------------------------
    // CORS ERROR
    // -------------------------------------

    if (err.message === CORS_ERROR_MESSAGE) {
        return res.status(403).json({
            message: CORS_ERROR_MESSAGE
        });
    }

    // -------------------------------------
    // INVALID JSON
    // -------------------------------------

    if (
        err.type === "entity.parse.failed" ||
        (
            err instanceof SyntaxError &&
            err.status === 400
        )
    ) {
        return res.status(400).json({
            message: "Invalid JSON in request body."
        });
    }

    // -------------------------------------
    // REQUEST BODY TOO LARGE
    // -------------------------------------

    if (
        err.type === "entity.too.large" ||
        err.status === 413
    ) {
        return res.status(413).json({
            message: "Request body is too large."
        });
    }

    // -------------------------------------
    // UNEXPECTED SERVER ERROR
    // -------------------------------------

    return res.status(500).json({
        message: "Unexpected server error."
    });
});

// =========================================
// SERVER CONFIGURATION
// =========================================

const PORT =
    Number(process.env.PORT) || 5000;

// =========================================
// CONNECT DATABASE AND START SERVER
// =========================================

async function startServer() {
    try {
        await connectDB();

        const server = app.listen(PORT, () => {
            console.log(
                `BitesToSave API listening on http://localhost:${PORT}`
            );
        });

        server.on("error", (error) => {
            console.error(
                "Server error:",
                error.message
            );

            process.exitCode = 1;
        });

        return server;

    } catch (error) {
        console.error(
            "Server startup failed:",
            error.message
        );

        process.exit(1);
    }
}

// =========================================
// START APPLICATION
// =========================================

// Start the server only when this file
// is executed directly.

if (require.main === module) {
    startServer();
}

// Export Express app for automated testing.
module.exports = app;