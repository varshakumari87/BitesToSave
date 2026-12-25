
const mongoose = require("mongoose");

const addressSchema = new mongoose.Schema({
    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        index: true
    },

    addressType: {
        type: String,
        enum: ["home", "work", "other"],
        default: "home"
    },

    fullName: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80
    },

    phone: {
        type: String,
        required: true,
        trim: true,
        maxlength: 20
    },

    houseNumber: {
        type: String,
        required: true,
        trim: true,
        maxlength: 100
    },

    street: {
        type: String,
        required: true,
        trim: true,
        maxlength: 150
    },

    landmark: {
        type: String,
        trim: true,
        maxlength: 150,
        default: ""
    },

    city: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80
    },

    state: {
        type: String,
        required: true,
        trim: true,
        maxlength: 80
    },

    postalCode: {
        type: String,
        required: true,
        trim: true,
        maxlength: 12
    },

    location: {
        type: {
            type: String,
            enum: ["Point"],
            default: "Point"
        },

        coordinates: {
            type: [Number],
            default: undefined,
            validate: {
                validator: function (coordinates) {
                    if (!coordinates) return true;

                    return (
                        coordinates.length === 2 &&
                        coordinates.every(Number.isFinite) &&
                        coordinates[0] >= -180 &&
                        coordinates[0] <= 180 &&
                        coordinates[1] >= -90 &&
                        coordinates[1] <= 90
                    );
                },
                message: "Invalid longitude or latitude."
            }
        }
    },

    isDefault: {
        type: Boolean,
        default: false
    }

}, { timestamps: true });

// Efficient customer address lookup
addressSchema.index({ customer: 1, createdAt: -1 });

// Geographic lookup for delivery calculations
addressSchema.index({ location: "2dsphere" });

module.exports =
    mongoose.models.Address ||
    mongoose.model("Address", addressSchema);
