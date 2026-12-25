const crypto = require("crypto");
const mongoose = require("mongoose");

const Order = require("../models/Order");
const razorpay = require("../config/razorpay");

const {
    assignDeliveryPartner
} = require("./deliveryPartnerController");

// ==========================================
// CONFIGURATION
// ==========================================

const CURRENCY =
    process.env.RAZORPAY_CURRENCY || "INR";

// ==========================================
// HELPER: VALIDATE OBJECT ID
// ==========================================

function isValidId(value) {
    return (
        typeof value === "string" &&
        /^[a-fA-F0-9]{24}$/.test(value)
    );
}

// ==========================================
// HELPER: CALCULATE PAYMENT AMOUNT
// ==========================================

function getAmountInPaise(order) {
    const amount = Math.round(
        Number(order.grandTotal) * 100
    );

    if (
        !Number.isSafeInteger(amount) ||
        amount <= 0
    ) {
        return null;
    }

    return amount;
}

// ==========================================
// HELPER: PAYMENT CONFIGURATION
// ==========================================

function hasPaymentConfiguration() {
    return Boolean(
        process.env.RAZORPAY_KEY_ID &&
        process.env.RAZORPAY_KEY_SECRET
    );
}

// ==========================================
// HELPER: PAYMENT ELIGIBILITY
// ==========================================

function isPaymentEligible(order) {
    return (
        order.paymentMethod === "online" &&
        order.paymentStatus === "pending" &&
        order.orderStatus === "confirmed" &&
        order.stockRestored === false
    );
}

function isReservationValid(order) {
    return Boolean(
        order.reservationExpiresAt &&
        new Date(order.reservationExpiresAt) > new Date()
    );
}

// ==========================================
// HELPER: VERIFY RAZORPAY SIGNATURE
// ==========================================

function verifySignature(
    razorpayOrderId,
    razorpayPaymentId,
    signature
) {
    if (
        typeof signature !== "string" ||
        !/^[a-fA-F0-9]{64}$/.test(signature)
    ) {
        return false;
    }

    const expectedSignature = crypto
        .createHmac(
            "sha256",
            process.env.RAZORPAY_KEY_SECRET
        )
        .update(
            `${razorpayOrderId}|${razorpayPaymentId}`
        )
        .digest();

    const receivedSignature =
        Buffer.from(signature, "hex");

    return (
        receivedSignature.length ===
            expectedSignature.length &&
        crypto.timingSafeEqual(
            receivedSignature,
            expectedSignature
        )
    );
}

// ==========================================
// HELPER: DELIVERY PARTNER ASSIGNMENT
// ==========================================

async function handleDeliveryAssignment(order) {
    if (order.orderType !== "delivery") {
        return {
            assigned: false,
            message:
                "Delivery assignment is not required for pickup orders."
        };
    }

    // Avoid unnecessary reassignment attempts.

    if (order.deliveryPartner) {
        return {
            assigned: true,
            message:
                "A delivery partner is already assigned."
        };
    }

    try {
        return await assignDeliveryPartner(
            order._id
        );
    } catch (error) {
        console.error(
            "Delivery assignment error:",
            error
        );

        return {
            assigned: false,
            message:
                "Payment succeeded, but delivery assignment could not be completed. It can be retried."
        };
    }
}

// ==========================================
// HELPER: PAYMENT ORDER RESPONSE
// ==========================================

function sendPaymentOrder(
    res,
    order,
    statusCode = 200,
    message = "Payment order already exists."
) {
    const amount = getAmountInPaise(order);

    if (!amount) {
        return res.status(400).json({
            message: "Invalid payment amount."
        });
    }

    return res.status(statusCode).json({
        message,
        keyId: process.env.RAZORPAY_KEY_ID,
        razorpayOrderId: order.razorpayOrderId,
        amount,
        currency: CURRENCY,
        internalOrderId: order._id
    });
}

