
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const readline = require("readline");

const connectDB = require("../config/db");
const User = require("../models/User");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function ask(question) {
    return new Promise((resolve) => {
        rl.question(question, resolve);
    });
}

async function createAdmin() {
    try {
        // Connect using the existing MONGO_URI configuration
        await connectDB();

        console.log("\n=== BitesToSave Admin Account Setup ===\n");

        const name = (await ask("Admin name: ")).trim();
        const email = (await ask("Admin email: "))
            .trim()
            .toLowerCase();
        const password = await ask(
            "Admin password (minimum 8 characters): "
        );

        // Validate name
        if (!name || name.length < 2 || name.length > 80) {
            throw new Error(
                "Name must be between 2 and 80 characters."
            );
        }

        // Validate email
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            throw new Error("Please enter a valid email address.");
        }

        // Validate password
        if (password.length < 8) {
            throw new Error(
                "Password must be at least 8 characters long."
            );
        }

        // Check whether account already exists
        const existingUser = await User.findOne({ email });

        if (existingUser) {
            throw new Error(
                "An account with this email already exists. No changes were made."
            );
        }

        // Hash password using the same method as registration
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create admin account
        const admin = await User.create({
            name,
            email,
            password: hashedPassword,
            role: "admin"
        });

        console.log("\n==================================");
        console.log("Admin account created successfully!");
        console.log("==================================");
        console.log("Name:", admin.name);
        console.log("Email:", admin.email);
        console.log("Role:", admin.role);
        console.log("==================================\n");

    } catch (error) {
        console.error("\nAdmin creation failed:", error.message);
        process.exitCode = 1;

    } finally {
        rl.close();

        if (mongoose.connection.readyState !== 0) {
            await mongoose.disconnect();
        }
    }
}

createAdmin();
