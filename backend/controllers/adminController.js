const mongoose = require("mongoose");

const User = require("../models/User");
const Food = require("../models/Food");
const Order = require("../models/Order");
const FoodRequest = require("../models/FoodRequest");

// ==========================================
// ADMIN CONSTANTS
// ==========================================

const ALLOWED_ROLES = [
    "restaurant",
    "ngo",
    "customer",
    "delivery_partner",
    "admin"
];

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const MAX_SEARCH_LENGTH = 100;

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const getPositiveInteger = (value, fallback) => {
    const number = Number(value);

    if (!Number.isSafeInteger(number) || number < 1) {
        return fallback;
    }

    return number;
};

const escapeRegex = (value) => {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const isValidObjectId = (id) => {
    return mongoose.Types.ObjectId.isValid(id);
};

// ==========================================
// GET ADMIN DASHBOARD STATISTICS
// ==========================================

const getAdminStats = async (req, res) => {
    try {
        const [
            totalUsers,
            restaurants,
            ngos,
            customers,
            deliveryPartners,
            pendingDeliveryPartners,
            totalFoodListings,
            donationListings,
            saleListings,
            totalOrders,
            paidOrders,
            totalRequests,
            pendingRequests,
            approvedRequests,
            rejectedRequests,
            completedRequests
        ] = await Promise.all([
            User.countDocuments(),

            User.countDocuments({
                role: "restaurant"
            }),

            User.countDocuments({
                role: "ngo"
            }),

            User.countDocuments({
                role: "customer"
            }),

            User.countDocuments({
                role: "delivery_partner"
            }),

            User.countDocuments({
                role: "delivery_partner",
                deliveryPartnerStatus: "pending"
            }),

            Food.countDocuments(),

            Food.countDocuments({
                listingType: "donation"
            }),

            Food.countDocuments({
                listingType: "sale"
            }),

            Order.countDocuments(),

            Order.countDocuments({
                paymentStatus: "paid"
            }),

            FoodRequest.countDocuments(),

            FoodRequest.countDocuments({
                status: "pending"
            }),

            FoodRequest.countDocuments({
                status: "approved"
            }),

            FoodRequest.countDocuments({
                status: "rejected"
            }),

            FoodRequest.countDocuments({
                status: "completed"
            })
        ]);

        return res.status(200).json({
            success: true,
            stats: {
                totalUsers,
                restaurants,
                ngos,
                customers,
                deliveryPartners,
                pendingDeliveryPartners,
                totalFoodListings,
                donationListings,
                saleListings,
                totalOrders,
                paidOrders,
                totalRequests,
                pendingRequests,
                approvedRequests,
                rejectedRequests,
                completedRequests
            }
        });

    } catch (error) {
        console.error("Admin stats error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch admin statistics."
        });
    }
};


// ==========================================
// GET ALL USERS
// ADMIN USER MANAGEMENT
// ==========================================

const getAllUsers = async (req, res) => {
    try {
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

        const search =
            typeof req.query.search === "string"
                ? req.query.search.trim()
                : "";

        if (search.length > MAX_SEARCH_LENGTH) {
            return res.status(400).json({
                success: false,
                message: `Search cannot exceed ${MAX_SEARCH_LENGTH} characters.`
            });
        }

        const role =
            req.query.role === undefined
                ? "all"
                : req.query.role;

        const filter = {};

        // ROLE FILTER

        if (role !== "all") {
            if (
                typeof role !== "string" ||
                !ALLOWED_ROLES.includes(role)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid user role."
                });
            }

            filter.role = role;
        }

        // SAFE SEARCH FILTER

        if (search) {
            const escapedSearch = escapeRegex(search);

            const regex = new RegExp(
                escapedSearch,
                "i"
            );

            filter.$or = [
                { name: regex },
                { email: regex }
            ];
        }

        const [users, totalUsers] = await Promise.all([
            User.find(filter)
                .select(
                    "name email role isBlocked deliveryPartnerStatus isAvailable createdAt"
                )
                .sort({
                    createdAt: -1,
                    _id: -1
                })
                .skip(skip)
                .limit(limit)
                .lean(),

            User.countDocuments(filter)
        ]);

        return res.status(200).json({
            success: true,

            users,

            pagination: {
                currentPage: page,
                totalPages: Math.ceil(totalUsers / limit),
                totalUsers,
                limit
            }
        });

    } catch (error) {
        console.error("Get all users error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch users."
        });
    }
};


// ==========================================
// BLOCK USER
// ==========================================

