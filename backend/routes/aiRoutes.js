const express = require("express");

const protect = require("../middleware/authMiddleware");
const aiRateLimit = require("../middleware/aiRateLimit");

const {
    createFoodDescription
} = require("../controllers/aiController");

const router = express.Router();

router.post(
    "/food-description",
    protect,
    aiRateLimit,
    createFoodDescription
);

module.exports = router;