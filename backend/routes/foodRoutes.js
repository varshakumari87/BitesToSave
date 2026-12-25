const express = require("express");

const {
    addFood,
    getFood,
    getFoodById,
    updateFood,
    deleteFood,
    getDashboardStats
} = require("../controllers/foodController");

const protect = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const router = express.Router();

// ==========================================
// CONDITIONAL AUTHENTICATION
// ==========================================
// Public food browsing remains accessible.
// Requests using mine=true require login.

const protectMyFood = (req, res, next) => {
    if (req.query.mine === "true") {
        return protect(req, res, next);
    }

    return next();
};

// ==========================================
// DASHBOARD STATISTICS
// ==========================================
// GET /api/food/stats
// Authentication required.

router.get(
    "/stats",
    protect,
    getDashboardStats
);

// ==========================================
// ADD FOOD
// ==========================================
// POST /api/food
// Authentication required.
// Image upload is optional.

router.post(
    "/",
    protect,
    upload.single("foodImage"),
    addFood
);

// ==========================================
// GET FOOD LISTINGS
// ==========================================
//
// GET /api/food
// Public food listings.
//
// GET /api/food?listingType=sale
// Customer food listings.
//
// GET /api/food?listingType=donation
// NGO donation listings.
//
// GET /api/food?mine=true
// Authenticated user's listings.
// Admin-wide access depends on getFood controller.
// ==========================================

router.get(
    "/",
    protectMyFood,
    getFood
);

// ==========================================
// GET SINGLE FOOD LISTING
// ==========================================
// GET /api/food/:id
// Public endpoint.

router.get(
    "/:id",
    getFoodById
);

// ==========================================
// UPDATE FOOD LISTING
// ==========================================
// PUT /api/food/:id
// Authentication required.

router.put(
    "/:id",
    protect,
    updateFood
);

// ==========================================
// DELETE FOOD LISTING
// ==========================================
// DELETE /api/food/:id
// Authentication required.

router.delete(
    "/:id",
    protect,
    deleteFood
);

// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;