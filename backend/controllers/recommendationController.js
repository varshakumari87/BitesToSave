
const Food = require("../models/Food");
const FoodRequest = require("../models/FoodRequest");
const User = require("../models/User");

// ========================================
// HAVERSINE DISTANCE CALCULATION
// ========================================

const calculateDistance = (location1, location2) => {
    if (
        !location1?.coordinates ||
        !location2?.coordinates ||
        location1.coordinates.length !== 2 ||
        location2.coordinates.length !== 2
    ) {
        return null;
    }

    const [longitude1, latitude1] = location1.coordinates;
    const [longitude2, latitude2] = location2.coordinates;

    const toRadians = (degrees) => degrees * (Math.PI / 180);

    const lat1 = toRadians(latitude1);
    const lat2 = toRadians(latitude2);

    const differenceLat = toRadians(latitude2 - latitude1);
    const differenceLng = toRadians(longitude2 - longitude1);

    const a =
        Math.sin(differenceLat / 2) ** 2 +
        Math.cos(lat1) *
        Math.cos(lat2) *
        Math.sin(differenceLng / 2) ** 2;

    const earthRadiusKm = 6371;

    const distance =
        2 *
        earthRadiusKm *
        Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return Number(distance.toFixed(2));
};

// ========================================
// DISTANCE SCORE
// ========================================

const calculateDistanceScore = (distance) => {
    if (distance === null) return 0;

    if (distance <= 5) return 15;
    if (distance <= 10) return 12;
    if (distance <= 20) return 9;
    if (distance <= 30) return 6;
    if (distance <= 50) return 3;

    return 0;
};

// ========================================
// RECOMMENDATION SCORING
// ========================================

const calculateScore = (
    food,
    preferredCategories,
    now,
    ngoLocation
) => {
    let categoryScore = 0;
    let expiryScore = 0;
    let quantityScore = 0;
    let vegetarianScore = 0;
    let mealScore = 0;
    let distanceScore = 0;

    const reasons = [];

    // 1. CATEGORY RELEVANCE (25 POINTS)

    const foodCategory = food.foodType || "Other";

    if (
        preferredCategories.length === 0 ||
        preferredCategories.includes(foodCategory)
    ) {
        categoryScore = 25;
        reasons.push(
            preferredCategories.length === 0
                ? "Available food category"
                : "Matches your preferred food category"
        );
    } else {
        categoryScore = 10;
    }

    // 2. EXPIRY URGENCY (25 POINTS)

    const expiryTime = new Date(food.expiryTime);
    const hoursRemaining =
        (expiryTime.getTime() - now.getTime()) / (1000 * 60 * 60);

    if (hoursRemaining <= 6) {
        expiryScore = 25;
        reasons.push("Expires within 6 hours");
    } else if (hoursRemaining <= 24) {
        expiryScore = 20;
        reasons.push("Expires within 24 hours");
    } else if (hoursRemaining <= 72) {
        expiryScore = 15;
        reasons.push("Expires within 3 days");
    } else {
        expiryScore = 10;
        reasons.push("Has more time before expiry");
    }

    // 3. AVAILABLE QUANTITY (15 POINTS)

    const availableQuantity =
        food.availableQuantity ?? food.quantity ?? 0;

    if (availableQuantity >= 20) {
        quantityScore = 15;
        reasons.push("High available food quantity");
    } else if (availableQuantity >= 10) {
        quantityScore = 11;
        reasons.push("Good available food quantity");
    } else if (availableQuantity >= 5) {
        quantityScore = 7;
        reasons.push("Moderate available food quantity");
    } else if (availableQuantity > 0) {
        quantityScore = 3;
        reasons.push("Limited available food quantity");
    }

    // 4. VEGETARIAN SUITABILITY (10 POINTS)

    if (food.isVegetarian === true) {
        vegetarianScore = 10;
        reasons.push("Vegetarian food option");
    }

    // 5. MEAL COUNT (10 POINTS)

    const mealCount = food.mealcount || 0;

    if (mealCount >= 20) {
        mealScore = 10;
        reasons.push("Can serve many meals");
    } else if (mealCount >= 10) {
        mealScore = 7;
        reasons.push("Can serve a good number of meals");
    } else if (mealCount >= 5) {
        mealScore = 5;
        reasons.push("Can serve several meals");
    } else if (mealCount > 0) {
        mealScore = 2;
        reasons.push("Provides some meals");
    }

    // 6. DISTANCE FROM NGO (15 POINTS)

    const restaurantLocation =
        food.restaurant?.restaurantLocation;

    const distance = calculateDistance(
        ngoLocation,
        restaurantLocation
    );

    distanceScore = calculateDistanceScore(distance);

    if (distance !== null) {
        reasons.push(
            `Restaurant is approximately ${distance} km away`
        );
    }

    // TOTAL SCORE

    const score =
        categoryScore +
        expiryScore +
        quantityScore +
        vegetarianScore +
        mealScore +
        distanceScore;

    return {
        score,
        reasons,
        hoursRemaining: Number(
            Math.max(0, hoursRemaining).toFixed(1)
        ),
        distance,
        scoreBreakdown: {
            categoryRelevance: categoryScore,
            expiryUrgency: expiryScore,
            quantity: quantityScore,
            vegetarian: vegetarianScore,
            mealCount: mealScore,
            distance: distanceScore
        }
    };
};

