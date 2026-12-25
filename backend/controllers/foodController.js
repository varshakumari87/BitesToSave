
const mongoose = require("mongoose");
const fs = require("fs");
const path = require("path");

const Food = require("../models/Food");
const FoodRequest = require("../models/FoodRequest");
const Order = require("../models/Order");

// ==========================================
// HELPER FUNCTIONS
// ==========================================

const hasOwn = (object, key) =>
    Object.prototype.hasOwnProperty.call(object || {}, key);

const isValidId = (id) =>
    mongoose.Types.ObjectId.isValid(id);

const toObjectId = (id) =>
    new mongoose.Types.ObjectId(String(id));

const parseBoolean = (value, fallback = false) => {
    if (value === undefined || value === null || value === "") {
        return fallback;
    }

    if (typeof value === "boolean") {
        return value;
    }

    if (value === 1 || value === "1") return true;
    if (value === 0 || value === "0") return false;

    const normalized = String(value).trim().toLowerCase();

    if (normalized === "true" || normalized === "yes") {
        return true;
    }

    if (normalized === "false" || normalized === "no") {
        return false;
    }

    return fallback;
};

const validDate = (value) => {
    if (!value) return null;

    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
};

const parseNumber = (value) => {
    if (
        value === undefined ||
        value === null ||
        String(value).trim() === ""
    ) {
        return null;
    }

    const number = Number(value);

    return Number.isFinite(number) ? number : null;
};

const isWholePositiveNumber = (value) =>
    Number.isSafeInteger(value) && value >= 1;

const isWholeNonNegativeNumber = (value) =>
    Number.isSafeInteger(value) && value >= 0;

const escapeRegex = (value) =>
    String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ==========================================
// IMAGE HELPERS
// ==========================================

const removeUploadedFile = (file) => {
    if (!file?.path) return;

    try {
        fs.unlinkSync(file.path);
    } catch (error) {
        if (error.code !== "ENOENT") {
            console.error(
                "Unable to remove uploaded food image:",
                error.message
            );
        }
    }
};

const getUploadedImageUrl = (file) => {
    if (!file) return "";

    const normalizedPath = String(file.path || "")
        .replace(/\\/g, "/");

    const uploadsIndex = normalizedPath.indexOf("uploads/");

    if (uploadsIndex !== -1) {
        return `/${normalizedPath.slice(uploadsIndex)}`;
    }

    return `/uploads/${file.filename}`;
};

// ==========================================
// FOOD INPUT NORMALIZATION
// ==========================================

const normalizeFoodInput = (body = {}, existingFood = null) => {
    const isUpdate = Boolean(existingFood);
    const input = {};

    const hasName =
        hasOwn(body, "foodName") ||
        hasOwn(body, "name");

    if (!isUpdate || hasName) {
        input.foodName = String(
            body.foodName ?? body.name ?? ""
        ).trim();
    }

    if (!isUpdate || hasOwn(body, "foodType")) {
        input.foodType = String(
            body.foodType || "Other"
        ).trim();
    }

    if (!isUpdate || hasOwn(body, "description")) {
        input.description = String(
            body.description ?? ""
        ).trim();
    }

    if (!isUpdate || hasOwn(body, "quantity")) {
        input.quantity = parseNumber(body.quantity);
    }

    if (!isUpdate || hasOwn(body, "mealcount")) {
        input.mealcount = hasOwn(body, "mealcount")
            ? parseNumber(body.mealcount)
            : 1;
    }

    if (!isUpdate || hasOwn(body, "isVegetarian")) {
        input.isVegetarian = parseBoolean(
            body.isVegetarian,
            false
        );
    }

    if (!isUpdate || hasOwn(body, "expiryTime")) {
        input.expiryTime = validDate(body.expiryTime);
    }

    if (!isUpdate || hasOwn(body, "pickupDeadline")) {
        input.pickupDeadline = validDate(
            body.pickupDeadline
        );
    }

    if (!isUpdate || hasOwn(body, "listingType")) {
        input.listingType = String(
            body.listingType || "donation"
        ).trim().toLowerCase();
    }

    const listingType =
        input.listingType ||
        existingFood?.listingType ||
        "donation";

    if (!isUpdate || hasOwn(body, "originalPrice")) {
        input.originalPrice = parseNumber(
            body.originalPrice
        );
    }

    if (!isUpdate || hasOwn(body, "salePrice")) {
        input.salePrice = parseNumber(
            body.salePrice
        );
    }

    if (!isUpdate || hasOwn(body, "isDeliveryAvailable")) {
        input.isDeliveryAvailable = parseBoolean(
            body.isDeliveryAvailable,
            true
        );
    }

    if (!isUpdate || hasOwn(body, "isPickupAvailable")) {
        input.isPickupAvailable = parseBoolean(
            body.isPickupAvailable,
            true
        );
    }

    if (listingType === "donation") {
        input.originalPrice = undefined;
        input.salePrice = undefined;
        input.availableQuantity = undefined;
    }

    return input;
};

