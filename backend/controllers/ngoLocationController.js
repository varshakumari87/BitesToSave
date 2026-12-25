
const User = require("../models/User");

// Save or update NGO location
const updateNGOLocation = async (req, res) => {
    try {
        const { address, latitude, longitude } = req.body;

        // Validate address
        if (!address || typeof address !== "string" || !address.trim()) {
            return res.status(400).json({
                message: "NGO address is required."
            });
        }

        // Validate coordinates
        if (
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude) ||
            latitude < -90 ||
            latitude > 90 ||
            longitude < -180 ||
            longitude > 180
        ) {
            return res.status(400).json({
                message: "Valid latitude and longitude are required."
            });
        }

        // Only NGOs can update NGO location
        if (req.user.role !== "ngo") {
            return res.status(403).json({
                message: "Only NGOs can update this location."
            });
        }

        const ngo = await User.findOneAndUpdate(
            {
                _id: req.user.id,
                role: "ngo"
            },
            {
                $set: {
                    ngoAddress: address.trim(),
                    ngoLocation: {
                        type: "Point",
                        coordinates: [longitude, latitude]
                    },
                    ngoLocationUpdatedAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        ).select("-password");

        if (!ngo) {
            return res.status(404).json({
                message: "NGO account not found."
            });
        }

        return res.status(200).json({
            message: "NGO location updated successfully.",
            location: {
                address: ngo.ngoAddress,
                latitude: ngo.ngoLocation.coordinates[1],
                longitude: ngo.ngoLocation.coordinates[0],
                updatedAt: ngo.ngoLocationUpdatedAt
            }
        });

    } catch (error) {
        console.error("Update NGO location error:", error);

        return res.status(500).json({
            message: "Failed to update NGO location."
        });
    }
};

// Get logged-in NGO location
const getNGOLocation = async (req, res) => {
    try {
        if (req.user.role !== "ngo") {
            return res.status(403).json({
                message: "Only NGOs can access this location."
            });
        }

        const ngo = await User.findOne({
            _id: req.user.id,
            role: "ngo"
        }).select("ngoAddress ngoLocation ngoLocationUpdatedAt");

        if (!ngo) {
            return res.status(404).json({
                message: "NGO account not found."
            });
        }

        return res.status(200).json({
            location: ngo.ngoLocation
                ? {
                    address: ngo.ngoAddress,
                    latitude: ngo.ngoLocation.coordinates[1],
                    longitude: ngo.ngoLocation.coordinates[0],
                    updatedAt: ngo.ngoLocationUpdatedAt
                }
                : null
        });

    } catch (error) {
        console.error("Get NGO location error:", error);

        return res.status(500).json({
            message: "Failed to fetch NGO location."
        });
    }
};

module.exports = {
    updateNGOLocation,
    getNGOLocation
};
