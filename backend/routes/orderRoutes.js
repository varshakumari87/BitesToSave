
const express = require("express");
const protect = require("../middleware/authMiddleware");

const {
    createOrder,
    getMyOrders,
    getOrderTracking,
    cancelOrder
} = require("../controllers/orderController");

const router = express.Router();

// Customer order history
router.get("/my-orders", protect, getMyOrders);

// Customer live order tracking
router.get("/:id/track", protect, getOrderTracking);

// Create a new order
router.post("/", protect, createOrder);

// Cancel an order
router.put("/:id/cancel", protect, cancelOrder);

module.exports = router;