// ==========================================
// FOOD VALIDATION
// ==========================================

const validateFood = (food) => {
    const now = new Date();

    if (
        !food.foodName ||
        food.foodName.length > 100
    ) {
        return "Food name is required and must not exceed 100 characters.";
    }

    if (
        !food.foodType ||
        food.foodType.length > 60
    ) {
        return "Food category must not exceed 60 characters.";
    }

    if (
        !food.description ||
        food.description.length > 1000
    ) {
        return "Description is required and must not exceed 1000 characters.";
    }

    if (!isWholePositiveNumber(food.quantity)) {
        return "Quantity must be a positive whole number.";
    }

    if (!isWholePositiveNumber(food.mealcount)) {
        return "Meal count must be a positive whole number.";
    }

    if (
        !food.expiryTime ||
        Number.isNaN(new Date(food.expiryTime).getTime())
    ) {
        return "A valid expiry time is required.";
    }

    if (new Date(food.expiryTime) <= now) {
        return "Expiry time must be in the future.";
    }

    if (
        food.pickupDeadline &&
        Number.isNaN(
            new Date(food.pickupDeadline).getTime()
        )
    ) {
        return "Invalid pickup deadline.";
    }

    if (
        food.pickupDeadline &&
        new Date(food.pickupDeadline) > new Date(food.expiryTime)
    ) {
        return "Pickup deadline cannot be later than expiry time.";
    }

    if (!["donation", "sale"].includes(food.listingType)) {
        return "Listing type must be donation or sale.";
    }

    if (food.listingType === "sale") {
        if (
            typeof food.originalPrice !== "number" ||
            !Number.isFinite(food.originalPrice) ||
            food.originalPrice <= 0
        ) {
            return "Original price must be greater than zero.";
        }

        if (
            typeof food.salePrice !== "number" ||
            !Number.isFinite(food.salePrice) ||
            food.salePrice <= 0
        ) {
            return "Sale price must be greater than zero.";
        }

        if (food.salePrice >= food.originalPrice) {
            return "Sale price must be lower than original price.";
        }

        if (
            !isWholeNonNegativeNumber(food.availableQuantity) ||
            food.availableQuantity > food.quantity
        ) {
            return "Available quantity must be between zero and total quantity.";
        }

        if (
            !food.isDeliveryAvailable &&
            !food.isPickupAvailable
        ) {
            return "At least one ordering option must be available.";
        }
    }

    return null;
};

// ==========================================
// AUTHORIZATION HELPERS
// ==========================================

const canManageFood = (food, user) => {
    if (!food || !user) return false;

    if (user.role === "admin") {
        return true;
    }

    if (user.role !== "restaurant") {
        return false;
    }

    const restaurantId =
        food.restaurant?._id || food.restaurant;

    return String(restaurantId) === String(user.id);
};

const canCreateFood = (user) =>
    user &&
    ["restaurant", "admin"].includes(user.role);

const isLegacyOrDonation = () => ({
    $or: [
        { listingType: "donation" },
        { listingType: { $exists: false } },
        { listingType: null }
    ]
});

const getPublicAvailabilityConditions = () => {
    const now = new Date();

    return [
        { status: "available" },
        { expiryTime: { $gt: now } },
        {
            $or: [
                { pickupDeadline: { $exists: false } },
                { pickupDeadline: null },
                { pickupDeadline: { $gt: now } }
            ]
        }
    ];
};

