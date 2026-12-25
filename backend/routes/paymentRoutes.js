
const express = require("express");

const router = express.Router();

const {
    createRazorpayOrder,
    verifyRazorpayPayment
} = require("../controllers/paymentController");

const authMiddleware = require("../middleware/authMiddleware");

// Create Razorpay payment order
router.post(
    "/create-order",
    authMiddleware,
    createRazorpayOrder
);

// Verify Razorpay payment
router.post(
    "/verify",
    authMiddleware,
    verifyRazorpayPayment
);

module.exports = router;
