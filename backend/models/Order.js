
const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema({
    food: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Food",
        required: true
    },

    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    restaurant: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    quantity: {
        type: Number,
        required: true,
        min: 1
    },

    // Price per meal when the order was placed.
    unitPrice: {
        type: Number,
        required: true,
        min: 0.01
    },

    // Food subtotal. Kept for compatibility with existing code.
    totalAmount: {
        type: Number,
        required: true,
        min: 0.01
    },

    // Delivery or restaurant pickup.
    orderType: {
        type: String,
        enum: ["delivery", "pickup"],
        default: "pickup",
        index: true
    },

    // Customer delivery address snapshot.
    // Saved independently so later address edits do not
    // change an existing order.
    deliveryAddress: {
        fullName: { type: String, trim: true },
        phone: { type: String, trim: true },
        houseNumber: { type: String, trim: true },
        street: { type: String, trim: true },
        landmark: { type: String, trim: true, default: "" },
        city: { type: String, trim: true },
        state: { type: String, trim: true },
        postalCode: { type: String, trim: true },
        location: {
            type: {
                type: String,
                enum: ["Point"],
                default: "Point"
            },
            coordinates: {
                type: [Number],
                default: undefined
            }
        }
    },

    // Customer-paid delivery fee.
    deliveryFee: {
        type: Number,
        min: 0,
        default: 0
    },

    // Food subtotal + delivery fee.
    grandTotal: {
        type: Number,
        min: 0.01
    },

    // Platform commission (initially 10% of food subtotal).
    platformCommission: {
        type: Number,
        min: 0,
        default: 0
    },

    // Restaurant's earnings after platform commission.
    restaurantEarning: {
        type: Number,
        min: 0,
        default: 0
    },

    // Delivery partner's earnings.
    deliveryPartnerEarning: {
        type: Number,
        min: 0,
        default: 0
    },

    // Assigned delivery partner.
    deliveryPartner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null,
        index: true
    },

    deliveryAssignmentStatus: {
        type: String,
        enum: [
            "not_required",
            "pending",
            "assigned",
            "accepted",
            "rejected",
            "completed",
            "failed"
        ],
        default: "not_required",
        index: true
    },

    assignedAt: {
        type: Date,
        default: null
    },

    acceptedAt: {
        type: Date,
        default: null
    },

    deliveredAt: {
        type: Date,
        default: null
    },

    // Payment information.
    paymentMethod: {
        type: String,
        enum: ["online", "pay_at_pickup"],
        required: true
    },

    paymentStatus: {
        type: String,
        enum: ["pending", "paid", "failed", "refunded"],
        default: "pending",
        index: true
    },

    // Razorpay payment information.
    razorpayOrderId: {
        type: String,
        default: null
    },

    razorpayPaymentId: {
        type: String,
        default: null
    },

    razorpaySignature: {
        type: String,
        default: null,
        select: false
    },

    // Order preparation and fulfilment.
    orderStatus: {
        type: String,
        enum: [
            "confirmed",
            "preparing",
            "ready",
            "picked_up",
            "out_for_delivery",
            "delivered",
            "collected",
            "cancelled",
            "expired"
        ],
        default: "confirmed",
        index: true
    },

    // Time until which reserved stock is held.
    reservationExpiresAt: {
        type: Date,
        required: true,
        index: true
    },

    // Prevent restoring the same reserved stock more than once.
    stockRestored: {
        type: Boolean,
        default: false
    }

}, {
    timestamps: true
});

// Customer order history.
orderSchema.index({
    customer: 1,
    createdAt: -1
});

// Restaurant order management.
orderSchema.index({
    restaurant: 1,
    createdAt: -1
});

// Food-specific order history.
orderSchema.index({
    food: 1,
    createdAt: -1
});

// Delivery partner's assigned orders.
orderSchema.index({
    deliveryPartner: 1,
    orderStatus: 1,
    createdAt: -1
});

// Delivery assignment lookup.
orderSchema.index({
    orderType: 1,
    deliveryAssignmentStatus: 1,
    orderStatus: 1
});

module.exports =
    mongoose.models.Order ||
    mongoose.model("Order", orderSchema);
