
const jwt = require("jsonwebtoken");
const User = require("../models/User");

// AUTHENTICATE USER
async function protect(req, res, next) {
    const header = req.headers.authorization || "";

    if (!header.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Not authorized. Please login."
        });
    }

    try {
        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is not configured");
        }

        const decoded = jwt.verify(
            header.slice(7),
            process.env.JWT_SECRET
        );

        if (!decoded.id) {
            return res.status(401).json({
                message: "Invalid token payload. Please login again."
            });
        }

        // FETCH LATEST USER DETAILS FROM DATABASE
        const user = await User.findById(decoded.id)
            .select("_id role isBlocked deliveryPartnerStatus");

        if (!user) {
            return res.status(401).json({
                message: "User account not found. Please login again."
            });
        }

        // BLOCK ACCESS FOR BLOCKED USERS
        if (user.isBlocked === true) {
            return res.status(403).json({
                message: "Your account has been blocked. Please contact the administrator."
            });
        }

        // USE DATABASE ROLE, NOT JWT ROLE
        req.user = {
            id: user._id.toString(),
            role: user.role,
            deliveryPartnerStatus: user.deliveryPartnerStatus
        };

        return next();

    } catch (error) {
        console.error("Authentication error:", error.message);

        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError"
        ) {
            return res.status(401).json({
                message: "Invalid or expired token. Please login again."
            });
        }

        return res.status(500).json({
            message: "Authentication failed. Please try again."
        });
    }
}

// AUTHORIZE USER ROLE
function authorize(...roles) {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({
                message: "You do not have permission to perform this action."
            });
        }

        next();
    };
}

module.exports = protect;
module.exports.authorize = authorize;
