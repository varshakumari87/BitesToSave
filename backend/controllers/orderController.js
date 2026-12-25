const mongoose = require("mongoose");
const Food = require("../models/Food");
const Order = require("../models/Order");
const Address = require("../models/Address");

// ==========================================
// MARKETPLACE SETTINGS
// ==========================================

const DELIVERY_FEE = 30;
const RESTAURANT_COMMISSION_RATE = 0.10;
const RESERVATION_MINUTES = 15;
const ORDER_HISTORY_LIMIT = 100;
const EXPIRY_BATCH_SIZE = 100;

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function isValidId(id) {
    return (
        typeof id === "string" &&
        /^[a-fA-F0-9]{24}$/.test(id)
    );
}

function roundMoney(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}

function isValidAddressLocation(location) {
    if (
        !location ||
        location.type !== "Point" ||
        !Array.isArray(location.coordinates) ||
        location.coordinates.length !== 2
    ) {
        return false;
    }

    const [longitude, latitude] = location.coordinates;

    return (
        Number.isFinite(longitude) &&
        Number.isFinite(latitude) &&
        longitude >= -180 &&
        longitude <= 180 &&
        latitude >= -90 &&
        latitude <= 90
    );
}

function getEffectiveDeadline(food) {
    const expiryTime = new Date(food.expiryTime).getTime();

    if (!Number.isFinite(expiryTime)) {
        return null;
    }

    if (!food.pickupDeadline) {
        return expiryTime;
    }

    const pickupDeadline =
        new Date(food.pickupDeadline).getTime();

    if (!Number.isFinite(pickupDeadline)) {
        return null;
    }

    return Math.min(expiryTime, pickupDeadline);
}

function getActiveDeadlineFilter(now) {
    return {
        expiryTime: { $gt: now },
        $or: [
            { pickupDeadline: { $gt: now } },
            { pickupDeadline: null },
            { pickupDeadline: { $exists: false } }
        ]
    };
}

function buildAddressSnapshot(address) {
    return {
        fullName: address.fullName,
        phone: address.phone,
        houseNumber: address.houseNumber,
        street: address.street,
        landmark: address.landmark,
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        location: {
            type: "Point",
            coordinates: [...address.location.coordinates]
        }
    };
}

// ==========================================
// RESTORE RESERVED STOCK SAFELY
// ==========================================

async function restoreOrderStock(
    orderId,
    finalOrderStatus,
    finalPaymentStatus
) {
    const session = await mongoose.startSession();

    let restored = false;

    try {
        await session.withTransaction(async () => {
            // Reset for possible transaction retries.
            restored = false;

            const order = await Order.findOneAndUpdate(
                {
                    _id: orderId,
                    stockRestored: false,
                    orderStatus: "confirmed",
                    paymentStatus: "pending"
                },
                {
                    $set: {
                        stockRestored: true,
                        orderStatus: finalOrderStatus,
                        paymentStatus: finalPaymentStatus
                    }
                },
                {
                    new: true,
                    session
                }
            );

            if (!order) {
                return;
            }

            const food = await Food.findOne({
                _id: order.food,
                listingType: "sale"
            }).session(session);

            if (!food) {
                throw new Error(
                    "Food listing not found during stock restoration."
                );
            }

            const deadline = getEffectiveDeadline(food);

            const canBecomeAvailable =
                deadline !== null &&
                deadline > Date.now();

            const update = {
                $inc: {
                    availableQuantity: order.quantity
                }
            };

            // Never overwrite an explicitly expired or otherwise
            // independently managed listing.
            if (food.status === "sold_out") {
                update.$set = {
                    status: canBecomeAvailable
                        ? "available"
                        : "expired"
                };
            } else if (
                food.status === "available" &&
                !canBecomeAvailable
            ) {
                update.$set = {
                    status: "expired"
                };
            }

            const result = await Food.updateOne(
                {
                    _id: food._id,
                    listingType: "sale"
                },
                update,
                { session }
            );

            if (result.matchedCount !== 1) {
                throw new Error(
                    "Unable to restore reserved food stock."
                );
            }

            restored = true;
        });

        return restored;

    } finally {
        await session.endSession();
    }
}