// ==========================================
// ADD FOOD
// POST /api/food
// ==========================================

const addFood = async (req, res) => {
    try {
        if (!canCreateFood(req.user)) {
            removeUploadedFile(req.file);

            return res.status(403).json({
                message: "Not authorized to add food."
            });
        }

        const input = normalizeFoodInput(
            req.body || {}
        );

        if (input.listingType === "sale") {
            input.availableQuantity = input.quantity;
        }

        const validationError = validateFood(input);

        if (validationError) {
            removeUploadedFile(req.file);

            return res.status(400).json({
                message: validationError
            });
        }

        const foodData = {
            ...input,
            restaurant: req.user.id,
            status: "available"
        };

        if (req.file) {
            foodData.imageUrl = getUploadedImageUrl(
                req.file
            );
        }

        const food = await Food.create(foodData);

        return res.status(201).json({
            message:
                input.listingType === "sale"
                    ? "Food sale listing created successfully."
                    : "Food donation created successfully.",
            food
        });
    } catch (error) {
        removeUploadedFile(req.file);

        console.error("Add food error:", error);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Unable to add food."
        });
    }
};

// ==========================================
// GET FOOD LISTINGS
// GET /api/food
// GET /api/food?mine=true
// ==========================================

const getFood = async (req, res) => {
    try {
        const now = new Date();

        await Food.updateMany(
            {
                status: "available",
                $or: [
                    { expiryTime: { $lte: now } },
                    {
                        pickupDeadline: {
                            $ne: null,
                            $lte: now
                        }
                    }
                ]
            },
            {
                $set: {
                    status: "expired"
                }
            }
        );

        const mine =
            String(req.query.mine).toLowerCase() === "true";

        let filter = {};

        if (mine) {
            if (!req.user) {
                return res.status(401).json({
                    message: "Authentication required."
                });
            }

            if (req.user.role === "admin") {
                filter = {};
            } else if (req.user.role === "restaurant") {
                filter = {
                    restaurant: req.user.id
                };
            } else {
                return res.status(403).json({
                    message: "Not authorized to manage food listings."
                });
            }

            const allowedStatuses = [
                "available",
                "requested",
                "claimed",
                "expired",
                "sold_out"
            ];

            if (req.query.status) {
                const status = String(
                    req.query.status
                ).toLowerCase();

                if (!allowedStatuses.includes(status)) {
                    return res.status(400).json({
                        message: "Invalid food status."
                    });
                }

                filter.status = status;
            }

            if (req.query.listingType) {
                const listingType = String(
                    req.query.listingType
                ).toLowerCase();

                if (!["donation", "sale"].includes(listingType)) {
                    return res.status(400).json({
                        message: "Invalid listing type."
                    });
                }

                if (listingType === "donation") {
                    filter.$and = [
                        isLegacyOrDonation()
                    ];
                } else {
                    filter.listingType = "sale";
                }
            }

            const foods = await Food.find(filter)
                .populate("restaurant", "name email")
                .sort({
                    createdAt: -1,
                    _id: -1
                })
                .lean();

            return res.status(200).json(foods);
        }

        const listingType = String(
            req.query.listingType || "donation"
        ).toLowerCase();

        if (!["donation", "sale"].includes(listingType)) {
            return res.status(400).json({
                message: "Invalid listing type."
            });
        }

        const conditions =
            getPublicAvailabilityConditions();

        if (listingType === "sale") {
            conditions.push({
                listingType: "sale"
            });

            conditions.push({
                availableQuantity: {
                    $gt: 0
                }
            });
        } else {
            conditions.push(
                isLegacyOrDonation()
            );
        }

        if (req.query.foodType) {
            conditions.push({
                foodType: String(
                    req.query.foodType
                ).trim()
            });
        }

        if (req.query.isVegetarian !== undefined) {
            conditions.push({
                isVegetarian: parseBoolean(
                    req.query.isVegetarian
                )
            });
        }

        if (
            typeof req.query.search === "string" &&
            req.query.search.trim()
        ) {
            const search = escapeRegex(
                req.query.search.trim().slice(0, 100)
            );

            const regex = new RegExp(search, "i");

            conditions.push({
                $or: [
                    { foodName: regex },
                    { foodType: regex },
                    { description: regex }
                ]
            });
        }

        filter.$and = conditions;

        const requestedLimit = Number(
            req.query.limit
        );

        const limit =
            Number.isSafeInteger(requestedLimit) &&
            requestedLimit > 0
                ? Math.min(requestedLimit, 100)
                : 100;

        const foods = await Food.find(filter)
            .populate("restaurant", "name email")
            .sort({
                createdAt: -1,
                _id: -1
            })
            .limit(limit)
            .lean();

        return res.status(200).json(foods);
    } catch (error) {
        console.error("Get food error:", error);

        return res.status(500).json({
            message: "Unable to fetch food listings."
        });
    }
};

