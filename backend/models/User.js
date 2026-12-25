
const mongoose = require("mongoose");

// GeoJSON Point schema
const pointSchema = new mongoose.Schema(
    {
        type: {
            type: String,
            enum: ["Point"],
            required: true
        },
        coordinates: {
            type: [Number],
            required: true,
            default: undefined
        }
    },
    { _id: false }
);

const userSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
        minlength: 2,
        maxlength: 80
    },

    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        maxlength: 254
    },

    password: {
        type: String,
        required: true,
        select: false
    },

    role: {
        type: String,
        enum: [
            "restaurant",
            "ngo",
            "admin",
            "customer",
            "delivery_partner"
        ],
        required: true
    },

    isBlocked: {
        type: Boolean,
        default: false
    },

    // Restaurant pickup address
    restaurantAddress: {
        type: String,
        trim: true,
        maxlength: 300
    },

    // Restaurant GPS location
    restaurantLocation: {
        type: pointSchema,
        default: undefined
    },

    // NGO address
    ngoAddress: {
        type: String,
        trim: true,
        maxlength: 300
    },

    // NGO GPS location
    ngoLocation: {
        type: pointSchema,
        default: undefined
    },

    // When NGO location was last updated
    ngoLocationUpdatedAt: {
        type: Date,
        default: null
    },

    deliveryPartnerStatus: {
        type: String,
        enum: ["pending", "approved", "rejected"],
        default: "pending"
    },

    isAvailable: {
        type: Boolean,
        default: false
    },

    // Delivery partner GPS location
    currentLocation: {
        type: pointSchema,
        default: undefined
    },

    locationUpdatedAt: {
        type: Date,
        default: null
    }

}, { timestamps: true });

// Geographic indexes
userSchema.index({ currentLocation: "2dsphere" });
userSchema.index({ restaurantLocation: "2dsphere" });
userSchema.index({ ngoLocation: "2dsphere" });

module.exports =
    mongoose.models.User ||
    mongoose.model("User", userSchema);
