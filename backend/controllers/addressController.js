
const mongoose = require("mongoose");
const Address = require("../models/Address");

// --------------------------------------------------
// VALIDATE ADDRESS INPUT
// --------------------------------------------------

function validateAddressInput(data) {
    const requiredFields = [
        "fullName",
        "phone",
        "houseNumber",
        "street",
        "city",
        "state",
        "postalCode"
    ];

    for (const field of requiredFields) {
        if (
            typeof data[field] !== "string" ||
            !data[field].trim()
        ) {
            return `${field} is required.`;
        }
    }

    if (data.fullName.trim().length > 80) {
        return "Full name cannot exceed 80 characters.";
    }

    if (!/^[0-9+\-\s()]{7,20}$/.test(data.phone.trim())) {
        return "Enter a valid phone number.";
    }

    if (data.houseNumber.trim().length > 100) {
        return "House number cannot exceed 100 characters.";
    }

    if (data.street.trim().length > 150) {
        return "Street cannot exceed 150 characters.";
    }

    if (data.city.trim().length > 80) {
        return "City cannot exceed 80 characters.";
    }

    if (data.state.trim().length > 80) {
        return "State cannot exceed 80 characters.";
    }

    if (!/^[a-zA-Z0-9\s-]{3,12}$/.test(data.postalCode.trim())) {
        return "Enter a valid postal code.";
    }

    if (
        data.landmark !== undefined &&
        (
            typeof data.landmark !== "string" ||
            data.landmark.length > 150
        )
    ) {
        return "Landmark cannot exceed 150 characters.";
    }

    if (
        data.addressType !== undefined &&
        !["home", "work", "other"].includes(data.addressType)
    ) {
        return "Address type must be home, work, or other.";
    }

    if (data.location !== undefined) {
        const coordinates = data.location?.coordinates;

        if (
            data.location?.type !== "Point" ||
            !Array.isArray(coordinates) ||
            coordinates.length !== 2
        ) {
            return "A valid location is required.";
        }

        const [longitude, latitude] = coordinates;

        if (
            !Number.isFinite(longitude) ||
            !Number.isFinite(latitude) ||
            longitude < -180 ||
            longitude > 180 ||
            latitude < -90 ||
            latitude > 90
        ) {
            return "Invalid longitude or latitude.";
        }
    }

    return null;
}

// --------------------------------------------------
// FORMAT ADDRESS DATA
// --------------------------------------------------

function getAddressData(data) {
    return {
        fullName: data.fullName.trim(),
        phone: data.phone.trim(),
        houseNumber: data.houseNumber.trim(),
        street: data.street.trim(),
        landmark: data.landmark?.trim() || "",
        city: data.city.trim(),
        state: data.state.trim(),
        postalCode: data.postalCode.trim(),
        addressType: data.addressType || "home",
        ...(data.location !== undefined && {
            location: {
                type: "Point",
                coordinates: [...data.location.coordinates]
            }
        })
    };
}

// --------------------------------------------------
// CREATE ADDRESS
// --------------------------------------------------

async function createAddress(req, res) {
    try {
        if (req.user.role !== "customer") {
            return res.status(403).json({
                message: "Only customers can save addresses."
            });
        }

        const validationError = validateAddressInput(req.body);

        if (validationError) {
            return res.status(400).json({
                message: validationError
            });
        }

        const existingCount = await Address.countDocuments({
            customer: req.user.id
        });

        if (existingCount >= 10) {
            return res.status(400).json({
                message: "You can save a maximum of 10 addresses."
            });
        }

        const isDefault =
            req.body.isDefault === true || existingCount === 0;

        const address = await Address.create({
            ...getAddressData(req.body),
            customer: req.user.id,
            isDefault
        });

        return res.status(201).json({
            message: "Address saved successfully.",
            address
        });

    } catch (error) {
        console.error("Create address error:", error);

        return res.status(500).json({
            message: "Unable to save address."
        });
    }
}

// --------------------------------------------------
// GET CUSTOMER ADDRESSES
// --------------------------------------------------

async function getMyAddresses(req, res) {
    try {
        if (req.user.role !== "customer") {
            return res.status(403).json({
                message: "Only customers can view saved addresses."
            });
        }

        const addresses = await Address.find({
            customer: req.user.id
        }).sort({
            isDefault: -1,
            createdAt: -1
        });

        return res.status(200).json({
            count: addresses.length,
            addresses
        });

    } catch (error) {
        console.error("Get addresses error:", error);

        return res.status(500).json({
            message: "Unable to fetch addresses."
        });
    }
}

// --------------------------------------------------
// UPDATE ADDRESS
// --------------------------------------------------

async function updateAddress(req, res) {
    try {
        if (req.user.role !== "customer") {
            return res.status(403).json({
                message: "Only customers can update addresses."
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid address ID."
            });
        }

        const validationError = validateAddressInput(req.body);

        if (validationError) {
            return res.status(400).json({
                message: validationError
            });
        }

        const address = await Address.findOne({
            _id: req.params.id,
            customer: req.user.id
        });

        if (!address) {
            return res.status(404).json({
                message: "Address not found."
            });
        }

        const updateData = getAddressData(req.body);

        Object.assign(address, updateData);

        await address.save();

        return res.status(200).json({
            message: "Address updated successfully.",
            address
        });

    } catch (error) {
        console.error("Update address error:", error);

        return res.status(500).json({
            message: "Unable to update address."
        });
    }
}

// --------------------------------------------------
// DELETE ADDRESS
// --------------------------------------------------

async function deleteAddress(req, res) {
    try {
        if (req.user.role !== "customer") {
            return res.status(403).json({
                message: "Only customers can delete addresses."
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid address ID."
            });
        }

        const address = await Address.findOneAndDelete({
            _id: req.params.id,
            customer: req.user.id
        });

        if (!address) {
            return res.status(404).json({
                message: "Address not found."
            });
        }

        // If the default address was deleted,
        // promote the most recently created address.
        if (address.isDefault) {
            const nextAddress = await Address.findOne({
                customer: req.user.id
            }).sort({ createdAt: -1 });

            if (nextAddress) {
                nextAddress.isDefault = true;
                await nextAddress.save();
            }
        }

        return res.status(200).json({
            message: "Address deleted successfully."
        });

    } catch (error) {
        console.error("Delete address error:", error);

        return res.status(500).json({
            message: "Unable to delete address."
        });
    }
}

// --------------------------------------------------
// SET DEFAULT ADDRESS
// --------------------------------------------------

async function setDefaultAddress(req, res) {
    try {
        if (req.user.role !== "customer") {
            return res.status(403).json({
                message: "Only customers can select a default address."
            });
        }

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid address ID."
            });
        }

        const address = await Address.findOne({
            _id: req.params.id,
            customer: req.user.id
        });

        if (!address) {
            return res.status(404).json({
                message: "Address not found."
            });
        }

        await Address.updateMany(
            { customer: req.user.id },
            { $set: { isDefault: false } }
        );

        address.isDefault = true;
        await address.save();

        return res.status(200).json({
            message: "Default address updated successfully.",
            address
        });

    } catch (error) {
        console.error("Set default address error:", error);

        return res.status(500).json({
            message: "Unable to update default address."
        });
    }
}

// --------------------------------------------------
// EXPORT FUNCTIONS
// --------------------------------------------------

module.exports = {
    createAddress,
    getMyAddresses,
    updateAddress,
    deleteAddress,
    setDefaultAddress
};