// ==========================================
// PROCESS EXPIRED RESERVATIONS
// ==========================================

async function expireReservations() {
    const expiredOrders = await Order.find({
        orderStatus: "confirmed",
        paymentStatus: "pending",
        stockRestored: false,
        reservationExpiresAt: {
            $lte: new Date()
        }
    })
        .select("_id")
        .sort({
            reservationExpiresAt: 1,
            _id: 1
        })
        .limit(EXPIRY_BATCH_SIZE)
        .lean();

    for (const order of expiredOrders) {
        try {
            await restoreOrderStock(
                order._id,
                "expired",
                "failed"
            );
        } catch (error) {
            console.error(
                "Reservation expiry error:",
                order._id,
                error.message
            );
        }
    }
}

// ==========================================
// CREATE CUSTOMER ORDER
// ==========================================

async function createOrder(req, res) {
    try {
        if (req.user.role !== "customer") {
            return res.status(403).json({
                message:
                    "Only customer accounts can place orders."
            });
        }

        const {
            foodId,
            quantity,
            paymentMethod,
            orderType = "pickup",
            addressId
        } = req.body || {};

        if (!isValidId(foodId)) {
            return res.status(400).json({
                message: "A valid food ID is required."
            });
        }

        const orderQuantity = Number(quantity);

        if (
            !Number.isSafeInteger(orderQuantity) ||
            orderQuantity < 1
        ) {
            return res.status(400).json({
                message:
                    "Quantity must be a positive whole number."
            });
        }

        if (!["delivery", "pickup"].includes(orderType)) {
            return res.status(400).json({
                message:
                    "Choose delivery or restaurant pickup."
            });
        }

        if (
            !["online", "pay_at_pickup"].includes(
                paymentMethod
            )
        ) {
            return res.status(400).json({
                message: "Choose a valid payment method."
            });
        }

        if (
            orderType === "delivery" &&
            paymentMethod !== "online"
        ) {
            return res.status(400).json({
                message:
                    "Home delivery requires online payment."
            });
        }

        let deliveryAddressSnapshot;

        if (orderType === "delivery") {
            if (!isValidId(addressId)) {
                return res.status(400).json({
                    message:
                        "A valid saved delivery address is required."
                });
            }

            const address = await Address.findOne({
                _id: addressId,
                customer: req.user.id
            }).lean();

            if (!address) {
                return res.status(404).json({
                    message: "Delivery address not found."
                });
            }

            if (!isValidAddressLocation(address.location)) {
                return res.status(400).json({
                    message:
                        "This address needs valid location coordinates for delivery."
                });
            }

            deliveryAddressSnapshot =
                buildAddressSnapshot(address);
        }

        // Release previously expired reservations before
        // attempting to reserve new stock.
        await expireReservations();

        const session = await mongoose.startSession();

        let createdOrder = null;

        try {
            await session.withTransaction(async () => {
                createdOrder = null;

                const now = new Date();

                // Atomic stock reservation prevents overselling.
                const reservedFood =
                    await Food.findOneAndUpdate(
                        {
                            _id: foodId,
                            listingType: "sale",
                            status: "available",
                            salePrice: { $gt: 0 },
                            availableQuantity: {
                                $gte: orderQuantity
                            },
                            ...getActiveDeadlineFilter(now),
                            ...(orderType === "delivery"
                                ? {
                                      isDeliveryAvailable: true
                                  }
                                : {
                                      isPickupAvailable: true
                                  })
                        },
                        {
                            $inc: {
                                availableQuantity:
                                    -orderQuantity
                            }
                        },
                        {
                            new: true,
                            session
                        }
                    );

                if (!reservedFood) {
                    return;
                }

                if (reservedFood.availableQuantity === 0) {
                    const soldOutResult =
                        await Food.updateOne(
                            {
                                _id: reservedFood._id,
                                availableQuantity: 0,
                                status: "available"
                            },
                            {
                                $set: {
                                    status: "sold_out"
                                }
                            },
                            { session }
                        );

                    if (soldOutResult.matchedCount !== 1) {
                        throw new Error(
                            "Unable to update sold-out status."
                        );
                    }
                }

                const unitPrice =
                    Number(reservedFood.salePrice);

                const totalAmount = roundMoney(
                    unitPrice * orderQuantity
                );

                if (
                    !Number.isFinite(totalAmount) ||
                    totalAmount <= 0
                ) {
                    throw new Error("Invalid order amount.");
                }

                const deliveryFee =
                    orderType === "delivery"
                        ? DELIVERY_FEE
                        : 0;

                const grandTotal = roundMoney(
                    totalAmount + deliveryFee
                );

                const platformCommission = roundMoney(
                    totalAmount *
                        RESTAURANT_COMMISSION_RATE
                );

                const restaurantEarning = roundMoney(
                    totalAmount - platformCommission
                );

                const effectiveDeadline =
                    getEffectiveDeadline(reservedFood);

                if (
                    effectiveDeadline === null ||
                    effectiveDeadline <= Date.now()
                ) {
                    throw new Error(
                        "Food ordering deadline has passed."
                    );
                }

                const reservationExpiresAt = new Date(
                    Math.min(
                        Date.now() +
                            RESERVATION_MINUTES *
                                60 *
                                1000,
                        effectiveDeadline
                    )
                );

                const order = new Order({
                    food: reservedFood._id,
                    customer: req.user.id,
                    restaurant: reservedFood.restaurant,

                    quantity: orderQuantity,
                    unitPrice,
                    totalAmount,

                    orderType,
                    deliveryAddress:
                        deliveryAddressSnapshot,

                    deliveryFee,
                    grandTotal,

                    platformCommission,
                    restaurantEarning,

                    deliveryPartnerEarning: 0,
                    deliveryPartner: null,

                    deliveryAssignmentStatus:
                        orderType === "delivery"
                            ? "pending"
                            : "not_required",

                    paymentMethod,
                    paymentStatus: "pending",
                    orderStatus: "confirmed",

                    reservationExpiresAt,
                    stockRestored: false
                });

                await order.save({ session });

                createdOrder = order;
            });
        } finally {
            await session.endSession();
        }

        if (!createdOrder) {
            return res.status(409).json({
                message:
                    "This meal is unavailable, the selected ordering option is not supported, or there is not enough stock."
            });
        }

        return res.status(201).json({
            message: "Order placed successfully.",
            order: createdOrder
        });

    } catch (error) {
        console.error("Create order error:", error);

        return res.status(500).json({
            message: "Unable to place your order."
        });
    }
}

