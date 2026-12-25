
import { useState } from "react";
import { openRazorpayCheckout } from "../utils/razorpay";

const API_URL = "http://localhost:5000/api";
const ORDER_ID = "6b2ab74fb3c32501d0d97a08";

export default function PaymentTest() {
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    async function startPayment() {
        const token = localStorage.getItem("token");

        if (!token) {
            setMessage("Please log in as a customer first.");
            return;
        }

        setLoading(true);
        setMessage("Preparing payment...");

        try {
            const response = await fetch(
                `${API_URL}/payments/create-order`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ orderId: ORDER_ID })
                }
            );

            const paymentData = await response.json();

            if (!response.ok) {
                throw new Error(paymentData.message);
            }

            openRazorpayCheckout(
                paymentData,
                {},
                async (razorpayResponse) => {
                    setMessage("Payment received. Verifying...");

                    try {
                        const verifyResponse = await fetch(
                            `${API_URL}/payments/verify`,
                            {
                                method: "POST",
                                headers: {
                                    "Content-Type": "application/json",
                                    Authorization: `Bearer ${token}`
                                },
                                body: JSON.stringify({
                                    orderId: ORDER_ID,
                                    razorpay_order_id:
                                        razorpayResponse.razorpay_order_id,
                                    razorpay_payment_id:
                                        razorpayResponse.razorpay_payment_id,
                                    razorpay_signature:
                                        razorpayResponse.razorpay_signature
                                })
                            }
                        );

                        const verifyData = await verifyResponse.json();

                        if (!verifyResponse.ok) {
                            throw new Error(verifyData.message);
                        }

                        setMessage(
                            JSON.stringify(verifyData, null, 2)
                        );
                    } catch (error) {
                        setMessage(error.message);
                    } finally {
                        setLoading(false);
                    }
                },
                (error) => {
                    setMessage(error);
                    setLoading(false);
                }
            );
        } catch (error) {
            setMessage(error.message || "Payment initialization failed.");
            setLoading(false);
        }
    }

    return (
        <div style={{
            maxWidth: 500,
            margin: "60px auto",
            padding: 25,
            fontFamily: "Arial"
        }}>
            <h2>BitesToSave Payment Test</h2>
            <p>Home delivery payment: ₹120</p>

            <button
                onClick={startPayment}
                disabled={loading}
                style={{
                    padding: "12px 24px",
                    background: "#16a34a",
                    color: "white",
                    border: 0,
                    borderRadius: 8,
                    cursor: "pointer"
                }}
            >
                {loading ? "Processing..." : "Pay ₹120"}
            </button>

            <pre style={{
                whiteSpace: "pre-wrap",
                marginTop: 20
            }}>
                {message}
            </pre>
        </div>
    );
}
