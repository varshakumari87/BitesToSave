
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// RETURN SAFE PUBLIC USER DATA
const publicUser = (user) => ({
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    isBlocked: user.isBlocked || false,

    ...(user.role === "restaurant" && {
        restaurantAddress: user.restaurantAddress || "",
        restaurantLocation: user.restaurantLocation || null
    }),

    ...(user.role === "delivery_partner" && {
        deliveryPartnerStatus: user.deliveryPartnerStatus,
        isAvailable: user.isAvailable
    })
});

// REGISTER USER
async function registerUser(req, res) {
    try {
        const name = typeof req.body.name === "string"
            ? req.body.name.trim()
            : "";

        const email = typeof req.body.email === "string"
            ? req.body.email.trim().toLowerCase()
            : "";

        const password = typeof req.body.password === "string"
            ? req.body.password
            : "";

        const role = typeof req.body.role === "string"
            ? req.body.role.trim()
            : "";

        if (!name || !email || !password || !role) {
            return res.status(400).json({
                message: "Please provide name, email, password and role."
            });
        }

        if (name.length < 2 || name.length > 80) {
            return res.status(400).json({
                message: "Name must be between 2 and 80 characters."
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                message: "Please provide a valid email address."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must be at least 8 characters long."
            });
        }

        const allowedRoles = [
            "restaurant",
            "ngo",
            "customer",
            "delivery_partner"
        ];

        if (!allowedRoles.includes(role)) {
            return res.status(400).json({
                message: "Choose customer, restaurant, ngo or delivery_partner."
            });
        }

        const existing = await User.findOne({ email }).lean();

        if (existing) {
            return res.status(409).json({
                message: "An account with this email already exists."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const userData = {
            name,
            email,
            role,
            password: hashedPassword,
            isBlocked: false
        };

        if (role === "delivery_partner") {
            userData.deliveryPartnerStatus = "pending";
            userData.isAvailable = false;
        }

        const user = await User.create(userData);

        const message = role === "delivery_partner"
            ? "Registration successful. Your account is waiting for admin approval."
            : "User registered successfully.";

        return res.status(201).json({
            message,
            user: publicUser(user)
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "An account with this email already exists."
            });
        }

        console.error("Registration error:", error);

        return res.status(500).json({
            message: "Unable to register user right now."
        });
    }
}

// LOGIN USER
async function loginUser(req, res) {
    try {
        const email = typeof req.body.email === "string"
            ? req.body.email.trim().toLowerCase()
            : "";

        const password = typeof req.body.password === "string"
            ? req.body.password
            : "";

        if (!email || !password) {
            return res.status(400).json({
                message: "Please provide email and password."
            });
        }

        const user = await User.findOne({ email })
            .select("+password");

        if (
            !user ||
            !(await bcrypt.compare(password, user.password))
        ) {
            return res.status(401).json({
                message: "Invalid email or password."
            });
        }

        // PREVENT BLOCKED USERS FROM LOGGING IN
        if (user.isBlocked) {
            return res.status(403).json({
                message: "Your account has been blocked. Please contact the administrator."
            });
        }

        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is not configured.");
        }

        const token = jwt.sign(
            {
                id: user._id.toString(),
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || "7d"
            }
        );

        return res.status(200).json({
            message: "Login successful.",
            token,
            user: publicUser(user)
        });

    } catch (error) {
        console.error("Login error:", error);

        return res.status(500).json({
            message: "Unable to login right now."
        });
    }
}

// GET LOGGED-IN USER
async function getMe(req, res) {
    try {
        const user = await User.findById(req.user.id)
            .select(
                "name email role isBlocked deliveryPartnerStatus isAvailable restaurantAddress restaurantLocation createdAt"
            );

        if (!user) {
            return res.status(404).json({
                message: "User account not found."
            });
        }

        if (user.isBlocked) {
            return res.status(403).json({
                message: "Your account has been blocked. Please contact the administrator."
            });
        }

        return res.status(200).json({
            user: publicUser(user)
        });

    } catch (error) {
        console.error("Get profile error:", error);

        return res.status(500).json({
            message: "Unable to fetch user profile."
        });
    }
}

// CHANGE PASSWORD
async function changePassword(req, res) {
    try {
        const currentPassword =
            typeof req.body.currentPassword === "string"
                ? req.body.currentPassword
                : "";

        const newPassword =
            typeof req.body.newPassword === "string"
                ? req.body.newPassword
                : "";

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                message: "Please provide current password and new password."
            });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({
                message: "New password must be at least 8 characters long."
            });
        }

        if (newPassword === currentPassword) {
            return res.status(400).json({
                message: "New password must be different from current password."
            });
        }

        const user = await User.findById(req.user.id)
            .select("+password");

        if (!user) {
            return res.status(404).json({
                message: "User not found."
            });
        }

        if (user.isBlocked) {
            return res.status(403).json({
                message: "Your account has been blocked. Please contact the administrator."
            });
        }

        const passwordMatches = await bcrypt.compare(
            currentPassword,
            user.password
        );

        if (!passwordMatches) {
            return res.status(401).json({
                message: "Current password is incorrect."
            });
        }

        user.password = await bcrypt.hash(newPassword, 12);

        await user.save();

        return res.status(200).json({
            message: "Password changed successfully. Please log in again if required."
        });

    } catch (error) {
        console.error("Change password error:", error);

        return res.status(500).json({
            message: "Unable to change password right now."
        });
    }
}

// EXPORT
module.exports = {
    registerUser,
    loginUser,
    getMe,
    changePassword
};
