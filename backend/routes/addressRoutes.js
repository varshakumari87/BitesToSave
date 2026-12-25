
const express = require("express");
const protect = require("../middleware/authMiddleware");

const {
    createAddress,
    getMyAddresses,
    updateAddress,
    deleteAddress,
    setDefaultAddress
} = require("../controllers/addressController");

const router = express.Router();

// Save a new address.
router.post("/", protect, createAddress);

// Get all saved addresses.
router.get("/", protect, getMyAddresses);

// Update an address.
router.put("/:id", protect, updateAddress);

// Delete an address.
router.delete("/:id", protect, deleteAddress);

// Set default address.
router.patch("/:id/default", protect, setDefaultAddress);

module.exports = router;
