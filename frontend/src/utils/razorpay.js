
export const openRazorpayCheckout = (
    paymentData,
    customerDetails,
    onSuccess,
    onFailure
) => {
    try {
        if (typeof window.Razorpay !== "function") {
            onFailure("Razorpay Checkout script is not loaded.");
            return;
        }

        const options = {
            key: paymentData.keyId,
            amount: paymentData.amount,
            currency: paymentData.currency,
            name: "BitesToSave",
            description: "Food Order Payment",
            order_id: paymentData.razorpayOrderId,

            prefill: {
                name: customerDetails?.name || "",
                email: customerDetails?.email || "",
                contact: customerDetails?.phone || ""
            },

            theme: {
                color: "#16a34a"
            },

            handler: function (response) {
                onSuccess(response);
            },

            modal: {
                ondismiss: function () {
                    onFailure("Payment checkout was closed.");
                }
            }
        };

        const razorpay = new window.Razorpay(options);

        razorpay.on("payment.failed", function (response) {
            onFailure(
                response.error?.description || "Payment failed."
            );
        });

        razorpay.open();

    } catch (error) {
        console.error("Razorpay Checkout Error:", error);
        onFailure(
            error.message || "Unable to open Razorpay Checkout."
        );
    }
};
