
const { rateLimit } = require("express-rate-limit");

const aiRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 10,                // 10 requests per window
    standardHeaders: "draft-8",
    legacyHeaders: false,

    message: {
        message: "AI request limit reached. Please try again after 15 minutes."
    },

    handler: (req, res, next, options) => {
        return res.status(options.statusCode).json(options.message);
    }
});

module.exports = aiRateLimit;
