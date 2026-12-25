
const express = require("express");
const protect = require("../middleware/authMiddleware");

const {
    updateNGOLocation,
    getNGOLocation
} = require("../controllers/ngoLocationController");

const router = express.Router();

router.get("/", protect, getNGOLocation);
router.put("/", protect, updateNGOLocation);

module.exports = router;
