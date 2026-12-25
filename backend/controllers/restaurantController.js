const mongoose = require("mongoose");
const User = require("../models/User");
const Order = require("../models/Order");

// ==========================================
// HELPERS
// ==========================================

function isValidId(id) {
    return (
        typeof id === "string" &&
        /^[a-fA-F0-9]{24}$/.test(id)
    );
}

// ==========================================
// UPDATE RESTAURANT LOCATION
// ==========================================

async function updateRestaurantLocation(req, res) {
    try {
        if (req.user.role !== "restaurant") {
            return res.status(403).json({
                message:
                    "Only restaurants can update pickup locations."
            });
        }

        const {
            restaurantAddress,
            latitude,
            longitude
        } = req.body || {};

        if (
            typeof restaurantAddress !== "string" ||
            !restaurantAddress.trim()
        ) {
            return res.status(400).json({
                message: "Restaurant address is required."
            });
        }

        if (restaurantAddress.trim().length > 300) {
            return res.status(400).json({
                message: "Address cannot exceed 300 characters."
            });
        }

        if (
            latitude === undefined ||
            longitude === undefined ||
            latitude === null ||
            longitude === null ||
            String(latitude).trim() === "" ||
            String(longitude).trim() === ""
        ) {
            return res.status(400).json({
                message: "Latitude and longitude are required."
            });
        }

        const lat = Number(latitude);
        const lng = Number(longitude);

        if (
            !Number.isFinite(lat) ||
            !Number.isFinite(lng) ||
            lat < -90 ||
            lat > 90 ||
            lng < -180 ||
            lng > 180
        ) {
            return res.status(400).json({
                message: "Invalid latitude or longitude."
            });
        }

        const user = await User.findOneAndUpdate(
            {
                _id: req.user.id,
                role: "restaurant",
                isBlocked: { $ne: true }
            },
            {
                $set: {
                    restaurantAddress:
                        restaurantAddress.trim(),

                    restaurantLocation: {
                        type: "Point",
                        coordinates: [lng, lat]
                    }
                }
            },
            {
                new: true,
                runValidators: true
            }
        ).select("name restaurantAddress restaurantLocation");

        if (!user) {
            return res.status(404).json({
                message: "Restaurant account not found."
            });
        }

        return res.status(200).json({
            message:
                "Restaurant pickup location saved successfully.",

            restaurant: {
                id: user._id,
                name: user.name,
                restaurantAddress: user.restaurantAddress,
                restaurantLocation: user.restaurantLocation
            }
        });

    } catch (error) {
        console.error("Restaurant location error:", error);

        return res.status(500).json({
            message: "Unable to update restaurant location."
        });
    }
}

// ==========================================
// GET RESTAURANT ORDERS
// ==========================================

async function getRestaurantOrders(req, res) {
    try {
        if (req.user.role !== "restaurant") {
            return res.status(403).json({
                message:
                    "Only restaurants can view restaurant orders."
            });
        }

        const orders = await Order.find({
            restaurant: req.user.id,

            orderStatus: {
                $nin: ["cancelled", "expired"]
            }
        })
            .populate(
                "food",
                "foodName foodType imageUrl"
            )
            .populate(
                "customer",
                "name email"
            )
            .populate(
                "deliveryPartner",
                "name email"
            )
            .sort({
                createdAt: -1,
                _id: -1
            })
            .limit(100)
            .lean();

        return res.status(200).json({
            count: orders.length,
            orders
        });

    } catch (error) {
        console.error("Restaurant orders error:", error);

        return res.status(500).json({
            message: "Unable to fetch restaurant orders."
        });
    }
}

// ==========================================
// UPDATE RESTAURANT ORDER STATUS
// ==========================================

async function updateRestaurantOrderStatus(req, res) {
    try {
        if (req.user.role !== "restaurant") {
            return res.status(403).json({
                message:
                    "Only restaurants can update order status."
            });
        }

        const { id } = req.params;
        const { status } = req.body || {};

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "Invalid order ID."
            });
        }

        const transitions = {
            preparing: "confirmed",
            ready: "preparing",
            collected: "ready"
        };

        if (
            typeof status !== "string" ||
            !Object.prototype.hasOwnProperty.call(
                transitions,
                status
            )
        ) {
            return res.status(400).json({
                message: "Invalid restaurant order status."
            });
        }

        // Online orders must be paid.
        // Pending pay-at-pickup orders may be prepared.
        const paymentFilter = {
            $or: [
                {
                    paymentStatus: "paid"
                },
                {
                    orderType: "pickup",
                    paymentMethod: "pay_at_pickup",
                    paymentStatus: "pending"
                }
            ]
        };

        const filter = {
            _id: id,
            restaurant: req.user.id,
            orderStatus: transitions[status],
            stockRestored: false,
            ...paymentFilter
        };

        // Only pickup orders can be collected
        // directly from the restaurant.
        if (status === "collected") {
            filter.orderType = "pickup";
        }

        const order = await Order.findOneAndUpdate(
            filter,
            {
                $set: {
                    orderStatus: status
                }
            },
            {
                new: true,
                runValidators: true
            }
        )
            .populate(
                "food",
                "foodName foodType imageUrl"
            )
            .populate(
                "customer",
                "name email"
            )
            .populate(
                "deliveryPartner",
                "name email"
            );

        if (!order) {
            return res.status(409).json({
                message:
                    "Order not found, payment incomplete, or status transition not allowed."
            });
        }

        return res.status(200).json({
            message:
                `Order status updated to ${status} successfully.`,
            order
        });

    } catch (error) {
        console.error("Restaurant status error:", error);

        return res.status(500).json({
            message: "Unable to update restaurant order status."
        });
    }
}

// ==========================================
// EXPORTS
// ==========================================

module.exports = {
    updateRestaurantLocation,
    getRestaurantOrders,
    updateRestaurantOrderStatus
};