const blockUser = async (req, res) => {
    try {
        const { id } = req.params;

        // VALIDATE USER ID

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID."
            });
        }

        // ADMIN CANNOT BLOCK THEMSELVES

        if (
            req.user?.id &&
            String(id) === String(req.user.id)
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot block your own admin account."
            });
        }

        // BLOCK NON-ADMIN USER ATOMICALLY

        const user = await User.findOneAndUpdate(
            {
                _id: id,
                role: { $ne: "admin" },
                isBlocked: { $ne: true }
            },
            {
                $set: {
                    isBlocked: true,
                    isAvailable: false
                }
            },
            {
                new: true,
                runValidators: true
            }
        ).select(
            "name email role isBlocked isAvailable"
        );

        // HANDLE UNSUCCESSFUL UPDATE

        if (!user) {
            const existingUser = await User.findById(id)
                .select("role isBlocked")
                .lean();

            if (!existingUser) {
                return res.status(404).json({
                    success: false,
                    message: "User not found."
                });
            }

            if (existingUser.role === "admin") {
                return res.status(403).json({
                    success: false,
                    message: "Admin accounts cannot be blocked."
                });
            }

            return res.status(409).json({
                success: false,
                message: "This user is already blocked."
            });
        }

        return res.status(200).json({
            success: true,
            message: "User blocked successfully.",
            user
        });

    } catch (error) {
        console.error("Block user error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to block user."
        });
    }
};


// ==========================================
// UNBLOCK USER
// ==========================================

const unblockUser = async (req, res) => {
    try {
        const { id } = req.params;

        // VALIDATE USER ID

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID."
            });
        }

        // UNBLOCK NON-ADMIN USER ATOMICALLY

        const user = await User.findOneAndUpdate(
            {
                _id: id,
                role: { $ne: "admin" },
                isBlocked: true
            },
            {
                $set: {
                    isBlocked: false
                }
            },
            {
                new: true,
                runValidators: true
            }
        ).select(
            "name email role isBlocked isAvailable"
        );

        // HANDLE UNSUCCESSFUL UPDATE

        if (!user) {
            const existingUser = await User.findById(id)
                .select("role isBlocked")
                .lean();

            if (!existingUser) {
                return res.status(404).json({
                    success: false,
                    message: "User not found."
                });
            }

            if (existingUser.role === "admin") {
                return res.status(403).json({
                    success: false,
                    message: "Admin accounts cannot be modified."
                });
            }

            return res.status(409).json({
                success: false,
                message: "This user is not currently blocked."
            });
        }

        return res.status(200).json({
            success: true,
            message: "User unblocked successfully.",
            user
        });

    } catch (error) {
        console.error("Unblock user error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to unblock user."
        });
    }
};


// ==========================================
// GET PENDING DELIVERY PARTNERS
// ==========================================

const getPendingDeliveryPartners = async (req, res) => {
    try {
        const deliveryPartners = await User.find({
            role: "delivery_partner",

            deliveryPartnerStatus: "pending",

            // Blocked partners cannot be approved.
            isBlocked: { $ne: true }
        })
            .select(
                "name email deliveryPartnerStatus isAvailable createdAt isBlocked"
            )
            .sort({
                createdAt: -1,
                _id: -1
            })
            .lean();

        return res.status(200).json({
            success: true,
            deliveryPartners
        });

    } catch (error) {
        console.error(
            "Pending delivery partners error:",
            error
        );

        return res.status(500).json({
            success: false,
            message:
                "Unable to fetch delivery partner applications."
        });
    }
};


// ==========================================
// APPROVE DELIVERY PARTNER
// ==========================================

const approveDeliveryPartner = async (req, res) => {
    try {
        const { id } = req.params;

        // VALIDATE DELIVERY PARTNER ID

        if (!isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid delivery partner ID."
            });
        }

        // APPROVE PENDING AND UNBLOCKED PARTNER
        // ATOMICALLY TO PREVENT DUPLICATE APPROVAL

        const deliveryPartner =
            await User.findOneAndUpdate(
                {
                    _id: id,
                    role: "delivery_partner",
                    deliveryPartnerStatus: "pending",
                    isBlocked: { $ne: true }
                },
                {
                    $set: {
                        deliveryPartnerStatus: "approved",

                        // Partner must manually go online.
                        isAvailable: false
                    }
                },
                {
                    new: true,
                    runValidators: true
                }
            ).select(
                "name email role deliveryPartnerStatus isAvailable isBlocked"
            );

        // HANDLE UNSUCCESSFUL APPROVAL

        if (!deliveryPartner) {
            const existingUser = await User.findById(id)
                .select(
                    "role deliveryPartnerStatus isBlocked"
                )
                .lean();

            if (!existingUser) {
                return res.status(404).json({
                    success: false,
                    message: "Delivery partner not found."
                });
            }

            if (
                existingUser.role !== "delivery_partner"
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "This user is not a delivery partner."
                });
            }

            if (existingUser.isBlocked) {
                return res.status(403).json({
                    success: false,
                    message:
                        "This delivery partner is blocked."
                });
            }

            return res.status(409).json({
                success: false,
                message:
                    "This application is not pending."
            });
        }

        return res.status(200).json({
            success: true,

            message:
                "Delivery partner approved successfully.",

            deliveryPartner
        });

    } catch (error) {
        console.error(
            "Approve delivery partner error:",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Unable to approve delivery partner."
        });
    }
};


// ==========================================
// EXPORT ADMIN CONTROLLERS
// ==========================================

module.exports = {
    getAdminStats,
    getAllUsers,
    getPendingDeliveryPartners,
    approveDeliveryPartner,
    blockUser,
    unblockUser
};