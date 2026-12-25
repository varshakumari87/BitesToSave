const mongoose = require("mongoose");

const Order = require("../models/Order");
const User = require("../models/User");
const Food = require("../models/Food");

// ==========================================
// ADMIN ORDER CONSTANTS
// ==========================================

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;

const ALLOWED_ORDER_STATUSES = [
    "confirmed",
    "preparing",
    "ready",
    "picked_up",
    "out_for_delivery",
    "delivered",
    "collected",
    "cancelled",
    "expired"
];

const ALLOWED_PAYMENT_STATUSES = [
    "pending",
    "paid",
    "failed",
    "refunded"
];

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const getPositiveInteger = (value, fallback) => {
    const number = Number(value);

    if (
        !Number.isSafeInteger(number) ||
        number < 1
    ) {
        return fallback;
    }

    return number;
};

const escapeRegex = (value) => {
    return value.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
    );
};

const isValidObjectId = (value) => {
    return (
        typeof value === "string" &&
        /^[a-fA-F0-9]{24}$/.test(value) &&
        mongoose.Types.ObjectId.isValid(value)
    );
};

// ==========================================
// GET ALL ORDERS
// ADMIN MANAGE ORDERS
// ==========================================

const getAllOrders = async (req, res) => {
    try {
        // ======================================
        // PAGINATION
        // ======================================

        const page = getPositiveInteger(
            req.query.page,
            DEFAULT_PAGE
        );

        const limit = Math.min(
            getPositiveInteger(
                req.query.limit,
                DEFAULT_LIMIT
            ),
            MAX_LIMIT
        );

        const skip = (page - 1) * limit;

        if (!Number.isSafeInteger(skip)) {
            return res.status(400).json({
                success: false,
                message: "Invalid page number."
            });
        }

        // ======================================
        // QUERY PARAMETERS
        // ======================================

        const {
            orderStatus,
            paymentStatus
        } = req.query;

        const search =
            typeof req.query.search === "string"
                ? req.query.search.trim()
                : "";

        if (search.length > MAX_SEARCH_LENGTH) {
            return res.status(400).json({
                success: false,
                message:
                    `Search cannot exceed ${MAX_SEARCH_LENGTH} characters.`
            });
        }

        const filter = {};

        // ======================================
        // FILTER BY ORDER STATUS
        // ======================================

        if (
            orderStatus !== undefined &&
            orderStatus !== "all"
        ) {
            if (
                typeof orderStatus !== "string" ||
                !ALLOWED_ORDER_STATUSES.includes(
                    orderStatus
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid order status."
                });
            }

            filter.orderStatus = orderStatus;
        }

        // ======================================
        // FILTER BY PAYMENT STATUS
        // ======================================

        if (
            paymentStatus !== undefined &&
            paymentStatus !== "all"
        ) {
            if (
                typeof paymentStatus !== "string" ||
                !ALLOWED_PAYMENT_STATUSES.includes(
                    paymentStatus
                )
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid payment status."
                });
            }

            filter.paymentStatus = paymentStatus;
        }

        // ======================================
        // SEARCH ORDERS
        // ======================================
        //
        // Supported search fields:
        // - Order ID
        // - Customer name and email
        // - Restaurant name and email
        // - Food name
        // - Delivery partner name and email
        // - Razorpay order ID
        // - Razorpay payment ID
        //
        // Search text is escaped so that special
        // regex characters are treated literally.
        // ======================================

        if (search) {
            const escapedSearch =
                escapeRegex(search);

            const regex = new RegExp(
                escapedSearch,
                "i"
            );

            const [
                matchingUsers,
                matchingFoods
            ] = await Promise.all([
                User.find({
                    $or: [
                        { name: regex },
                        { email: regex }
                    ]
                })
                    .select("_id")
                    .lean(),

                Food.find({
                    foodName: regex
                })
                    .select("_id")
                    .lean()
            ]);

            const userIds = matchingUsers.map(
                (user) => user._id
            );

            const foodIds = matchingFoods.map(
                (food) => food._id
            );

            const searchConditions = [
                // Customer
                {
                    customer: {
                        $in: userIds
                    }
                },

                // Restaurant
                {
                    restaurant: {
                        $in: userIds
                    }
                },

                // Delivery partner
                {
                    deliveryPartner: {
                        $in: userIds
                    }
                },

                // Food
                {
                    food: {
                        $in: foodIds
                    }
                },

                // Razorpay identifiers
                {
                    razorpayOrderId: regex
                },
                {
                    razorpayPaymentId: regex
                }
            ];

            // Match complete MongoDB order ID.
            if (isValidObjectId(search)) {
                searchConditions.push({
                    _id: new mongoose.Types.ObjectId(
                        search
                    )
                });
            }

            filter.$or = searchConditions;
        }

        // ======================================
        // FETCH ORDERS AND TOTAL COUNT
        // ======================================

        const [orders, totalOrders] =
            await Promise.all([
                Order.find(filter)

                    // CUSTOMER DETAILS
                    .populate(
                        "customer",
                        "name email"
                    )

                    // RESTAURANT DETAILS
                    .populate(
                        "restaurant",
                        "name email"
                    )

                    // DELIVERY PARTNER DETAILS
                    .populate(
                        "deliveryPartner",
                        "name email"
                    )

                    // FOOD DETAILS
                    // Food schema uses foodName.
                    .populate(
                        "food",
                        "foodName listingType"
                    )

                    // Protect sensitive payment data.
                    .select("-razorpaySignature")

                    // Stable newest-first sorting.
                    .sort({
                        createdAt: -1,
                        _id: -1
                    })

                    .skip(skip)
                    .limit(limit)
                    .lean(),

                Order.countDocuments(filter)
            ]);

        // ======================================
        // SUCCESS RESPONSE
        // ======================================

        return res.status(200).json({
            success: true,

            count: orders.length,

            orders,

            pagination: {
                currentPage: page,

                totalPages: Math.ceil(
                    totalOrders / limit
                ),

                totalOrders,

                limit
            }
        });

    } catch (error) {
        console.error(
            "Get all admin orders error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to fetch orders."
        });
    }
};

// ==========================================
// EXPORT ADMIN ORDER CONTROLLERS
// ==========================================

module.exports = {
    getAllOrders
};