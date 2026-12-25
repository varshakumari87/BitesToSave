
import { useState, useEffect, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./DeliveryPartnerDashboard.css";

const API_URL = "http://localhost:5000/api";

// ========================================
// HELPER FUNCTIONS
// ========================================

const getId = (order) => order?._id || order?.id;

const orderStatus = (order) => order?.orderStatus || "unknown";

const assignmentStatus = (order) =>
    order?.deliveryAssignmentStatus || "unknown";

const isCompleted = (order) =>
    ["delivered", "completed"].includes(orderStatus(order)) ||
    assignmentStatus(order) === "completed";

const isPending = (order) =>
    assignmentStatus(order) === "assigned" && !isCompleted(order);

const isActive = (order) =>
    assignmentStatus(order) === "accepted" && !isCompleted(order);

const formatStatus = (value) =>
    String(value || "unknown")
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());

// ========================================
// DELIVERY PARTNER DASHBOARD
// ========================================

function DeliveryPartnerDashboard() {
    const navigate = useNavigate();

    // ========================================
    // STATE
    // ========================================

    const [user] = useState(() => {
        try {
            return JSON.parse(localStorage.getItem("user") || "null");
        } catch {
            return null;
        }
    });

    const [deliveries, setDeliveries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [actionLoading, setActionLoading] = useState("");

    const [isAvailable, setIsAvailable] = useState(
        user?.isAvailable ?? false
    );

    const [locationStatus, setLocationStatus] = useState(
        "Location sharing is currently inactive."
    );

    const [filter, setFilter] = useState("all");

    const requestSequence = useRef(0);
    const token = localStorage.getItem("token");

    // ========================================
    // LOGOUT
    // ========================================

    const logout = useCallback(
        (expired = false) => {
            localStorage.removeItem("token");
            localStorage.removeItem("user");

            navigate(expired ? "/login" : "/", {
                replace: true
            });
        },
        [navigate]
    );

    // ========================================
    // API REQUEST HELPER
    // ========================================

    const apiRequest = useCallback(
        async (endpoint, options = {}) => {
            const response = await fetch(`${API_URL}${endpoint}`, {
                ...options,
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${localStorage.getItem("token")}`,
                    ...options.headers
                }
            });

            const data = await response.json().catch(() => ({}));

            if (response.status === 401) {
                logout(true);
                throw new Error("Session expired. Please login again.");
            }

            if (!response.ok) {
                throw new Error(data.message || "Something went wrong.");
            }

            return data;
        },
        [logout]
    );

    // ========================================
    // SAVE AVAILABILITY
    // ========================================

    const saveAvailability = useCallback((value) => {
        setIsAvailable(value);

        try {
            const stored = JSON.parse(
                localStorage.getItem("user") || "null"
            );

            if (stored) {
                localStorage.setItem(
                    "user",
                    JSON.stringify({
                        ...stored,
                        isAvailable: value
                    })
                );
            }
        } catch {
            // Keep dashboard usable if storage is malformed.
        }
    }, []);

    // ========================================
    // FETCH DELIVERIES
    // ========================================

    const fetchDeliveries = useCallback(async () => {
        const sequence = ++requestSequence.current;

        setLoading(true);
        setError("");

        try {
            const data = await apiRequest(
                "/delivery-partners/my-deliveries"
            );

            if (sequence !== requestSequence.current) return;

            const orders = Array.isArray(data)
                ? data
                : data.orders || data.deliveries || [];

            setDeliveries(orders);

            if (typeof data.isAvailable === "boolean") {
                saveAvailability(data.isAvailable);
            }
        } catch (err) {
            if (sequence === requestSequence.current) {
                setError(err.message);
            }
        } finally {
            if (sequence === requestSequence.current) {
                setLoading(false);
            }
        }
    }, [apiRequest, saveAvailability]);

    // ========================================
    // AUTHENTICATION AND APPROVAL CHECK
    // ========================================

    useEffect(() => {
        if (!token || !user) {
            navigate("/login", { replace: true });
            return;
        }

        if (user.role?.toLowerCase() !== "delivery_partner") {
            navigate("/dashboard", { replace: true });
            return;
        }

        if (
            user.deliveryPartnerStatus !== "approved" ||
            user.isBlocked === true
        ) {
            setLoading(false);
            return;
        }

        fetchDeliveries();

        return () => {
            requestSequence.current++;
        };
    }, [token, user, navigate, fetchDeliveries]);

    // ========================================
    // PERFORM DELIVERY ACTION
    // ========================================

    const performAction = async (
        key,
        endpoint,
        options,
        successMessage,
        refresh = true
    ) => {
        setActionLoading(key);
        setError("");
        setNotice("");

        try {
            await apiRequest(endpoint, options);

            setNotice(successMessage);

            if (refresh) {
                await fetchDeliveries();
            }

            return true;
        } catch (err) {
            setError(err.message);
            return false;
        } finally {
            setActionLoading("");
        }
    };

    // ========================================
    // TOGGLE ONLINE / OFFLINE
    // ========================================

    const toggleAvailability = async () => {
        if (actionLoading) return;

        const next = !isAvailable;

        const success = await performAction(
            "availability",
            "/delivery-partners/availability",
            {
                method: "PUT",
                body: JSON.stringify({
                    isAvailable: next
                })
            },
            next
                ? "You are now online."
                : "You are now offline.",
            false
        );

        if (success) {
            saveAvailability(next);
        }
    };

    // ========================================
    // ACCEPT DELIVERY
    // ========================================

    const acceptDelivery = (id) => {
        if (!id) return;

        performAction(
            id,
            `/delivery-partners/${id}/accept`,
            { method: "PUT" },
            "Delivery accepted successfully."
        );
    };

    // ========================================
    // REJECT DELIVERY
    // ========================================

    const rejectDelivery = (id) => {
        if (!id) return;

        if (
            window.confirm(
                "Are you sure you want to reject this delivery?"
            )
        ) {
            performAction(
                id,
                `/delivery-partners/${id}/reject`,
                { method: "PUT" },
                "Delivery rejected."
            );
        }
    };

    // ========================================
    // UPDATE DELIVERY STATUS
    // ========================================

    const updateDeliveryStatus = (id, status) => {
        if (!id) return;

        const messages = {
            picked_up: "Confirm that you have picked up the order?",
            out_for_delivery: "Start the delivery journey?",
            delivered: "Confirm that the order has been delivered?"
        };

        if (window.confirm(messages[status])) {
            performAction(
                id,
                `/delivery-partners/${id}/status`,
                {
                    method: "PUT",
                    body: JSON.stringify({ status })
                },
                `Order marked as ${formatStatus(status)}.`
            );
        }
    };

    // ========================================
    // LIVE GPS TRACKING
    // ========================================

    const shouldShareLocation = deliveries.some(
        (order) =>
            isActive(order) &&
            ["ready", "picked_up", "out_for_delivery"].includes(
                orderStatus(order)
            )
    );

    useEffect(() => {
        if (!shouldShareLocation) {
            setLocationStatus(
                "Location sharing is currently inactive."
            );
            return;
        }

        if (!navigator.geolocation) {
            setLocationStatus(
                "Your browser does not support location tracking."
            );
            return;
        }

        const authToken = localStorage.getItem("token");

        if (!authToken) {
            setLocationStatus("Please log in again.");
            return;
        }

        let active = true;
        let lastSentAt = 0;
        let sending = false;

        setLocationStatus("Requesting GPS permission...");

        const watchId = navigator.geolocation.watchPosition(
            async (position) => {
                if (
                    !active ||
                    sending ||
                    Date.now() - lastSentAt < 5000
                ) {
                    return;
                }

                sending = true;
                lastSentAt = Date.now();

                try {
                    const response = await fetch(
                        `${API_URL}/delivery-partners/location`,
                        {
                            method: "PUT",
                            headers: {
                                "Content-Type": "application/json",
                                Authorization: `Bearer ${authToken}`
                            },
                            body: JSON.stringify({
                                longitude: position.coords.longitude,
                                latitude: position.coords.latitude
                            })
                        }
                    );

                    const data = await response.json().catch(() => ({}));

                    if (!response.ok) {
                        throw new Error(
                            data.message ||
                            "Unable to update GPS location."
                        );
                    }

                    if (active) {
                        setLocationStatus(
                            `🟢 Location sharing active · Updated at ${new Date().toLocaleTimeString()}`
                        );
                    }
                } catch (err) {
                    if (active) {
                        setLocationStatus(
                            `GPS update failed: ${err.message}`
                        );
                    }
                } finally {
                    sending = false;
                }
            },
            (err) => {
                if (!active) return;

                const messages = {
                    1: "Location permission denied. Please allow location access.",
                    2: "Your current location is unavailable.",
                    3: "Location request timed out. Please try again."
                };

                setLocationStatus(
                    messages[err.code] ||
                    "Unable to access your location."
                );
            },
            {
                enableHighAccuracy: true,
                timeout: 15000,
                maximumAge: 5000
            }
        );

        return () => {
            active = false;
            navigator.geolocation.clearWatch(watchId);
        };
    }, [shouldShareLocation, token]);

    // ========================================
    // DELIVERY STATISTICS AND FILTERS
    // ========================================

    const pending = deliveries.filter(isPending);
    const active = deliveries.filter(isActive);
    const completed = deliveries.filter(isCompleted);

    const visible =
        filter === "pending"
            ? pending
            : filter === "active"
                ? active
                : filter === "completed"
                    ? completed
                    : deliveries;

    // ========================================
    // USER DETAILS
    // ========================================

    const displayName = user?.name || "Delivery Partner";

    const firstName = displayName.trim().split(/\s+/)[0];

    const initials = displayName
        .trim()
        .split(/\s+/)
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    // ========================================
    // GET DELIVERY ADDRESS
    // ========================================

    const getAddress = (order) => {
        const address = order.deliveryAddress || order.address;

        if (typeof address === "string") {
            return address;
        }

        if (address && typeof address === "object") {
            return [
                address.fullAddress,
                address.addressLine,
                address.street,
                address.city,
                address.state,
                address.pincode
            ]
                .filter(Boolean)
                .join(", ") || "Delivery address not available";
        }

        return "Delivery address not available";
    };

    // ========================================
    // RENDER DELIVERY ACTIONS
    // ========================================

    const renderActions = (order) => {
        const id = getId(order);
        const status = orderStatus(order);
        const busy = Boolean(actionLoading);

        if (!id) return null;

        if (isCompleted(order)) {
            return (
                <div className="dp-completed-label">
                    ✓ Delivery Completed
                </div>
            );
        }

        if (isPending(order)) {
            return (
                <div className="dp-action-buttons">
                    <button
                        type="button"
                        className="dp-btn dp-accept"
                        disabled={busy}
                        onClick={() => acceptDelivery(id)}
                    >
                        {actionLoading === id
                            ? "Please wait..."
                            : "✓ Accept Delivery"}
                    </button>

                    <button
                        type="button"
                        className="dp-btn dp-reject"
                        disabled={busy}
                        onClick={() => rejectDelivery(id)}
                    >
                        Reject
                    </button>
                </div>
            );
        }

        const next = {
            ready: ["picked_up", "📦 Mark as Picked Up"],
            picked_up: ["out_for_delivery", "🛵 Start Delivery"],
            out_for_delivery: ["delivered", "✓ Mark Delivered"]
        }[status];

        if (isActive(order) && next) {
            return (
                <button
                    type="button"
                    className="dp-btn dp-primary"
                    disabled={busy}
                    onClick={() => updateDeliveryStatus(id, next[0])}
                >
                    {actionLoading === id
                        ? "Updating..."
                        : next[1]}
                </button>
            );
        }

        return (
            <p className="dp-waiting">
                {isActive(order)
                    ? "Waiting for restaurant to prepare the order."
                    : `Assignment: ${formatStatus(assignmentStatus(order))}`}
            </p>
        );
    };

    // ========================================
    // RENDER DELIVERY CARD
    // ========================================

    const renderCard = (order) => {
        const id = getId(order);

        if (!id) return null;

        return (
            <article className="dp-delivery-card" key={id}>
                <div className="dp-card-header">
                    <div>
                        <h3>
                            {order.food?.foodName || "Food Order"}
                        </h3>

                        <div className="dp-order-id">
                            Order #{String(id).slice(-8)}
                        </div>
                    </div>

                    <span className="dp-status">
                        {formatStatus(orderStatus(order))}
                    </span>
                </div>

                {[
                    [
                        "🍽️",
                        "Restaurant",
                        order.restaurant?.name ||
                        order.restaurant?.restaurantName ||
                        "Restaurant"
                    ],
                    [
                        "👤",
                        "Customer",
                        order.customer?.name ||
                        order.customer?.fullName ||
                        "Customer"
                    ],
                    [
                        "📍",
                        "Delivery Address",
                        getAddress(order)
                    ],
                    [
                        "📋",
                        "Assignment Status",
                        formatStatus(assignmentStatus(order))
                    ]
                ].map(([icon, label, value]) => (
                    <div className="dp-detail" key={label}>
                        <span className="dp-detail-icon">{icon}</span>
                        <div>
                            <small>{label}</small>
                            <strong>{value}</strong>
                        </div>
                    </div>
                ))}

                <div className="dp-payment">
                    <span>Order Amount (customer total)</span>

                    <strong>
                        {order.grandTotal != null ||
                        order.totalAmount != null
                            ? `₹${Number(
                                order.grandTotal ??
                                order.totalAmount
                            ).toFixed(2)}`
                            : "—"}
                    </strong>
                </div>

                {renderActions(order)}
            </article>
        );
    };

    // ========================================
    // APPROVAL SCREEN
    // ========================================

    if (
        user?.role?.toLowerCase() === "delivery_partner" &&
        (
            user.deliveryPartnerStatus !== "approved" ||
            user.isBlocked === true
        )
    ) {
        return (
            <div className="dp-approval-page">
                <div className="dp-approval-card">
                    <div className="dp-approval-icon">
                        {user.isBlocked ? "🚫" : "⏳"}
                    </div>

                    <span className="dp-approval-tag">
                        BITESTOSAVE DELIVERY PARTNER
                    </span>

                    <h1>
                        {user.isBlocked
                            ? "Account Restricted"
                            : user.deliveryPartnerStatus === "rejected"
                                ? "Application Not Approved"
                                : "You're Almost There!"}
                    </h1>

                    <p>
                        {user.isBlocked
                            ? "Your account is currently blocked. Please contact the administrator."
                            : user.deliveryPartnerStatus === "rejected"
                                ? "Your delivery partner application was not approved. Please contact the administrator for more information."
                                : "Your delivery partner application is awaiting admin approval. You'll be able to access your dashboard once approved."}
                    </p>

                    <button
                        type="button"
                        onClick={() => logout()}
                        className="dp-approval-button"
                    >
                        Logout
                    </button>

                    <Link to="/">
                        Return to Home
                    </Link>
                </div>
            </div>
        );
    }

    // ========================================
    // MAIN DASHBOARD UI
    // ========================================

    return (
        <div className="dp-dashboard">

            {/* SIDEBAR */}

            <aside className="dp-sidebar">
                <Link to="/" className="dp-brand">
                    <span className="dp-brand-icon">🌿</span>

                    <span>
                        <strong>BitesToSave</strong>
                        <small>Reduce Food Waste</small>
                    </span>
                </Link>

                <div className="dp-sidebar-label">
                    DELIVERY PARTNER MENU
                </div>

                <nav className="dp-sidebar-nav">
                    <Link
                        to="/delivery-dashboard"
                        className="dp-nav-link active"
                    >
                        🏠 Dashboard
                    </Link>

                    <a
                        href="#my-deliveries"
                        className="dp-nav-link"
                    >
                        📦 My Deliveries
                    </a>

                    <Link
                        to="/delivery-history"
                        className="dp-nav-link"
                    >
                        🕒 Delivery History
                    </Link>

                    <Link
                        to="/change-password"
                        className="dp-nav-link"
                    >
                        ⚙ Settings
                    </Link>
                </nav>

                <div className="dp-sidebar-bottom">
                    <div className="dp-sidebar-message">
                        <div className="dp-earth">🌍</div>

                        <h3>Every Delivery Matters!</h3>

                        <p>
                            Help good food reach the people who need it.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="dp-logout"
                        onClick={() => logout()}
                    >
                        ↪ Logout
                    </button>
                </div>
            </aside>

            {/* MAIN CONTENT */}

            <main className="dp-main">

                {/* TOPBAR */}

                <header className="dp-topbar">
                    <div>
                        <p className="dp-topbar-label">
                            BITESTOSAVE / DELIVERY PARTNER
                        </p>

                        <h2>Delivery Dashboard</h2>
                    </div>

                    <div className="dp-profile">
                        <div className="dp-avatar">
                            {initials}
                        </div>

                        <div>
                            <strong>{displayName}</strong>
                            <small>Delivery Partner</small>
                        </div>
                    </div>
                </header>

                {/* WELCOME HERO */}

                <section className="dp-hero">
                    <div>
                        <span className="dp-hero-tag">
                            DELIVER GOODNESS 💚
                        </span>

                        <h1>
                            Welcome back,
                            <br />
                            {firstName}!
                        </h1>

                        <p>
                            Your deliveries help reduce food waste
                            and bring fresh meals to customers.
                            Keep making a difference!
                        </p>

                        <div className="dp-availability">
                            <button
                                type="button"
                                onClick={toggleAvailability}
                                disabled={Boolean(actionLoading)}
                            >
                                {actionLoading === "availability"
                                    ? "Updating..."
                                    : isAvailable
                                        ? "Go Offline"
                                        : "Go Online"}
                            </button>

                            <span>
                                {isAvailable
                                    ? "🟢 You are available for deliveries"
                                    : "⚪ You are currently offline"}
                            </span>

                            <small
                                className="dp-location-status"
                                aria-live="polite"
                            >
                                {locationStatus}
                            </small>
                        </div>
                    </div>

                    <div className="dp-hero-icon">
                        🛵
                    </div>
                </section>

                {/* ERROR MESSAGE */}

                {error && (
                    <div className="dp-error" role="alert">
                        <strong>Something went wrong</strong>
                        <p>{error}</p>

                        <button
                            type="button"
                            onClick={fetchDeliveries}
                            disabled={loading}
                        >
                            Try Again
                        </button>
                    </div>
                )}

                {/* SUCCESS MESSAGE */}

                {notice && (
                    <div className="dp-success" role="status">
                        {notice}
                    </div>
                )}

                {/* DELIVERY OVERVIEW */}

                <section>
                    <div className="dp-section-heading">
                        <div>
                            <span>YOUR PERFORMANCE</span>
                            <h2>Delivery Overview</h2>
                        </div>

                        <button
                            className="dp-refresh"
                            type="button"
                            onClick={fetchDeliveries}
                            disabled={loading}
                        >
                            ↻ {loading ? "Loading..." : "Refresh"}
                        </button>
                    </div>

                    <div className="dp-stats">
                        {[
                            ["📦", "Total Deliveries", deliveries.length],
                            ["🟠", "Pending Deliveries", pending.length],
                            ["🛵", "Active Deliveries", active.length],
                            ["✅", "Completed Deliveries", completed.length]
                        ].map(([icon, label, count]) => (
                            <div className="dp-stat-card" key={label}>
                                <div className="dp-stat-icon">
                                    {icon}
                                </div>

                                <div>
                                    <p>{label}</p>
                                    <h3>{loading ? "..." : count}</h3>
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* MY DELIVERIES */}

                <section id="my-deliveries">
                    <div className="dp-section-heading">
                        <div>
                            <span>DELIVERY MANAGEMENT</span>
                            <h2>My Deliveries</h2>
                        </div>
                    </div>

                    {/* FILTERS */}

                    <div
                        className="dp-filters"
                        aria-label="Filter deliveries"
                    >
                        {[
                            ["all", "All"],
                            ["pending", "Pending"],
                            ["active", "Active"],
                            ["completed", "Completed"]
                        ].map(([key, label]) => (
                            <button
                                type="button"
                                key={key}
                                aria-pressed={filter === key}
                                className={`dp-filter${
                                    filter === key ? " active" : ""
                                }`}
                                onClick={() => setFilter(key)}
                            >
                                {label} (
                                {key === "all"
                                    ? deliveries.length
                                    : key === "pending"
                                        ? pending.length
                                        : key === "active"
                                            ? active.length
                                            : completed.length}
                                )
                            </button>
                        ))}
                    </div>

                    {/* DELIVERY LIST */}

                    <div className="dp-delivery-list">
                        {loading && !deliveries.length ? (
                            <div className="dp-empty">
                                <div className="dp-empty-icon">⏳</div>
                                <h3>Loading deliveries...</h3>
                            </div>
                        ) : !visible.length ? (
                            <div className="dp-empty">
                                <div className="dp-empty-icon">🛵</div>

                                <h3>
                                    {filter === "all"
                                        ? "No deliveries assigned yet"
                                        : `No ${filter} deliveries`}
                                </h3>

                                <p>
                                    {filter === "all"
                                        ? "New delivery assignments will appear here. Make sure you are online and available."
                                        : "Choose another filter to see more deliveries."}
                                </p>
                            </div>
                        ) : (
                            visible.map(renderCard)
                        )}
                    </div>
                </section>

                {/* FOOTER */}

                <footer className="dp-footer">
                    Made with 💚 by BitesToSave |
                    Deliver food, deliver happiness.
                </footer>

            </main>
        </div>
    );
}

export default DeliveryPartnerDashboard;
