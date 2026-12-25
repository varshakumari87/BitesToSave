
const express = require("express");
const protect = require("../middleware/authMiddleware");

const {
    updateLocation,
    updateAvailability,
    getMyDeliveries,
    acceptDelivery,
    rejectDelivery,
    updateDeliveryStatus
} = require("../controllers/deliveryPartnerController");

const router = express.Router();

// --------------------------------------------------
// DELIVERY PARTNER ROUTES
// --------------------------------------------------

// Update current GPS location.
router.put("/location", protect, updateLocation);

// Go online or offline.
router.put("/availability", protect, updateAvailability);

// Get assigned deliveries.
router.get("/my-deliveries", protect, getMyDeliveries);

// Accept an assigned delivery.
router.put("/:orderId/accept", protect, acceptDelivery);

// Reject an assigned delivery.
router.put("/:orderId/reject", protect, rejectDelivery);

// Update delivery progress.
router.put("/:orderId/status", protect, updateDeliveryStatus);

module.exports = router;
