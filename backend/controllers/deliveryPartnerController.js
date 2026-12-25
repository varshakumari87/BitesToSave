const mongoose = require("mongoose");
const User = require("../models/User");
const Order = require("../models/Order");

const ACTIVE_STATUSES = [
    "confirmed",
    "preparing",
    "ready",
    "picked_up",
    "out_for_delivery"
];

const ALLOWED_TRANSITIONS = {
    picked_up: ["ready"],
    out_for_delivery: ["picked_up"],
    delivered: ["out_for_delivery"]
};

// ==========================================
// HELPERS
// ==========================================

function isValidId(id) {
    return mongoose.isValidObjectId(id);
}

function isValidLocation(location) {
    if (
        !location ||
        location.type !== "Point" ||
        !Array.isArray(location.coordinates) ||
        location.coordinates.length !== 2
    ) {
        return false;
    }

    const [lng, lat] = location.coordinates;

    return (
        Number.isFinite(lng) &&
        Number.isFinite(lat) &&
        lng >= -180 &&
        lng <= 180 &&
        lat >= -90 &&
        lat <= 90
    );
}

async function isApprovedPartner(req) {
    if (
        !req.user ||
        req.user.role !== "delivery_partner"
    ) {
        return false;
    }

    const partner = await User.exists({
        _id: req.user.id,
        role: "delivery_partner",
        deliveryPartnerStatus: "approved",
        isBlocked: { $ne: true }
    });

    return Boolean(partner);
}

function eligibleOrderFilter(orderId) {
    return {
        _id: orderId,
        orderType: "delivery",
        paymentStatus: "paid",
        orderStatus: {
            $in: ["confirmed", "preparing", "ready"]
        },
        deliveryPartner: null,
        deliveryAssignmentStatus: "pending"
    };
}

// ==========================================
// ASSIGN NEAREST DELIVERY PARTNER
// ==========================================

async function assignDeliveryPartner(
    orderId,
    excludedPartnerId = null
) {
    if (!isValidId(orderId)) {
        throw new Error("Invalid order ID.");
    }

    const order = await Order.findOne(
        eligibleOrderFilter(orderId)
    ).select("restaurant").lean();

    if (!order) {
        return {
            assigned: false,
            message:
                "Order is not eligible for delivery assignment."
        };
    }

    // Use restaurant pickup coordinates.
    const restaurant = await User.findById(
        order.restaurant
    )
        .select("restaurantLocation")
        .lean();

    if (!isValidLocation(restaurant?.restaurantLocation)) {
        return {
            assigned: false,
            message:
                "Restaurant pickup coordinates are unavailable."
        };
    }

    const partnerFilter = {
        role: "delivery_partner",
        deliveryPartnerStatus: "approved",
        isBlocked: { $ne: true },
        isAvailable: true,
        currentLocation: {
            $near: {
                $geometry: restaurant.restaurantLocation
            }
        }
    };

    if (excludedPartnerId) {
        partnerFilter._id = {
            $ne: excludedPartnerId
        };
    }

    const candidates = await User.find(partnerFilter)
        .select("_id")
        .limit(10)
        .lean();

    for (const candidate of candidates) {
        const session = await mongoose.startSession();

        let result = null;

        try {
            await session.withTransaction(async () => {
                result = null;

                const reservedPartner =
                    await User.findOneAndUpdate(
                        {
                            _id: candidate._id,
                            role: "delivery_partner",
                            deliveryPartnerStatus:
                                "approved",
                            isBlocked: { $ne: true },
                            isAvailable: true
                        },
                        {
                            $set: {
                                isAvailable: false
                            }
                        },
                        {
                            new: true,
                            session
                        }
                    );

                if (!reservedPartner) return;

                const assignedOrder =
                    await Order.findOneAndUpdate(
                        eligibleOrderFilter(orderId),
                        {
                            $set: {
                                deliveryPartner:
                                    reservedPartner._id,
                                deliveryAssignmentStatus:
                                    "assigned",
                                assignedAt: new Date()
                            }
                        },
                        {
                            new: true,
                            session
                        }
                    );

                // Abort the transaction so partner availability
                // is not changed if the order was already assigned.
                if (!assignedOrder) {
                    throw new Error(
                        "Order assignment changed."
                    );
                }

                result = {
                    assigned: true,
                    message:
                        "Delivery partner assigned successfully.",
                    partnerId: reservedPartner._id,
                    orderId: assignedOrder._id
                };
            });

            if (result) return result;

        } catch (error) {
            if (
                error.message ===
                "Order assignment changed."
            ) {
                return {
                    assigned: false,
                    message:
                        "Order was already processed or assigned."
                };
            }

            throw error;

        } finally {
            await session.endSession();
        }
    }

    return {
        assigned: false,
        message:
            "No available approved delivery partner found."
    };
}