// ==========================================
// GET SINGLE FOOD
// GET /api/food/:id
// ==========================================

const getFoodById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "Invalid food ID."
            });
        }

        const food = await Food.findById(id)
            .populate("restaurant", "name email")
            .lean();

        if (!food) {
            return res.status(404).json({
                message: "Food listing not found."
            });
        }

        const now = new Date();

        const isUnavailable =
            food.status !== "available" ||
            new Date(food.expiryTime) <= now ||
            (
                food.pickupDeadline &&
                new Date(food.pickupDeadline) <= now
            ) ||
            (
                food.listingType === "sale" &&
                food.availableQuantity <= 0
            );

        if (isUnavailable) {
            return res.status(404).json({
                message: "This food listing is no longer available."
            });
        }

        return res.status(200).json(food);
    } catch (error) {
        console.error("Get food by ID error:", error);

        return res.status(500).json({
            message: "Unable to fetch food details."
        });
    }
};

// ==========================================
// UPDATE FOOD
// PUT /api/food/:id
// ==========================================

const updateFood = async (req, res) => {
    let session = null;
    let transactionStarted = false;
    let committed = false;

    try {
        if (!isValidId(req.params.id)) {
            removeUploadedFile(req.file);

            return res.status(400).json({
                message: "Invalid food ID."
            });
        }

        if (!canCreateFood(req.user)) {
            removeUploadedFile(req.file);

            return res.status(403).json({
                message: "Not authorized to update food."
            });
        }

        session = await mongoose.startSession();
        session.startTransaction();
        transactionStarted = true;

        const food = await Food.findById(
            req.params.id
        ).session(session);

        if (!food) {
            await session.abortTransaction();
            transactionStarted = false;

            removeUploadedFile(req.file);

            return res.status(404).json({
                message: "Food listing not found."
            });
        }

        if (!canManageFood(food, req.user)) {
            await session.abortTransaction();
            transactionStarted = false;

            removeUploadedFile(req.file);

            return res.status(403).json({
                message: "Not authorized to update this food listing."
            });
        }

        if (!["available", "sold_out"].includes(food.status)) {
            await session.abortTransaction();
            transactionStarted = false;

            removeUploadedFile(req.file);

            return res.status(400).json({
                message: "This food listing can no longer be edited."
            });
        }

        const input = normalizeFoodInput(
            req.body || {},
            food
        );

        const oldListingType =
            food.listingType || "donation";

        const newListingType =
            input.listingType || oldListingType;

        if (oldListingType !== newListingType) {
            const [existingOrders, existingRequests] =
                await Promise.all([
                    Order.exists({
                        food: food._id
                    }).session(session),

                    FoodRequest.exists({
                        food: food._id,
                        status: {
                            $in: ["pending", "approved"]
                        }
                    }).session(session)
                ]);

            if (existingOrders || existingRequests) {
                await session.abortTransaction();
                transactionStarted = false;

                removeUploadedFile(req.file);

                return res.status(400).json({
                    message:
                        "Listing type cannot be changed because this food has related orders or active donation requests."
                });
            }
        }

        const mergedFood = {
            foodName: input.foodName ?? food.foodName,
            foodType: input.foodType ?? food.foodType,
            description: input.description ?? food.description,
            quantity: input.quantity ?? food.quantity,
            mealcount: input.mealcount ?? food.mealcount,
            isVegetarian: input.isVegetarian ?? food.isVegetarian,
            expiryTime: hasOwn(input, "expiryTime")
                ? input.expiryTime
                : food.expiryTime,
            pickupDeadline: hasOwn(input, "pickupDeadline")
                ? input.pickupDeadline
                : food.pickupDeadline,
            listingType: newListingType,
            originalPrice: hasOwn(input, "originalPrice")
                ? input.originalPrice
                : food.originalPrice,
            salePrice: hasOwn(input, "salePrice")
                ? input.salePrice
                : food.salePrice,
            isDeliveryAvailable:
                input.isDeliveryAvailable ?? food.isDeliveryAvailable,
            isPickupAvailable:
                input.isPickupAvailable ?? food.isPickupAvailable
        };

        if (newListingType === "sale") {
            if (oldListingType === "sale") {
                const oldQuantity = food.quantity;
                const oldAvailableQuantity =
                    food.availableQuantity ?? 0;

                const committedQuantity =
                    oldQuantity - oldAvailableQuantity;

                if (!isWholeNonNegativeNumber(committedQuantity)) {
                    await session.abortTransaction();
                    transactionStarted = false;

                    removeUploadedFile(req.file);

                    return res.status(400).json({
                        message: "Existing inventory is inconsistent."
                    });
                }

                if (mergedFood.quantity < committedQuantity) {
                    await session.abortTransaction();
                    transactionStarted = false;

                    removeUploadedFile(req.file);

                    return res.status(400).json({
                        message:
                            `Quantity cannot be less than ${committedQuantity}, which is already committed.`
                    });
                }

                mergedFood.availableQuantity =
                    mergedFood.quantity - committedQuantity;
            } else {
                mergedFood.availableQuantity =
                    mergedFood.quantity;
            }
        } else {
            mergedFood.originalPrice = undefined;
            mergedFood.salePrice = undefined;
            mergedFood.availableQuantity = undefined;
        }

        const validationError =
            validateFood(mergedFood);

        if (validationError) {
            await session.abortTransaction();
            transactionStarted = false;

            removeUploadedFile(req.file);

            return res.status(400).json({
                message: validationError
            });
        }

        food.foodName = mergedFood.foodName;
        food.foodType = mergedFood.foodType;
        food.description = mergedFood.description;
        food.quantity = mergedFood.quantity;
        food.mealcount = mergedFood.mealcount;
        food.isVegetarian = mergedFood.isVegetarian;
        food.expiryTime = mergedFood.expiryTime;
        food.pickupDeadline = mergedFood.pickupDeadline;
        food.listingType = mergedFood.listingType;

        food.originalPrice = mergedFood.originalPrice;
        food.salePrice = mergedFood.salePrice;
        food.availableQuantity = mergedFood.availableQuantity;

        food.isDeliveryAvailable =
            mergedFood.isDeliveryAvailable;
        food.isPickupAvailable =
            mergedFood.isPickupAvailable;

        if (newListingType === "sale") {
            food.status =
                food.availableQuantity > 0
                    ? "available"
                    : "sold_out";
        } else if (food.status === "sold_out") {
            food.status = "available";
        }

        if (req.file) {
            food.imageUrl = getUploadedImageUrl(req.file);
        }

        await food.save({ session });

        await session.commitTransaction();
        transactionStarted = false;
        committed = true;

        return res.status(200).json({
            message: "Food listing updated successfully.",
            food
        });
    } catch (error) {
        if (
            transactionStarted &&
            session?.inTransaction()
        ) {
            try {
                await session.abortTransaction();
            } catch (abortError) {
                console.error(
                    "Transaction abort error:",
                    abortError
                );
            }
        }

        if (!committed) {
            removeUploadedFile(req.file);
        }

        console.error("Update food error:", error);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: error.message
            });
        }

        return res.status(500).json({
            message: "Unable to update food listing."
        });
    } finally {
        if (session) {
            await session.endSession();
        }
    }
};

