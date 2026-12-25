
const mongoose = require("mongoose");

const foodSchema = new mongoose.Schema({
    foodName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },

    foodType: {
        type: String,
        trim: true,
        default: "Other",
        maxlength: 60,
        index: true
    },

    description: {
        type: String,
        required: true,
        trim: true,
        maxlength: 1000
    },

    // Food image URL
    imageUrl: {
        type: String,
        trim: true,
        default: "",
        maxlength: 1000
    },

    // Total quantity originally listed
    quantity: {
        type: Number,
        required: true,
        min: 1
    },

    // Remaining quantity available
    availableQuantity: {
        type: Number,
        min: 0
    },

    mealcount: {
        type: Number,
        default: 1,
        min: 1
    },

    isVegetarian: {
        type: Boolean,
        default: false
    },

    expiryTime: {
        type: Date,
        required: true
    },

    pickupDeadline: {
        type: Date
    },

    // Donation or discounted sale
    listingType: {
        type: String,
        enum: ["donation", "sale"],
        default: "donation",
        index: true
    },

    // Required for sale listings
    originalPrice: {
        type: Number,
        min: 0.01,
        required: function () {
            return this.listingType === "sale";
        }
    },

    salePrice: {
        type: Number,
        min: 0.01,
        required: function () {
            return this.listingType === "sale";
        },
        validate: {
            validator: function (value) {
                if (this.listingType !== "sale") {
                    return true;
                }

                return (
                    typeof value === "number" &&
                    typeof this.originalPrice === "number" &&
                    value < this.originalPrice
                );
            },
            message: "Sale price must be lower than original price."
        }
    },

    // Ordering options for sale listings
    isDeliveryAvailable: {
        type: Boolean,
        default: true
    },

    isPickupAvailable: {
        type: Boolean,
        default: true
    },

    restaurant: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    status: {
        type: String,
        enum: [
            "available",
            "requested",
            "claimed",
            "expired",
            "sold_out"
        ],
        default: "available",
        index: true
    }

}, { timestamps: true });

// Indexes
foodSchema.index({ status: 1, expiryTime: 1 });
foodSchema.index({
    listingType: 1,
    status: 1,
    expiryTime: 1
});
foodSchema.index({ restaurant: 1, createdAt: -1 });
foodSchema.index({
    listingType: 1,
    foodType: 1,
    status: 1
});

module.exports =
    mongoose.models.Food ||
    mongoose.model("Food", foodSchema);