// ========================================
// GET SMART RECOMMENDATIONS
// ========================================

const getRecommendations = async (req, res) => {
    try {
        if (req.user.role !== "ngo") {
            return res.status(403).json({
                message: "Only NGOs can access recommendations."
            });
        }

        const now = new Date();

        // GET NGO LOCATION

        const ngo = await User.findOne({
            _id: req.user.id,
            role: "ngo"
        }).select("ngoAddress ngoLocation");

        if (!ngo) {
            return res.status(404).json({
                message: "NGO account not found."
            });
        }

        const ngoLocation = ngo.ngoLocation || null;

        // FIND FOOD ALREADY REQUESTED
        // Rejected requests can be recommended again.

        const previousRequests = await FoodRequest.find({
            ngo: req.user.id,
            status: {
                $in: ["pending", "approved", "completed"]
            }
        }).select("food");

        const requestedFoodIds = previousRequests.map(
            (request) => request.food
        );

        // LEARN PREFERRED CATEGORIES
        // Based on approved and completed requests.

        const successfulRequests = await FoodRequest.find({
            ngo: req.user.id,
            status: {
                $in: ["approved", "completed"]
            }
        }).populate("food", "foodType");

        const categoryCounts = {};

        successfulRequests.forEach((request) => {
            const category = request.food?.foodType;

            if (category) {
                categoryCounts[category] =
                    (categoryCounts[category] || 0) + 1;
            }
        });

        const preferredCategories = Object.keys(
            categoryCounts
        ).filter((category) => categoryCounts[category] >= 2);

        // FETCH AVAILABLE DONATION FOOD

        const foods = await Food.find({
            $or: [
                { listingType: "donation" },
                { listingType: { $exists: false } }
            ],

            status: "available",

            expiryTime: {
                $gt: now
            },

            $and: [
                {
                    $or: [
                        { availableQuantity: { $gt: 0 } },
                        { availableQuantity: { $exists: false } }
                    ]
                }
            ],

            _id: {
                $nin: requestedFoodIds
            }
        })
            .populate(
                "restaurant",
                "name restaurantLocation restaurantAddress"
            )
            .limit(100);

        // CALCULATE RECOMMENDATION SCORES

        const recommendations = foods.map((food) => {
            const result = calculateScore(
                food,
                preferredCategories,
                now,
                ngoLocation
            );

            return {
                ...food.toObject(),
                recommendationScore: result.score,
                recommendationReasons: result.reasons,
                hoursRemaining: result.hoursRemaining,
                distanceKm: result.distance,
                scoreBreakdown: result.scoreBreakdown
            };
        });

        // SORT BY SCORE, THEN EXPIRY URGENCY

        recommendations.sort((a, b) => {
            if (
                b.recommendationScore !==
                a.recommendationScore
            ) {
                return (
                    b.recommendationScore -
                    a.recommendationScore
                );
            }

            return a.hoursRemaining - b.hoursRemaining;
        });

        return res.status(200).json({
            message: ngoLocation
                ? "Location-based recommendations generated successfully."
                : "Recommendations generated. Save your NGO location to enable distance scoring.",

            count: recommendations.length,

            locationConfigured: Boolean(ngoLocation),

            preferredCategories,

            recommendations
        });

    } catch (error) {
        console.error(
            "Smart recommendation error:",
            error
        );

        return res.status(500).json({
            message: "Unable to generate recommendations."
        });
    }
};

module.exports = {
    getRecommendations
};