// ==========================================
// DELETE FOOD
// DELETE /api/food/:id
// ==========================================

const deleteFood = async (req, res) => {
    let session = null;
    let transactionStarted = false;

    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                message: "Invalid food ID."
            });
        }

        if (!canCreateFood(req.user)) {
            return res.status(403).json({
                message: "Not authorized to delete food."
            });
        }

        session = await mongoose.startSession();
        session.startTransaction();
        transactionStarted = true;

        const food = await Food.findById(
            req.params.id
        ).session(session);

        if (!food) {
            await session.abortTransaction();
            transactionStarted = false;

            return res.status(404).json({
                message: "Food listing not found."
            });
        }

        if (!canManageFood(food, req.user)) {
            await session.abortTransaction();
            transactionStarted = false;

            return res.status(403).json({
                message: "Not authorized to delete this food listing."
            });
        }

        const [existingOrder, activeRequest] =
            await Promise.all([
                Order.exists({
                    food: food._id
                }).session(session),

                FoodRequest.exists({
                    food: food._id,
                    status: {
                        $in: ["pending", "approved"]
                    }
                }).session(session)
            ]);

        if (existingOrder) {
            await session.abortTransaction();
            transactionStarted = false;

            return res.status(400).json({
                message:
                    "Food cannot be deleted because it has related orders."
            });
        }

        if (activeRequest) {
            await session.abortTransaction();
            transactionStarted = false;

            return res.status(400).json({
                message:
                    "Food cannot be deleted while donation requests are active."
            });
        }

        await FoodRequest.deleteMany(
            {
                food: food._id
            },
            { session }
        );

        await Food.deleteOne(
            {
                _id: food._id
            },
            { session }
        );

        await session.commitTransaction();
        transactionStarted = false;

        return res.status(200).json({
            message: "Food listing deleted successfully."
        });
    } catch (error) {
        if (
            transactionStarted &&
            session?.inTransaction()
        ) {
            try {
                await session.abortTransaction();
            } catch (abortError) {
                console.error(
                    "Transaction abort error:",
                    abortError
                );
            }
        }

        console.error("Delete food error:", error);

        return res.status(500).json({
            message: "Unable to delete food listing."
        });
    } finally {
        if (session) {
            await session.endSession();
        }
    }
};

