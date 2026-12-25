const mongoose = require("mongoose");

const FoodRequest = require("../models/FoodRequest");
const Food = require("../models/Food");

// ==========================================
// CONSTANTS
// ==========================================

const REQUEST_STATUSES = [
    "approved",
    "rejected",
    "completed"
];

const MANAGEMENT_ROLES = [
    "restaurant",
    "admin"
];

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function createError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
}

function donationFilter() {
    return {
        $or: [
            { listingType: "donation" },
            { listingType: { $exists: false } }
        ]
    };
}

function pickupDeadlineFilter(now) {
    return {
        $or: [
            { pickupDeadline: { $exists: false } },
            { pickupDeadline: null },
            { pickupDeadline: { $gt: now } }
        ]
    };
}

function isDonation(food) {
    return (
        !food.listingType ||
        food.listingType === "donation"
    );
}

function isFoodAvailable(food) {
    const now = new Date();

    if (food.status !== "available") {
        return false;
    }

    if (
        !food.expiryTime ||
        new Date(food.expiryTime) <= now
    ) {
        return false;
    }

    if (
        food.pickupDeadline &&
        new Date(food.pickupDeadline) <= now
    ) {
        return false;
    }

    return true;
}

function populateRequest(query) {
    return query
        .populate({
            path: "food",
            populate: {
                path: "restaurant",
                select: "name"
            }
        })
        .populate(
            "ngo",
            "name email role"
        );
}

// ==========================================
// CREATE FOOD REQUEST
// NGO ONLY
// ==========================================

