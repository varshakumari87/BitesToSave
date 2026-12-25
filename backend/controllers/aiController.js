
const {
    generateFoodDescription
} = require("../services/geminiService");

// ==========================================
// GENERATE AI FOOD DESCRIPTION
// ==========================================

async function createFoodDescription(req, res) {
    try {
        if (!["restaurant", "admin"].includes(req.user.role)) {
            return res.status(403).json({
                message:
                    "Only restaurants and admins can generate food descriptions."
            });
        }

        const { foodName, foodType } = req.body || {};

        if (
            typeof foodName !== "string" ||
            !foodName.trim()
        ) {
            return res.status(400).json({
                message: "Food name is required."
            });
        }

        if (
            foodType !== undefined &&
            typeof foodType !== "string"
        ) {
            return res.status(400).json({
                message: "Invalid food category."
            });
        }

        const name = foodName.trim();
        const category = (foodType || "").trim();

        if (name.length > 100) {
            return res.status(400).json({
                message:
                    "Food name must not exceed 100 characters."
            });
        }

        if (category.length > 60) {
            return res.status(400).json({
                message:
                    "Food category must not exceed 60 characters."
            });
        }

        const result = await generateFoodDescription(
            name,
            category
        );

        if (
            typeof result !== "string" ||
            !result.trim()
        ) {
            return res.status(503).json({
                message:
                    "AI could not generate a description. Please try again."
            });
        }

        const description = result.trim();

        if (description.length > 1000) {
            return res.status(503).json({
                message:
                    "Generated description was too long. Please try again."
            });
        }

        return res.status(200).json({
            message:
                "AI food description generated successfully.",
            description
        });

    } catch (error) {
        console.error(
            "AI food description generation failed."
        );

        const statusCode =
            error.statusCode === 429 ? 429 : 503;

        return res.status(statusCode).json({
            message:
                statusCode === 429
                    ? "AI usage limit reached. Please try again later."
                    : "AI description generation is temporarily unavailable."
        });
    }
}

// ==========================================
// EXPORTS
// ==========================================

module.exports = {
    createFoodDescription
};