// ==========================================
// DASHBOARD STATISTICS
// GET /api/food/stats
// ==========================================

const getDashboardStats = async (req, res) => {
    try {
        const { id, role } = req.user;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "Invalid user ID."
            });
        }

        const userId = toObjectId(id);
        const now = new Date();

        // ======================================
        // CUSTOMER DASHBOARD
        // ======================================

        if (role === "customer") {
            const [
                totalOrders,
                activeOrders,
                completedOrders,
                cancelledOrders
            ] = await Promise.all([
                Order.countDocuments({
                    customer: userId
                }),

                Order.countDocuments({
                    customer: userId,
                    orderStatus: {
                        $in: [
                            "confirmed",
                            "preparing",
                            "ready",
                            "picked_up",
                            "out_for_delivery"
                        ]
                    }
                }),

                Order.countDocuments({
                    customer: userId,
                    orderStatus: {
                        $in: [
                            "delivered",
                            "completed",
                            "collected"
                        ]
                    }
                }),

                Order.countDocuments({
                    customer: userId,
                    orderStatus: {
                        $in: ["cancelled", "expired"]
                    }
                })
            ]);

            return res.status(200).json({
                totalOrders,
                activeOrders,
                completedOrders,
                cancelledOrders
            });
        }

        // ======================================
        // NGO DASHBOARD
        // ======================================

        if (role === "ngo") {
            const [
                totalRequests,
                pendingRequests,
                approvedRequests,
                completedRequests,
                rejectedRequests,
                mealResult
            ] = await Promise.all([
                FoodRequest.countDocuments({
                    ngo: userId
                }),

                FoodRequest.countDocuments({
                    ngo: userId,
                    status: "pending"
                }),

                FoodRequest.countDocuments({
                    ngo: userId,
                    status: "approved"
                }),

                FoodRequest.countDocuments({
                    ngo: userId,
                    status: "completed"
                }),

                FoodRequest.countDocuments({
                    ngo: userId,
                    status: "rejected"
                }),

                FoodRequest.aggregate([
                    {
                        $match: {
                            ngo: userId,
                            status: "completed"
                        }
                    },
                    {
                        $lookup: {
                            from: Food.collection.name,
                            localField: "food",
                            foreignField: "_id",
                            as: "foodDetails"
                        }
                    },
                    {
                        $unwind: {
                            path: "$foodDetails",
                            preserveNullAndEmptyArrays: false
                        }
                    },
                    {
                        $group: {
                            _id: null,
                            mealsSaved: {
                                $sum: {
                                    $ifNull: [
                                        "$foodDetails.mealcount",
                                        0
                                    ]
                                }
                            }
                        }
                    }
                ])
            ]);

            const mealsSaved =
                mealResult[0]?.mealsSaved || 0;

            return res.status(200).json({
                stats: {
                    foodRequests: totalRequests,
                    pendingRequests,
                    approvedRequests,
                    completedRequests,
                    rejectedRequests,
                    mealsSaved
                }
            });
        }

        // ======================================
        // RESTAURANT / ADMIN DASHBOARD
        // ======================================

        if (!["restaurant", "admin"].includes(role)) {
            return res.status(403).json({
                message:
                    "Dashboard statistics are not available for this role."
            });
        }

        const ownerFilter =
            role === "restaurant"
                ? { restaurant: userId }
                : {};

        const donationFilter = {
            $and: [
                ownerFilter,
                isLegacyOrDonation()
            ]
        };

        const activeDonationFilter = {
            $and: [
                ownerFilter,
                isLegacyOrDonation(),
                {
                    status: {
                        $in: ["available", "requested"]
                    }
                },
                {
                    expiryTime: {
                        $gt: now
                    }
                },
                {
                    $or: [
                        {
                            pickupDeadline: {
                                $exists: false
                            }
                        },
                        {
                            pickupDeadline: null
                        },
                        {
                            pickupDeadline: {
                                $gt: now
                            }
                        }
                    ]
                }
            ]
        };

        const [
            totalDonations,
            activeDonations,
            categoryResult,
            mealResult
        ] = await Promise.all([
            Food.countDocuments(donationFilter),

            Food.countDocuments(activeDonationFilter),

            Food.aggregate([
                {
                    $match: donationFilter
                },
                {
                    $group: {
                        _id: {
                            $ifNull: ["$foodType", "Other"]
                        }
                    }
                },
                {
                    $count: "total"
                }
            ]),

            FoodRequest.aggregate([
                {
                    $match: {
                        status: "completed"
                    }
                },
                {
                    $lookup: {
                        from: Food.collection.name,
                        localField: "food",
                        foreignField: "_id",
                        as: "foodDetails"
                    }
                },
                {
                    $unwind: "$foodDetails"
                },
                {
                    $match: {
                        ...(role === "restaurant"
                            ? {
                                "foodDetails.restaurant": userId
                            }
                            : {}),
                        $or: [
                            {
                                "foodDetails.listingType": "donation"
                            },
                            {
                                "foodDetails.listingType": {
                                    $exists: false
                                }
                            },
                            {
                                "foodDetails.listingType": null
                            }
                        ]
                    }
                },
                {
                    $group: {
                        _id: null,
                        mealsSaved: {
                            $sum: {
                                $ifNull: [
                                    "$foodDetails.mealcount",
                                    0
                                ]
                            }
                        }
                    }
                }
            ])
        ]);

        return res.status(200).json({
            stats: {
                totalDonations,
                mealsSaved:
                    mealResult[0]?.mealsSaved || 0,
                activeDonations,
                foodCategories:
                    categoryResult[0]?.total || 0
            }
        });

    } catch (error) {
        console.error(
            "Dashboard stats error:",
            error
        );

        return res.status(500).json({
            message: "Unable to fetch dashboard statistics."
        });
    }
};

// ==========================================
// EXPORTS
// ==========================================

module.exports = {
    addFood,
    getFood,
    getFoodById,
    updateFood,
    deleteFood,
    getDashboardStats
};