// ==========================================
// GET CUSTOMER ORDER HISTORY
// ==========================================

async function getMyOrders(req, res) {
    try {
        if (req.user.role !== "customer") {
            return res.status(403).json({
                message:
                    "Only customers can view their order history."
            });
        }

        await expireReservations();

        const orders = await Order.find({
            customer: req.user.id
        })
            .populate({
                path: "food",
                select:
                    "foodName foodType description imageUrl isVegetarian listingType expiryTime pickupDeadline"
            })
            .populate({
                path: "restaurant",
                select: "name email"
            })
            .populate({
                path: "deliveryPartner",
                select: "name email"
            })
            .sort({
                createdAt: -1,
                _id: -1
            })
            .limit(ORDER_HISTORY_LIMIT)
            .lean();

        return res.status(200).json({
            count: orders.length,
            orders
        });

    } catch (error) {
        console.error(
            "Get customer orders error:",
            error
        );

        return res.status(500).json({
            message:
                "Unable to fetch your order history."
        });
    }
}

// ==========================================
// GET CUSTOMER ORDER TRACKING
// ==========================================

async function getOrderTracking(req, res) {
    try {
        if (req.user.role !== "customer") {
            return res.status(403).json({
                message:
                    "Only customers can track their orders."
            });
        }

        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "Invalid order ID."
            });
        }

        await expireReservations();

        const order = await Order.findOne({
            _id: id,
            customer: req.user.id
        })
            .select(
                "food restaurant quantity unitPrice totalAmount grandTotal deliveryFee orderType deliveryAddress deliveryPartner deliveryAssignmentStatus assignedAt acceptedAt deliveredAt paymentMethod paymentStatus orderStatus reservationExpiresAt createdAt updatedAt"
            )
            .populate({
                path: "food",
                select: "foodName imageUrl foodType"
            })
            .populate({
                path: "restaurant",
                select:
                    "name restaurantAddress restaurantLocation"
            })
            .populate({
                path: "deliveryPartner",
                select:
                    "name currentLocation locationUpdatedAt"
            })
            .lean();

        if (!order) {
            return res.status(404).json({
                message: "Order not found."
            });
        }

        const partner = order.deliveryPartner;
        const restaurant = order.restaurant;

        const tracking = {
            orderId: order._id,
            orderType: order.orderType,

            orderStatus: order.orderStatus,
            paymentStatus: order.paymentStatus,
            deliveryAssignmentStatus:
                order.deliveryAssignmentStatus,

            quantity: order.quantity,
            unitPrice: order.unitPrice,
            totalAmount: order.totalAmount,
            deliveryFee: order.deliveryFee,
            grandTotal: order.grandTotal,

            reservationExpiresAt:
                order.reservationExpiresAt,

            createdAt: order.createdAt,
            updatedAt: order.updatedAt,
            assignedAt: order.assignedAt,
            acceptedAt: order.acceptedAt,
            deliveredAt: order.deliveredAt,

            food: order.food
                ? {
                      name: order.food.foodName,
                      imageUrl: order.food.imageUrl,
                      foodType: order.food.foodType
                  }
                : null,

            restaurant: restaurant
                ? {
                      name: restaurant.name,
                      address:
                          restaurant.restaurantAddress,
                      location:
                          restaurant.restaurantLocation
                  }
                : null,

            // Customer phone number remains private.
            deliveryAddress: order.deliveryAddress
                ? {
                      fullName:
                          order.deliveryAddress.fullName,
                      houseNumber:
                          order.deliveryAddress.houseNumber,
                      street:
                          order.deliveryAddress.street,
                      landmark:
                          order.deliveryAddress.landmark,
                      city:
                          order.deliveryAddress.city,
                      state:
                          order.deliveryAddress.state,
                      postalCode:
                          order.deliveryAddress.postalCode,
                      location:
                          order.deliveryAddress.location
                  }
                : null,

            // Partner email remains private.
            deliveryPartner: partner
                ? {
                      name: partner.name,
                      currentLocation:
                          partner.currentLocation || null,
                      locationUpdatedAt:
                          partner.locationUpdatedAt || null
                  }
                : null
        };

        return res.status(200).json({
            message:
                "Order tracking information fetched successfully.",
            tracking
        });

    } catch (error) {
        console.error(
            "Get order tracking error:",
            error
        );

        return res.status(500).json({
            message:
                "Unable to fetch order tracking information."
        });
    }
}