// ==========================================
// UPDATE PARTNER LOCATION
// ==========================================

async function updateLocation(req, res) {
    try {
        if (!(await isApprovedPartner(req))) {
            return res.status(403).json({
                message:
                    "Only approved delivery partners can update location."
            });
        }

        const { longitude, latitude } = req.body || {};

        if (
            longitude === undefined ||
            latitude === undefined ||
            longitude === null ||
            latitude === null ||
            longitude === "" ||
            latitude === ""
        ) {
            return res.status(400).json({
                message:
                    "Please provide valid longitude and latitude."
            });
        }

        const lng = Number(longitude);
        const lat = Number(latitude);

        const location = {
            type: "Point",
            coordinates: [lng, lat]
        };

        if (!isValidLocation(location)) {
            return res.status(400).json({
                message:
                    "Please provide valid longitude and latitude."
            });
        }

        const partner = await User.findOneAndUpdate(
            {
                _id: req.user.id,
                role: "delivery_partner",
                deliveryPartnerStatus: "approved",
                isBlocked: { $ne: true }
            },
            {
                $set: {
                    currentLocation: location,
                    locationUpdatedAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        ).select("currentLocation locationUpdatedAt");

        if (!partner) {
            return res.status(404).json({
                message: "Delivery partner not found."
            });
        }

        return res.status(200).json({
            message: "Location updated successfully.",
            location: partner.currentLocation,
            locationUpdatedAt:
                partner.locationUpdatedAt
        });

    } catch (error) {
        console.error("Update location error:", error);

        return res.status(500).json({
            message: "Failed to update location."
        });
    }
}

// ==========================================
// UPDATE PARTNER AVAILABILITY
// ==========================================

async function updateAvailability(req, res) {
    let session;

    try {
        if (!(await isApprovedPartner(req))) {
            return res.status(403).json({
                message:
                    "Only approved delivery partners can change availability."
            });
        }

        const { isAvailable } = req.body || {};

        if (typeof isAvailable !== "boolean") {
            return res.status(400).json({
                message:
                    "isAvailable must be true or false."
            });
        }

        session = await mongoose.startSession();

        let result = null;
        let conflict = false;

        await session.withTransaction(async () => {
            result = null;
            conflict = false;

            if (isAvailable) {
                const activeOrder = await Order.exists({
                    deliveryPartner: req.user.id,
                    orderType: "delivery",
                    orderStatus: {
                        $in: ACTIVE_STATUSES
                    },
                    deliveryAssignmentStatus: {
                        $in: ["assigned", "accepted"]
                    }
                }).session(session);

                if (activeOrder) {
                    conflict = true;
                    return;
                }
            }

            result = await User.findOneAndUpdate(
                {
                    _id: req.user.id,
                    role: "delivery_partner",
                    deliveryPartnerStatus: "approved",
                    isBlocked: { $ne: true }
                },
                {
                    $set: { isAvailable }
                },
                {
                    new: true,
                    session
                }
            );
        });

        if (conflict) {
            return res.status(409).json({
                message:
                    "You cannot become available while you have an active delivery."
            });
        }

        if (!result) {
            return res.status(404).json({
                message: "Delivery partner not found."
            });
        }

        return res.status(200).json({
            message: `Availability updated to ${
                isAvailable ? "online" : "offline"
            }.`,
            isAvailable
        });

    } catch (error) {
        console.error(
            "Update availability error:",
            error
        );

        return res.status(500).json({
            message: "Failed to update availability."
        });

    } finally {
        if (session) await session.endSession();
    }
}

// ==========================================
// GET PARTNER DELIVERIES
// ==========================================

async function getMyDeliveries(req, res) {
    try {
        if (!(await isApprovedPartner(req))) {
            return res.status(403).json({
                message:
                    "Only approved delivery partners can view deliveries."
            });
        }

        const orders = await Order.find({
            deliveryPartner: req.user.id
        })
            .populate(
                "food",
                "foodName imageUrl quantity"
            )
            .populate("customer", "name email")
            .populate("restaurant", "name email")
            .sort({
                createdAt: -1,
                _id: -1
            })
            .lean();

        return res.status(200).json({
            count: orders.length,
            orders
        });

    } catch (error) {
        console.error("Get deliveries error:", error);

        return res.status(500).json({
            message: "Failed to fetch deliveries."
        });
    }
}

// ==========================================
// ACCEPT DELIVERY
// ==========================================

async function acceptDelivery(req, res) {
    try {
        if (!(await isApprovedPartner(req))) {
            return res.status(403).json({
                message:
                    "Only approved delivery partners can accept deliveries."
            });
        }

        const { orderId } = req.params;

        if (!isValidId(orderId)) {
            return res.status(400).json({
                message: "Invalid order ID."
            });
        }

        const order = await Order.findOneAndUpdate(
            {
                _id: orderId,
                deliveryPartner: req.user.id,
                deliveryAssignmentStatus: "assigned",
                paymentStatus: "paid",
                orderType: "delivery",
                orderStatus: {
                    $in: [
                        "confirmed",
                        "preparing",
                        "ready"
                    ]
                }
            },
            {
                $set: {
                    deliveryAssignmentStatus: "accepted",
                    acceptedAt: new Date()
                }
            },
            {
                new: true
            }
        );

        if (!order) {
            return res.status(409).json({
                message:
                    "Assigned delivery not found or already processed."
            });
        }

        return res.status(200).json({
            message: "Delivery accepted successfully.",
            order
        });

    } catch (error) {
        console.error("Accept delivery error:", error);

        return res.status(500).json({
            message: "Failed to accept delivery."
        });
    }
}

// ==========================================
// REJECT DELIVERY
// ==========================================

async function rejectDelivery(req, res) {
    let session;

    try {
        if (!(await isApprovedPartner(req))) {
            return res.status(403).json({
                message:
                    "Only approved delivery partners can reject deliveries."
            });
        }

        const { orderId } = req.params;

        if (!isValidId(orderId)) {
            return res.status(400).json({
                message: "Invalid order ID."
            });
        }

        session = await mongoose.startSession();

        let order = null;

        await session.withTransaction(async () => {
            order = null;

            order = await Order.findOneAndUpdate(
                {
                    _id: orderId,
                    deliveryPartner: req.user.id,
                    deliveryAssignmentStatus: "assigned",
                    paymentStatus: "paid",
                    orderType: "delivery",
                    orderStatus: {
                        $in: [
                            "confirmed",
                            "preparing",
                            "ready"
                        ]
                    }
                },
                {
                    $set: {
                        deliveryPartner: null,
                        deliveryAssignmentStatus: "pending"
                    },
                    $unset: {
                        assignedAt: 1,
                        acceptedAt: 1
                    }
                },
                {
                    new: true,
                    session
                }
            );

            if (!order) return;

            const releasedPartner =
                await User.updateOne(
                    {
                        _id: req.user.id,
                        role: "delivery_partner",
                        deliveryPartnerStatus: "approved",
                        isBlocked: { $ne: true }
                    },
                    {
                        $set: {
                            isAvailable: true
                        }
                    },
                    { session }
                );

            if (releasedPartner.matchedCount !== 1) {
                throw new Error(
                    "Unable to release delivery partner."
                );
            }
        });

        if (!order) {
            return res.status(409).json({
                message:
                    "Assigned delivery not found or already processed."
            });
        }

        // Assignment is a separate transaction.
        // Exclude the partner who just rejected it.
        let reassignment;

        try {
            reassignment = await assignDeliveryPartner(
                order._id,
                req.user.id
            );
        } catch (error) {
            console.error(
                "Reassignment error:",
                error
            );

            reassignment = {
                assigned: false,
                message:
                    "Order remains pending reassignment."
            };
        }

        return res.status(200).json({
            message: "Delivery rejected.",
            reassignment
        });

    } catch (error) {
        console.error("Reject delivery error:", error);

        return res.status(500).json({
            message: "Failed to reject delivery."
        });

    } finally {
        if (session) await session.endSession();
    }
}

// ==========================================
// UPDATE DELIVERY STATUS
// ==========================================

async function updateDeliveryStatus(req, res) {
    let session;

    try {
        if (!(await isApprovedPartner(req))) {
            return res.status(403).json({
                message:
                    "Only approved delivery partners can update delivery status."
            });
        }

        const { orderId } = req.params;
        const { status } = req.body || {};

        if (!isValidId(orderId)) {
            return res.status(400).json({
                message: "Invalid order ID."
            });
        }

        if (
            typeof status !== "string" ||
            !Object.prototype.hasOwnProperty.call(
                ALLOWED_TRANSITIONS,
                status
            )
        ) {
            return res.status(400).json({
                message: "Invalid delivery status."
            });
        }

        session = await mongoose.startSession();

        let updatedOrder = null;

        await session.withTransaction(async () => {
            updatedOrder = null;

            const updateFields = {
                orderStatus: status
            };

            if (status === "delivered") {
                updateFields.deliveryAssignmentStatus =
                    "completed";

                updateFields.deliveredAt = new Date();
            }

            updatedOrder =
                await Order.findOneAndUpdate(
                    {
                        _id: orderId,
                        deliveryPartner: req.user.id,
                        deliveryAssignmentStatus:
                            "accepted",
                        orderType: "delivery",
                        paymentStatus: "paid",
                        orderStatus: {
                            $in:
                                ALLOWED_TRANSITIONS[
                                    status
                                ]
                        }
                    },
                    {
                        $set: updateFields
                    },
                    {
                        new: true,
                        session
                    }
                );

            if (!updatedOrder) return;

            // Release partner atomically when delivery ends.
            if (status === "delivered") {
                const releasedPartner =
                    await User.updateOne(
                        {
                            _id: req.user.id,
                            role: "delivery_partner",
                            deliveryPartnerStatus:
                                "approved",
                            isBlocked: { $ne: true }
                        },
                        {
                            $set: {
                                isAvailable: true
                            }
                        },
                        { session }
                    );

                if (
                    releasedPartner.matchedCount !== 1
                ) {
                    throw new Error(
                        "Unable to release delivery partner."
                    );
                }
            }
        });

        if (!updatedOrder) {
            return res.status(409).json({
                message:
                    "Invalid transition or delivery already processed. Refresh and try again."
            });
        }

        return res.status(200).json({
            message:
                "Delivery status updated successfully.",
            order: updatedOrder
        });

    } catch (error) {
        console.error(
            "Update delivery status error:",
            error
        );

        return res.status(500).json({
            message: "Failed to update delivery status."
        });

    } finally {
        if (session) await session.endSession();
    }
}

// ==========================================
// EXPORTS
// ==========================================

module.exports = {
    assignDeliveryPartner,
    updateLocation,
    updateAvailability,
    getMyDeliveries,
    acceptDelivery,
    rejectDelivery,
    updateDeliveryStatus
};