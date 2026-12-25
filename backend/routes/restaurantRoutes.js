
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
    updateRestaurantLocation,
    getRestaurantOrders,
    updateRestaurantOrderStatus
} = require("../controllers/restaurantController");

// Save restaurant pickup location.
router.put(
    "/location",
    protect,
    updateRestaurantLocation
);

// Get restaurant orders.
router.get(
    "/orders",
    protect,
    getRestaurantOrders
);

// Update restaurant order status.
router.put(
    "/orders/:id/status",
    protect,
    updateRestaurantOrderStatus
);

module.exports = router;