// ==========================================
// CANCEL CUSTOMER ORDER
// ==========================================

async function cancelOrder(req, res) {
    try {
        if (req.user.role !== "customer") {
            return res.status(403).json({
                message:
                    "Only customers can cancel their orders."
            });
        }

        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "Invalid order ID."
            });
        }

        const order = await Order.findOne({
            _id: id,
            customer: req.user.id
        }).lean();

        if (!order) {
            return res.status(404).json({
                message: "Order not found."
            });
        }

        // Paid cancellation requires a separate refund
        // workflow and is intentionally not enabled here.
        if (
            order.orderStatus !== "confirmed" ||
            order.paymentStatus !== "pending" ||
            order.stockRestored
        ) {
            return res.status(409).json({
                message:
                    "This order can no longer be cancelled."
            });
        }

        const restored = await restoreOrderStock(
            order._id,
            "cancelled",
            "failed"
        );

        if (!restored) {
            return res.status(409).json({
                message:
                    "This order has already been processed."
            });
        }

        const updatedOrder =
            await Order.findById(order._id).lean();

        return res.status(200).json({
            message:
                "Order cancelled and stock restored successfully.",
            order: updatedOrder
        });

    } catch (error) {
        console.error("Cancel order error:", error);

        return res.status(500).json({
            message: "Unable to cancel your order."
        });
    }
}

// ==========================================
// EXPORT FUNCTIONS
// ==========================================

module.exports = {
    createOrder,
    getMyOrders,
    getOrderTracking,
    cancelOrder
};