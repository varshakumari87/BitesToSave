const express = require("express");

const {
    createRequest,
    getRequests,
    updateRequest
} = require("../controllers/foodRequestController");

const protect = require("../middleware/authMiddleware");

const router = express.Router();

// ==========================================
// CREATE FOOD REQUEST
// ==========================================
//
// POST /api/foodRequests
//
// Authentication required.
// NGO accounts only.
// Requests must be for free food donations.
// ==========================================

router.post(
    "/",
    protect,
    createRequest
);

// ==========================================
// GET FOOD REQUESTS
// ==========================================
//
// GET /api/foodRequests
//
// Authentication required.
//
// NGO:
// View own food requests.
//
// Restaurant:
// View requests for own donations.
//
// Admin:
// View all donation requests.
//
// Role permissions are enforced in the controller.
// ==========================================

router.get(
    "/",
    protect,
    getRequests
);

// ==========================================
// UPDATE FOOD REQUEST STATUS
// ==========================================
//
// PUT /api/foodRequests/:id
//
// Authentication required.
//
// Restaurant:
// Manage requests for own donations.
//
// Admin:
// Manage donation requests.
//
// Supported statuses:
// approved
// rejected
// completed
//
// Status transitions and ownership are enforced
// inside the controller.
// ==========================================

router.put(
    "/:id",
    protect,
    updateRequest
);

// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;