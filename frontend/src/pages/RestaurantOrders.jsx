
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./RestaurantOrders.css";

const API_URL = "http://localhost:5000/api";

function RestaurantOrders() {
    const navigate = useNavigate();

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [updatingId, setUpdatingId] = useState("");
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const getToken = () => localStorage.getItem("token");

    const logout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login", { replace: true });
    };

    const fetchOrders = useCallback(async () => {
        const token = getToken();

        if (!token) {
            logout();
            return;
        }

        setLoading(true);
        setError("");

        try {
            const response = await fetch(`${API_URL}/restaurants/orders`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (response.status === 401) {
                logout();
                return;
            }

            if (!response.ok) {
                throw new Error(data.message || "Unable to load orders.");
            }

            const orderList = Array.isArray(data)
                ? data
                : data.orders || [];

            setOrders(orderList);
        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setLoading(false);
        }
    }, [navigate]);

    useEffect(() => {
        let user = null;

        try {
            user = JSON.parse(localStorage.getItem("user") || "null");
        } catch {
            user = null;
        }

        if (!user || user.role?.toLowerCase() !== "restaurant") {
            navigate("/login", { replace: true });
            return;
        }

        fetchOrders();
    }, [fetchOrders, navigate]);

    const updateStatus = async (orderId, status) => {
        const token = getToken();

        if (!token) {
            logout();
            return;
        }

        setUpdatingId(orderId);
        setError("");
        setSuccess("");

        try {
            const response = await fetch(
                `${API_URL}/restaurants/orders/${orderId}/status`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ status })
                }
            );

            const data = await response.json();

            if (response.status === 401) {
                logout();
                return;
            }

            if (!response.ok) {
                throw new Error(data.message || "Unable to update order.");
            }

            setSuccess(
                status === "preparing"
                    ? "Order marked as Preparing."
                    : "Order marked as Ready."
            );

            await fetchOrders();
        } catch (err) {
            setError(err.message || "Status update failed.");
        } finally {
            setUpdatingId("");
        }
    };

    const formatCurrency = (amount) =>
        `₹${Number(amount || 0).toFixed(2)}`;

    const formatDate = (date) => {
        if (!date) return "Not available";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Not available";
        }

        return parsedDate.toLocaleString("en-IN", {
            dateStyle: "medium",
            timeStyle: "short"
        });
    };

    const getStatusClass = (status) => {
        return `status-${String(status || "pending")
            .toLowerCase()
            .replaceAll("_", "-")}`;
    };

    const formatStatus = (status) =>
        String(status || "pending")
            .replaceAll("_", " ")
            .replace(/\b\w/g, (char) => char.toUpperCase());

    const getFoodName = (order) =>
        order.food?.foodName || order.foodName || "Food item";

    const getCustomerName = (order) =>
        order.customer?.name || order.customerName || "Customer";

    const getQuantity = (order) =>
        order.quantity || order.mealcount || 1;

    const getOrderAmount = (order) =>
        order.grandTotal ?? order.totalAmount ?? order.amount ?? 0;

    const getPaymentStatus = (order) =>
        order.paymentStatus || "Not available";

    const getAddress = (order) => {
        const address = order.deliveryAddress || order.address;

        if (!address) {
            return "Pickup order / Address unavailable";
        }

        if (typeof address === "string") {
            return address;
        }

        return [
            address.fullName,
            address.addressLine,
            address.address,
            address.landmark,
            address.city,
            address.state,
            address.pincode
        ].filter(Boolean).join(", ") || "Address unavailable";
    };

    const activeOrders = orders.filter((order) =>
        ["confirmed", "preparing", "ready"].includes(order.orderStatus)
    );

    const completedOrders = orders.filter((order) =>
        ["delivered", "collected"].includes(order.orderStatus)
    );

    const getNextAction = (order) => {
        if (order.orderStatus === "confirmed") {
            return {
                label: "Start Preparing",
                nextStatus: "preparing"
            };
        }

        if (order.orderStatus === "preparing") {
            return {
                label: "Mark as Ready",
                nextStatus: "ready"
            };
        }

        return null;
    };

    const renderOrderCard = (order, isCompleted = false) => {
        const action = getNextAction(order);

        return (
            <article className="order-card" key={order._id}>
                <div className="order-card-top">
                    <div className="order-title-group">
                        <span className="order-food-icon">🍽️</span>

                        <div>
                            <h3>{getFoodName(order)}</h3>
                            <span className="order-id">
                                Order ID: {order._id}
                            </span>
                        </div>
                    </div>

                    <span className={`order-status ${getStatusClass(order.orderStatus)}`}>
                        <span className="status-dot"></span>
                        {formatStatus(order.orderStatus)}
                    </span>
                </div>

                <div className="order-details-grid">
                    <div className="order-detail">
                        <span>Customer</span>
                        <strong>{getCustomerName(order)}</strong>
                    </div>

                    <div className="order-detail">
                        <span>Quantity</span>
                        <strong>{getQuantity(order)} meals</strong>
                    </div>

                    <div className="order-detail">
                        <span>Order Type</span>
                        <strong>{formatStatus(order.orderType || "Not available")}</strong>
                    </div>

                    <div className="order-detail">
                        <span>Payment Status</span>
                        <strong>{formatStatus(getPaymentStatus(order))}</strong>
                    </div>

                    <div className="order-detail order-address">
                        <span>Delivery Address</span>
                        <strong>{getAddress(order)}</strong>
                    </div>

                    <div className="order-detail">
                        <span>Delivery Partner</span>
                        <strong>{order.deliveryPartner?.name || "Not assigned"}</strong>
                    </div>

                    <div className="order-detail">
                        <span>Ordered On</span>
                        <strong>{formatDate(order.createdAt)}</strong>
                    </div>

                    <div className="order-detail">
                        <span>Delivery Status</span>
                        <strong>
                            {formatStatus(order.deliveryAssignmentStatus || "Not available")}
                        </strong>
                    </div>
                </div>

                <div className="order-card-bottom">
                    <div className="order-total-group">
                        <span>Order Total</span>
                        <strong className="order-total">
                            {formatCurrency(getOrderAmount(order))}
                        </strong>
                    </div>

                    {!isCompleted && action && (
                        <button
                            type="button"
                            className="orders-btn btn-green"
                            disabled={updatingId === order._id}
                            onClick={() =>
                                updateStatus(order._id, action.nextStatus)
                            }
                        >
                            {updatingId === order._id
                                ? "Updating..."
                                : action.label}
                            {!updatingId || updatingId !== order._id ? " →" : ""}
                        </button>
                    )}

                    {!isCompleted && order.orderStatus === "ready" && (
                        <span className="waiting-message">
                            <span>✓</span> Waiting for pickup / collection
                        </span>
                    )}
                </div>
            </article>
        );
    };

    return (
        <main className="restaurant-orders-page">
            <div className="orders-container">

                <nav className="orders-breadcrumb">
                    <Link to="/dashboard">Dashboard</Link>
                    <span>/</span>
                    <span>Restaurant Orders</span>
                </nav>

                <header className="orders-header">
                    <div className="orders-heading">
                        <span className="orders-eyebrow">
                            <span></span> RESTAURANT MANAGEMENT
                        </span>

                        <h1>Restaurant Orders</h1>

                        <p>
                            Manage incoming orders, prepare meals, and keep
                            every customer updated.
                        </p>
                    </div>

                    <div className="orders-header-actions">
                        <Link to="/dashboard" className="orders-btn btn-light">
                            ← Dashboard
                        </Link>

                        <button
                            type="button"
                            className="orders-btn btn-green"
                            onClick={fetchOrders}
                            disabled={loading}
                        >
                            <span className={loading ? "refresh-spinning" : ""}>
                                ↻
                            </span>
                            {loading ? "Loading..." : "Refresh Orders"}
                        </button>
                    </div>
                </header>

                {error && (
                    <div className="orders-message orders-error" role="alert">
                        <span>⚠️</span>
                        <p>{error}</p>
                        <button type="button" onClick={() => setError("")}>
                            ×
                        </button>
                    </div>
                )}

                {success && (
                    <div className="orders-message orders-success" role="status">
                        <span>✓</span>
                        <p>{success}</p>
                        <button type="button" onClick={() => setSuccess("")}>
                            ×
                        </button>
                    </div>
                )}

                <section className="order-summary">
                    <article className="summary-card summary-total">
                        <div className="summary-icon">📋</div>
                        <div>
                            <p>Total Orders</p>
                            <h2>{orders.length}</h2>
                            <span>All customer orders</span>
                        </div>
                    </article>

                    <article className="summary-card summary-active">
                        <div className="summary-icon">🍳</div>
                        <div>
                            <p>Active Orders</p>
                            <h2>{activeOrders.length}</h2>
                            <span>Need your attention</span>
                        </div>
                    </article>

                    <article className="summary-card summary-completed">
                        <div className="summary-icon">✓</div>
                        <div>
                            <p>Completed Orders</p>
                            <h2>{completedOrders.length}</h2>
                            <span>Successfully fulfilled</span>
                        </div>
                    </article>
                </section>

                <section className="orders-list-section">
                    <div className="orders-section-heading">
                        <div>
                            <span className="orders-section-eyebrow">
                                ORDER MANAGEMENT
                            </span>
                            <h2>Incoming & Active Orders</h2>
                            <p>Track and update your current customer orders.</p>
                        </div>

                        <span className="orders-count">
                            {activeOrders.length} active
                        </span>
                    </div>

                    {loading ? (
                        <div className="orders-loading">
                            <div className="orders-spinner"></div>
                            <p>Loading your orders...</p>
                        </div>
                    ) : activeOrders.length === 0 ? (
                        <div className="empty-orders">
                            <div className="empty-orders-icon">📦</div>
                            <h3>No active orders right now</h3>
                            <p>
                                New customer orders will appear here when
                                someone places an order.
                            </p>
                            <button
                                type="button"
                                className="orders-btn btn-light"
                                onClick={fetchOrders}
                            >
                                ↻ Check Again
                            </button>
                        </div>
                    ) : (
                        <div className="orders-list">
                            {activeOrders.map((order) => renderOrderCard(order))}
                        </div>
                    )}
                </section>

                <section className="orders-list-section completed-section">
                    <div className="orders-section-heading">
                        <div>
                            <span className="orders-section-eyebrow">
                                ORDER ARCHIVE
                            </span>
                            <h2>Completed Orders</h2>
                            <p>Your successfully delivered and collected orders.</p>
                        </div>

                        <span className="orders-count completed-count">
                            {completedOrders.length} completed
                        </span>
                    </div>

                    {loading ? (
                        <div className="orders-loading">
                            <div className="orders-spinner"></div>
                            <p>Loading completed orders...</p>
                        </div>
                    ) : completedOrders.length === 0 ? (
                        <div className="empty-orders compact-empty">
                            <div className="empty-orders-icon">🧾</div>
                            <h3>No completed orders yet</h3>
                            <p>Completed orders will be listed here.</p>
                        </div>
                    ) : (
                        <div className="orders-list">
                            {completedOrders.map((order) =>
                                renderOrderCard(order, true)
                            )}
                        </div>
                    )}
                </section>

                <footer className="orders-footer">
                    <p>Good food deserves a second chance. 💚</p>
                    <Link to="/dashboard">Back to Dashboard →</Link>
                </footer>

            </div>
        </main>
    );
}

export default RestaurantOrders;