async function createRequest(req, res) {
    let session;

    try {
        // Only NGOs can request donations.

        if (req.user.role !== "ngo") {
            return res.status(403).json({
                message:
                    "Only NGO accounts can request free food donations."
            });
        }

        const { foodId } = req.body || {};

        // Validate food ID.

        if (!mongoose.isValidObjectId(foodId)) {
            return res.status(400).json({
                message: "A valid food ID is required."
            });
        }

        session = await mongoose.startSession();

        let createdRequest;

        await session.withTransaction(async () => {
            const food = await Food.findById(foodId)
                .session(session);

            if (!food) {
                throw createError(
                    404,
                    "Food donation not found."
                );
            }

            // Sale listings cannot be requested.

            if (!isDonation(food)) {
                throw createError(
                    400,
                    "NGOs can only request free food donations."
                );
            }

            // Check expiry and pickup deadline.

            if (!isFoodAvailable(food)) {
                throw createError(
                    409,
                    "This food donation is no longer available."
                );
            }

            // Prevent requesting own donation.

            if (
                String(food.restaurant) ===
                String(req.user.id)
            ) {
                throw createError(
                    400,
                    "You cannot request your own donation."
                );
            }

            const now = new Date();

            /*
             * Perform a conditional write on the food
             * document before creating the request.
             *
             * This coordinates concurrent request creation
             * with approval, food updates and deletion.
             *
             * The food remains available.
             */

            const availableFood =
                await Food.findOneAndUpdate(
                    {
                        _id: food._id,

                        status: "available",

                        expiryTime: {
                            $gt: now
                        },

                        $and: [
                            donationFilter(),
                            pickupDeadlineFilter(now)
                        ]
                    },
                    {
                        $currentDate: {
                            updatedAt: true
                        }
                    },
                    {
                        new: true,
                        session,
                        timestamps: false
                    }
                );

            if (!availableFood) {
                throw createError(
                    409,
                    "This food donation is no longer available."
                );
            }

            // Create request inside the transaction.

            const requests = await FoodRequest.create(
                [
                    {
                        food: food._id,
                        ngo: req.user.id,
                        status: "pending"
                    }
                ],
                { session }
            );

            createdRequest = requests[0];
        });

        return res.status(201).json({
            message: "Food request created successfully.",
            request: createdRequest
        });

    } catch (error) {
        // Unique food + NGO index prevents duplicates.

        if (error.code === 11000) {
            return res.status(409).json({
                message:
                    "You have already requested this donation."
            });
        }

        if (error.statusCode) {
            return res.status(error.statusCode).json({
                message: error.message
            });
        }

        console.error(
            "Create food request error:",
            error
        );

        return res.status(500).json({
            message: "Unable to create food request."
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
}

// ==========================================
// GET FOOD REQUESTS
// NGO / RESTAURANT / ADMIN
// ==========================================

async function getRequests(req, res) {
    try {
        let filter = {};

        // ==================================
        // NGO — OWN REQUESTS
        // ==================================

        if (req.user.role === "ngo") {
            filter.ngo = req.user.id;
        }

        // ==================================
        // RESTAURANT — OWN DONATIONS
        // ==================================

        else if (req.user.role === "restaurant") {
            const ownDonationIds =
                await Food.find({
                    restaurant: req.user.id,
                    ...donationFilter()
                }).distinct("_id");

            filter.food = {
                $in: ownDonationIds
            };
        }

        // ==================================
        // ADMIN — ALL DONATIONS
        // ==================================

        else if (req.user.role === "admin") {
            const donationIds =
                await Food.find({
                    ...donationFilter()
                }).distinct("_id");

            filter.food = {
                $in: donationIds
            };
        }

        // ==================================
        // UNAUTHORIZED ROLE
        // ==================================

        else {
            return res.status(403).json({
                message:
                    "You do not have permission to view requests."
            });
        }

        // ==================================
        // FETCH REQUESTS
        // ==================================

        const requests = await populateRequest(
            FoodRequest.find(filter)
        )
            .sort({
                createdAt: -1,
                _id: -1
            })
            .limit(200)
            .lean();

        return res.status(200).json({
            count: requests.length,
            requests
        });

    } catch (error) {
        console.error(
            "Get food requests error:",
            error
        );

        return res.status(500).json({
            message: "Unable to fetch food requests."
        });
    }
}

// ==========================================
// UPDATE FOOD REQUEST
// RESTAURANT / ADMIN
// ==========================================

async function updateRequest(req, res) {
    let session;

    try {
        // ==================================
        // VALIDATE REQUEST ID
        // ==================================

        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid request ID."
            });
        }

        // ==================================
        // ROLE AUTHORIZATION
        // ==================================

        if (
            !MANAGEMENT_ROLES.includes(req.user.role)
        ) {
            return res.status(403).json({
                message:
                    "Only restaurants and admins can manage incoming requests."
            });
        }

        const { status } = req.body || {};

        // ==================================
        // VALIDATE REQUEST STATUS
        // ==================================

        if (!REQUEST_STATUSES.includes(status)) {
            return res.status(400).json({
                message:
                    "Status must be approved, rejected or completed."
            });
        }

        session = await mongoose.startSession();

        let updatedRequest = null;

        let resultMessage =
            "Food request updated successfully.";

        // ==================================
        // START TRANSACTION
        // ==================================

        await session.withTransaction(async () => {
            const request =
                await FoodRequest.findById(
                    req.params.id
                ).session(session);

            if (!request) {
                throw createError(
                    404,
                    "Food request not found."
                );
            }

            const food =
                await Food.findById(
                    request.food
                ).session(session);

            if (!food) {
                throw createError(
                    404,
                    "Food donation not found."
                );
            }

            // Prevent sale listing management.

            if (!isDonation(food)) {
                throw createError(
                    400,
                    "Sale listings cannot be managed through donation requests."
                );
            }

            // Restaurant ownership verification.

            if (
                req.user.role !== "admin" &&
                String(food.restaurant) !==
                    String(req.user.id)
            ) {
                throw createError(
                    403,
                    "You can only manage requests for your own donations."
                );
            }

            // ==================================
            // APPROVE REQUEST
            // ==================================

            if (status === "approved") {
                if (request.status !== "pending") {
                    throw createError(
                        409,
                        "Only pending requests can be approved."
                    );
                }

                const now = new Date();

                // Atomically reserve the donation.

                const reservedFood =
                    await Food.findOneAndUpdate(
                        {
                            _id: food._id,

                            status: "available",

                            expiryTime: {
                                $gt: now
                            },

                            $and: [
                                donationFilter(),
                                pickupDeadlineFilter(now)
                            ]
                        },
                        {
                            $set: {
                                status: "requested"
                            }
                        },
                        {
                            new: true,
                            session
                        }
                    );

                if (!reservedFood) {
                    throw createError(
                        409,
                        "This donation is no longer available."
                    );
                }

                // Approve selected NGO request.

                const approval =
                    await FoodRequest.updateOne(
                        {
                            _id: request._id,
                            status: "pending"
                        },
                        {
                            $set: {
                                status: "approved"
                            }
                        },
                        { session }
                    );

                if (approval.modifiedCount !== 1) {
                    throw createError(
                        409,
                        "This request has already been processed."
                    );
                }

                // Reject all competing requests.

                await FoodRequest.updateMany(
                    {
                        food: food._id,

                        _id: {
                            $ne: request._id
                        },

                        status: "pending"
                    },
                    {
                        $set: {
                            status: "rejected"
                        }
                    },
                    { session }
                );

                resultMessage =
                    "Request approved. Other pending requests have been rejected.";
            }

            // ==================================
            // REJECT REQUEST
            // ==================================

            else if (status === "rejected") {
                if (request.status !== "pending") {
                    throw createError(
                        409,
                        "Only pending requests can be rejected."
                    );
                }

                const rejection =
                    await FoodRequest.updateOne(
                        {
                            _id: request._id,
                            status: "pending"
                        },
                        {
                            $set: {
                                status: "rejected"
                            }
                        },
                        { session }
                    );

                if (rejection.modifiedCount !== 1) {
                    throw createError(
                        409,
                        "This request has already been processed."
                    );
                }

                /*
                 * Food remains available.
                 *
                 * Other NGOs may still request it
                 * if the donation is eligible.
                 */

                resultMessage =
                    "Food request rejected successfully.";
            }

            // ==================================
            // COMPLETE REQUEST
            // ==================================

            else if (status === "completed") {
                if (request.status !== "approved") {
                    throw createError(
                        409,
                        "Only approved requests can be marked completed."
                    );
                }

                // Mark donation as claimed.

                const claimedFood =
                    await Food.findOneAndUpdate(
                        {
                            _id: food._id,

                            status: "requested",

                            ...donationFilter()
                        },
                        {
                            $set: {
                                status: "claimed"
                            }
                        },
                        {
                            new: true,
                            session
                        }
                    );

                if (!claimedFood) {
                    throw createError(
                        409,
                        "Unable to complete this donation because its status has changed."
                    );
                }

                // Mark NGO request as completed.

                const completion =
                    await FoodRequest.updateOne(
                        {
                            _id: request._id,
                            status: "approved"
                        },
                        {
                            $set: {
                                status: "completed"
                            }
                        },
                        { session }
                    );

                if (completion.modifiedCount !== 1) {
                    throw createError(
                        409,
                        "This request has already been processed."
                    );
                }

                resultMessage =
                    "Food donation completed successfully.";
            }

            // ==================================
            // FETCH UPDATED REQUEST
            // ==================================

            updatedRequest = await populateRequest(
                FoodRequest.findById(request._id)
            ).session(session);
        });

        // Transaction committed successfully.

        return res.status(200).json({
            message: resultMessage,
            request: updatedRequest
        });

    } catch (error) {
        if (error.statusCode) {
            return res.status(error.statusCode).json({
                message: error.message
            });
        }

        console.error(
            "Update food request error:",
            error
        );

        return res.status(500).json({
            message: "Unable to update food request."
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
}

// ==========================================
// EXPORT CONTROLLER FUNCTIONS
// ==========================================

module.exports = {
    createRequest,
    getRequests,
    updateRequest
};