// ==========================================
// HELPER: FETCH ORDER AFTER PAYMENT
// ==========================================

async function getPaymentResponseOrder(orderId) {
    return Order.findById(orderId)
        .populate({
            path: "food",
            select:
                "foodName foodType imageUrl listingType"
        })
        .populate(
            "restaurant",
            "name email"
        )
        .populate(
            "deliveryPartner",
            "name email"
        )
        .lean();
}

// ==========================================
// CREATE RAZORPAY PAYMENT ORDER
// CUSTOMER ONLY
// ==========================================

async function createRazorpayOrder(req, res) {
    try {
        // ==================================
        // ROLE VERIFICATION
        // ==================================

        if (req.user.role !== "customer") {
            return res.status(403).json({
                message:
                    "Only customers can make payments."
            });
        }

        // ==================================
        // CONFIGURATION VERIFICATION
        // ==================================

        if (!hasPaymentConfiguration()) {
            console.error(
                "Razorpay credentials are missing."
            );

            return res.status(503).json({
                message:
                    "Online payment is currently unavailable."
            });
        }

        const { orderId } = req.body || {};

        // ==================================
        // VALIDATE ORDER ID
        // ==================================

        if (!isValidId(orderId)) {
            return res.status(400).json({
                message:
                    "A valid order ID is required."
            });
        }

        // ==================================
        // FIND CUSTOMER ORDER
        // ==================================

        const order = await Order.findOne({
            _id: orderId,
            customer: req.user.id
        });

        if (!order) {
            return res.status(404).json({
                message: "Order not found."
            });
        }

        if (order.paymentMethod !== "online") {
            return res.status(400).json({
                message:
                    "This order does not use online payment."
            });
        }

        if (!isPaymentEligible(order)) {
            return res.status(409).json({
                message:
                    "This order is not available for payment."
            });
        }

        if (!isReservationValid(order)) {
            return res.status(409).json({
                message:
                    "The food reservation has expired. Please place a new order."
            });
        }

        // ==================================
        // REUSE EXISTING RAZORPAY ORDER
        // ==================================

        if (order.razorpayOrderId) {
            return sendPaymentOrder(
                res,
                order
            );
        }

        // ==================================
        // VALIDATE PAYMENT AMOUNT
        // ==================================

        const amountInPaise =
            getAmountInPaise(order);

        if (!amountInPaise) {
            return res.status(400).json({
                message: "Invalid payment amount."
            });
        }

        // ==================================
        // CREATE RAZORPAY ORDER
        // ==================================

        const razorpayOrder =
            await razorpay.orders.create({
                amount: amountInPaise,

                currency: CURRENCY,

                receipt: order._id.toString(),

                notes: {
                    internalOrderId:
                        order._id.toString(),

                    customerId:
                        String(req.user.id)
                }
            });

        // ==================================
        // ATOMICALLY SAVE PAYMENT ORDER ID
        // ==================================

        const updatedOrder =
            await Order.findOneAndUpdate(
                {
                    _id: order._id,

                    customer: req.user.id,

                    paymentMethod: "online",

                    paymentStatus: "pending",

                    orderStatus: "confirmed",

                    stockRestored: false,

                    reservationExpiresAt: {
                        $gt: new Date()
                    },

                    razorpayOrderId: null
                },
                {
                    $set: {
                        razorpayOrderId:
                            razorpayOrder.id
                    }
                },
                {
                    new: true
                }
            );

        // ==================================
        // HANDLE CONCURRENT CREATION
        // ==================================

        if (!updatedOrder) {
            const latestOrder =
                await Order.findOne({
                    _id: order._id,
                    customer: req.user.id
                });

            /*
             * Another request may have successfully
             * saved its Razorpay order ID first.
             *
             * Return the stored order instead of
             * asking the customer to create another
             * payment order.
             */

            if (
                latestOrder &&
                latestOrder.razorpayOrderId &&
                isPaymentEligible(latestOrder) &&
                isReservationValid(latestOrder)
            ) {
                return sendPaymentOrder(
                    res,
                    latestOrder
                );
            }

            console.warn(
                "Razorpay order was created but could not be attached:",
                razorpayOrder.id,
                order._id.toString()
            );

            return res.status(409).json({
                message:
                    "Order reservation changed. Please check your order before retrying payment."
            });
        }

        // ==================================
        // SUCCESS RESPONSE
        // ==================================

        return sendPaymentOrder(
            res,
            updatedOrder,
            201,
            "Razorpay payment order created successfully."
        );

    } catch (error) {
        console.error(
            "Create Razorpay order error:",
            error
        );

        return res.status(500).json({
            message:
                "Unable to create payment order."
        });
    }
}

