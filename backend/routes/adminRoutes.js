const express = require("express");
const router = express.Router();

// =========================================
// MIDDLEWARE
// =========================================

const {
    authorize
} = require("../middleware/authMiddleware");

const protect = require("../middleware/authMiddleware");

// =========================================
// ADMIN CONTROLLER
// =========================================

const {
    getAdminStats,
    getAllUsers,
    blockUser,
    unblockUser,
    getPendingDeliveryPartners,
    approveDeliveryPartner
} = require("../controllers/adminController");

// =========================================
// ADMIN ORDER CONTROLLER
// =========================================

const {
    getAllOrders
} = require("../controllers/adminOrderController");

// =========================================
// ADMIN AUTHENTICATION & AUTHORIZATION
// =========================================

// Every route below requires:
// 1. A valid JWT authentication token.
// 2. An account with the "admin" role.

router.use(protect, authorize("admin"));

// =========================================
// ADMIN DASHBOARD
// =========================================

// Get overall platform statistics
router.get(
    "/stats",
    getAdminStats
);

// =========================================
// USER MANAGEMENT
// =========================================

// Get all registered users
// Supports controller-defined pagination, search and role filtering
router.get(
    "/users",
    getAllUsers
);

// Block a user account
router.put(
    "/users/:id/block",
    blockUser
);

// Unblock a user account
router.put(
    "/users/:id/unblock",
    unblockUser
);

// =========================================
// ORDER MANAGEMENT
// =========================================

// Get all platform orders
// Used by the Admin Orders page
router.get(
    "/orders",
    getAllOrders
);

// =========================================
// DELIVERY PARTNER MANAGEMENT
// =========================================

// Get delivery partners awaiting approval
router.get(
    "/delivery-partners/pending",
    getPendingDeliveryPartners
);

// Approve a delivery partner
router.put(
    "/delivery-partners/:id/approve",
    approveDeliveryPartner
);

// =========================================
// EXPORT ROUTER
// =========================================

module.exports = router;