import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./MyOrders.css";

const API_URL = "http://localhost:5000/api";

function MyOrders() {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const fetchOrders = useCallback(async (isRefresh = false) => {
        try {
            setError("");

            if (isRefresh) {
                setRefreshing(true);
            }

            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Please log in to view your orders.");
            }

            const response = await fetch(`${API_URL}/orders/my-orders`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to fetch orders.");
            }

            const fetchedOrders = Array.isArray(data.orders)
                ? data.orders
                : Array.isArray(data)
                    ? data
                    : [];

            setOrders(fetchedOrders);
        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchOrders();
    }, [fetchOrders]);

    const summary = useMemo(() => {
        const delivered = orders.filter(order =>
            ["delivered", "completed"].includes(
                (order.orderStatus || "").toLowerCase()
            )
        ).length;

        const active = orders.filter(order => {
            const status = (order.orderStatus || "").toLowerCase();
            const payment = (order.paymentStatus || "").toLowerCase();

            return (
                payment === "paid" &&
                !["delivered", "completed", "cancelled", "expired"].includes(status)
            );
        }).length;

        const spent = orders.reduce((total, order) => {
            if ((order.paymentStatus || "").toLowerCase() !== "paid") {
                return total;
            }

            const amount = Number(
                order.grandTotal ?? order.totalAmount ?? order.amount ?? 0
            );

            return total + (Number.isFinite(amount) ? amount : 0);
        }, 0);

        return {
            total: orders.length,
            active,
            delivered,
            spent
        };
    }, [orders]);

    const formatDate = (date) => {
        if (!date) return "Date unavailable";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Date unavailable";
        }

        return parsedDate.toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short"
        });
    };

    const formatPrice = (amount) => {
        return `₹${Number(amount || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    };

    const formatStatus = (status) => {
        if (!status) return "Unknown";

        return status
            .replaceAll("_", " ")
            .replace(/\b\w/g, letter => letter.toUpperCase());
    };

    const getStatusClass = (status) => {
        const value = (status || "unknown").toLowerCase();

        if (["delivered", "completed", "paid"].includes(value)) {
            return "success";
        }

        if (["cancelled", "expired", "failed", "rejected"].includes(value)) {
            return "danger";
        }

        return "pending";
    };

    // Keep tracking available for paid home-delivery orders,
    // including delivered orders, so customers can review tracking.
    const canTrack = (order) => {
        return (
            order.orderType === "delivery" &&
            (order.paymentStatus || "").toLowerCase() === "paid" &&
            !["cancelled", "expired"].includes(
                (order.orderStatus || "").toLowerCase()
            )
        );
    };

    if (loading) {
        return (
            <div className="my-orders-page">
                <div className="orders-loading">
                    <div className="orders-spinner"></div>
                    <p>Loading your orders...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="my-orders-page">
            <header className="orders-header">
                <div className="orders-header-content">
                    <Link to="/dashboard" className="orders-back">
                        <span>←</span> Back to Dashboard
                    </Link>

                    <span className="orders-eyebrow">
                        BITESTOSAVE / CUSTOMER
                    </span>

                    <h1>My Orders</h1>

                    <p>
                        Your food choices make a difference.
                        Every order helps reduce food waste. 💚
                    </p>

                    <Link to="/food" className="orders-explore-link">
                        Explore Available Food <span>→</span>
                    </Link>
                </div>
            </header>

            <main className="orders-container">
                <section className="orders-summary">
                    <div className="orders-summary-card">
                        <div className="summary-icon summary-icon-green">📦</div>
                        <div>
                            <span>Total Orders</span>
                            <strong>{summary.total}</strong>
                        </div>
                    </div>

                    <div className="orders-summary-card">
                        <div className="summary-icon summary-icon-orange">🚚</div>
                        <div>
                            <span>Active Orders</span>
                            <strong>{summary.active}</strong>
                        </div>
                    </div>

                    <div className="orders-summary-card">
                        <div className="summary-icon summary-icon-blue">✓</div>
                        <div>
                            <span>Delivered Orders</span>
                            <strong>{summary.delivered}</strong>
                        </div>
                    </div>

                    <div className="orders-summary-card">
                        <div className="summary-icon summary-icon-purple">₹</div>
                        <div>
                            <span>Total Amount Spent</span>
                            <strong>{formatPrice(summary.spent)}</strong>
                        </div>
                    </div>
                </section>

                <section className="orders-history-section">
                    <div className="orders-heading">
                        <div>
                            <span className="orders-section-eyebrow">
                                YOUR ACTIVITY
                            </span>
                            <h2>Order History</h2>
                            <p>
                                {orders.length} order
                                {orders.length !== 1 ? "s" : ""} found
                            </p>
                        </div>

                        <button
                            type="button"
                            className="orders-refresh"
                            onClick={() => fetchOrders(true)}
                            disabled={refreshing}
                        >
                            <span className={refreshing ? "refresh-spinning" : ""}>
                                ↻
                            </span>
                            {refreshing ? "Refreshing..." : "Refresh"}
                        </button>
                    </div>

                    {error && (
                        <div className="orders-error">
                            <div>
                                <strong>Unable to load orders</strong>
                                <p>{error}</p>
                            </div>

                            <button
                                type="button"
                                onClick={() => fetchOrders(true)}
                                disabled={refreshing}
                            >
                                Try Again
                            </button>
                        </div>
                    )}

                    {!error && orders.length === 0 && (
                        <div className="orders-empty">
                            <div className="orders-empty-icon">🛍️</div>
                            <span className="orders-section-eyebrow">
                                YOUR JOURNEY STARTS HERE
                            </span>
                            <h2>No orders yet</h2>
                            <p>
                                Discover affordable surplus food and place
                                your first order.
                            </p>
                            <Link to="/food">Explore Food <span>→</span></Link>
                        </div>
                    )}

                    {!error && orders.length > 0 && (
                        <div className="orders-list">
                            {orders.map((order) => {
                                const foodName =
                                    order.food?.foodName ||
                                    order.food?.name ||
                                    "Food item";

                                const restaurantName =
                                    order.restaurant?.name ||
                                    order.restaurant?.restaurantName ||
                                    "Restaurant";

                                return (
                                    <article className="order-card" key={order._id}>
                                        <div className="order-card-top">
                                            <div className="order-main-info">
                                                <div className="order-food-icon">
                                                    🍱
                                                </div>

                                                <div>
                                                    <span className="order-label">
                                                        ORDER #
                                                        {order._id
                                                            .slice(-8)
                                                            .toUpperCase()}
                                                    </span>

                                                    <h3>{foodName}</h3>

                                                    <p className="order-date">
                                                        {formatDate(order.createdAt)}
                                                    </p>
                                                </div>
                                            </div>

                                            <span
                                                className={`order-status ${getStatusClass(
                                                    order.orderStatus
                                                )}`}
                                            >
                                                {formatStatus(order.orderStatus)}
                                            </span>
                                        </div>

                                        <div className="order-details">
                                            <div>
                                                <span>Restaurant</span>
                                                <strong>{restaurantName}</strong>
                                            </div>

                                            <div>
                                                <span>Order Type</span>
                                                <strong>
                                                    {order.orderType === "delivery"
                                                        ? "Home Delivery"
                                                        : "Restaurant Pickup"}
                                                </strong>
                                            </div>

                                            <div>
                                                <span>Quantity</span>
                                                <strong>{order.quantity ?? 1}</strong>
                                            </div>

                                            <div>
                                                <span>Payment</span>
                                                <strong
                                                    className={`payment-${getStatusClass(
                                                        order.paymentStatus
                                                    )}`}
                                                >
                                                    {formatStatus(order.paymentStatus)}
                                                </strong>
                                            </div>
                                        </div>

                                        <div className="order-card-bottom">
                                            <div className="order-total">
                                                <span>Total Amount</span>
                                                <strong>
                                                    {formatPrice(
                                                        order.grandTotal ??
                                                        order.totalAmount ??
                                                        order.amount
                                                    )}
                                                </strong>
                                            </div>

                                            <div className="order-actions">
                                                {canTrack(order) && (
                                                    <Link
                                                        to={`/track-order/${order._id}`}
                                                        className="track-order-btn"
                                                    >
                                                        📍 View Order Tracking
                                                    </Link>
                                                )}

                                                {order.orderType === "pickup" && (
                                                    <span className="pickup-note">
                                                        🏪 Restaurant pickup
                                                    </span>
                                                )}

                                                {order.orderStatus === "delivered" && (
                                                    <span className="completed-note">
                                                        ✓ Delivered successfully
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>
            </main>

            <footer className="orders-footer">
                Made with 💚 by BitesToSave
            </footer>
        </div>
    );
}

export default MyOrders;