// ==========================================
// VERIFY RAZORPAY PAYMENT
// CUSTOMER ONLY
// ==========================================

async function verifyRazorpayPayment(req, res) {
    try {
        // ==================================
        // ROLE VERIFICATION
        // ==================================

        if (req.user.role !== "customer") {
            return res.status(403).json({
                message:
                    "Only customers can verify payments."
            });
        }

        // ==================================
        // CONFIGURATION VERIFICATION
        // ==================================

        if (!hasPaymentConfiguration()) {
            console.error(
                "Razorpay credentials are missing."
            );

            return res.status(503).json({
                message:
                    "Payment verification is currently unavailable."
            });
        }

        const {
            orderId,
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        } = req.body || {};

        // ==================================
        // VALIDATE INPUT
        // ==================================

        if (
            !isValidId(orderId) ||
            typeof razorpay_order_id !== "string" ||
            typeof razorpay_payment_id !== "string" ||
            typeof razorpay_signature !== "string" ||
            !razorpay_order_id ||
            !razorpay_payment_id ||
            !razorpay_signature
        ) {
            return res.status(400).json({
                message:
                    "All payment verification fields are required."
            });
        }

        // ==================================
        // FIND CUSTOMER ORDER
        // ==================================

        const order = await Order.findOne({
            _id: orderId,
            customer: req.user.id
        });

        if (!order) {
            return res.status(404).json({
                message: "Order not found."
            });
        }

        if (order.paymentMethod !== "online") {
            return res.status(400).json({
                message:
                    "This order does not use online payment."
            });
        }

        // ==================================
        // VERIFY RAZORPAY ORDER ID
        // ==================================

        if (
            order.razorpayOrderId !==
            razorpay_order_id
        ) {
            return res.status(400).json({
                message:
                    "Razorpay order ID does not match."
            });
        }

        // ==================================
        // VERIFY PAYMENT SIGNATURE
        // ==================================

        const validSignature = verifySignature(
            order.razorpayOrderId,
            razorpay_payment_id,
            razorpay_signature
        );

        if (!validSignature) {
            return res.status(400).json({
                message:
                    "Invalid payment signature."
            });
        }

        // ==================================
        // IDEMPOTENT VERIFICATION
        // ==================================

        if (order.paymentStatus === "paid") {
            if (
                order.razorpayPaymentId !==
                razorpay_payment_id
            ) {
                return res.status(409).json({
                    message:
                        "This order is already associated with another payment."
                });
            }

            let deliveryAssignment = {
                assigned: false,
                message:
                    "Delivery assignment is not required for pickup orders."
            };

            if (
                order.orderType === "delivery" &&
                !["cancelled", "expired"].includes(
                    order.orderStatus
                )
            ) {
                deliveryAssignment =
                    await handleDeliveryAssignment(order);
            }

            const latestOrder =
                await getPaymentResponseOrder(
                    order._id
                );

            return res.status(200).json({
                message:
                    "Payment has already been verified.",
                paymentStatus: "paid",
                deliveryAssignment,
                order: latestOrder
            });
        }

        // ==================================
        // CHECK INTERNAL ORDER STATE
        // ==================================

        if (!isPaymentEligible(order)) {
            return res.status(409).json({
                message:
                    "This order is no longer eligible for automatic payment verification. If your account was charged, contact support with your payment ID."
            });
        }

        /*
         * Do not reject solely because the reservation
         * timestamp has passed.
         *
         * First check whether Razorpay actually captured
         * the payment and whether the order inventory
         * has already been restored.
         */

        // ==================================
        // FETCH PAYMENT FROM RAZORPAY
        // ==================================

        const payment =
            await razorpay.payments.fetch(
                razorpay_payment_id
            );

        // ==================================
        // VERIFY PAYMENT DETAILS
        // ==================================

        const expectedAmount =
            getAmountInPaise(order);

        if (!expectedAmount) {
            return res.status(400).json({
                message: "Invalid order payment amount."
            });
        }

        if (
            payment.order_id !==
                order.razorpayOrderId ||

            payment.amount !==
                expectedAmount ||

            payment.currency !==
                CURRENCY ||

            payment.status !==
                "captured"
        ) {
            return res.status(400).json({
                message:
                    "Payment details do not match or payment is not captured."
            });
        }

        // ==================================
        // ATOMICALLY MARK ORDER AS PAID
        // ==================================

        /*
         * The stockRestored condition is essential.
         *
         * If expiration processing has already
         * restored the inventory, this controller
         * must not automatically fulfill the order.
         */

        let updatedOrder =
            await Order.findOneAndUpdate(
                {
                    _id: order._id,

                    customer: req.user.id,

                    paymentMethod: "online",

                    razorpayOrderId:
                        razorpay_order_id,

                    paymentStatus: "pending",

                    orderStatus: "confirmed",

                    stockRestored: false
                },
                {
                    $set: {
                        paymentStatus: "paid",

                        razorpayPaymentId:
                            razorpay_payment_id,

                        razorpaySignature:
                            razorpay_signature
                    }
                },
                {
                    new: true
                }
            );

        // ==================================
        // HANDLE CONCURRENT VERIFICATION
        // ==================================

        if (!updatedOrder) {
            const latestOrder =
                await Order.findOne({
                    _id: order._id,
                    customer: req.user.id
                });

            /*
             * Another verification request may have
             * already marked this same payment paid.
             */

            if (
                latestOrder &&
                latestOrder.paymentStatus === "paid" &&
                latestOrder.razorpayPaymentId ===
                    razorpay_payment_id
            ) {
                updatedOrder = latestOrder;
            } else {
                console.error(
                    "Captured payment requires reconciliation:",
                    {
                        internalOrderId:
                            order._id.toString(),

                        razorpayOrderId:
                            razorpay_order_id,

                        razorpayPaymentId:
                            razorpay_payment_id
                    }
                );

                return res.status(409).json({
                    message:
                        "Payment was captured, but the order could not be confirmed automatically. Contact support with your payment ID."
                });
            }
        }

        // ==================================
        // ASSIGN DELIVERY AFTER PAYMENT
        // ==================================

        const deliveryAssignment =
            await handleDeliveryAssignment(
                updatedOrder
            );

        // ==================================
        // FETCH LATEST ORDER
        // ==================================

        const latestOrder =
            await getPaymentResponseOrder(
                updatedOrder._id
            );

        return res.status(200).json({
            message:
                "Payment verified successfully.",

            paymentStatus: "paid",

            deliveryAssignment,

            order: latestOrder
        });

    } catch (error) {
        console.error(
            "Verify Razorpay payment error:",
            error
        );

        return res.status(500).json({
            message:
                "Unable to verify payment. If your account was charged, please retry verification or contact support."
        });
    }
}

// ==========================================
// EXPORT CONTROLLER FUNCTIONS
// ==========================================

module.exports = {
    createRazorpayOrder,
    verifyRazorpayPayment
};