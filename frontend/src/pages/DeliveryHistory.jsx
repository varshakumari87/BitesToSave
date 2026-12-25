
import {
    useCallback,
    useEffect,
    useMemo,
    useState
} from "react";

import { Link, useNavigate } from "react-router-dom";
import "./DeliveryHistory.css";

const API_URL = "http://localhost:5000/api";
const BACKEND_URL = "http://localhost:5000";

// ========================================
// HELPER FUNCTIONS
// ========================================

function getFoodImageUrl(imageUrl) {
    if (!imageUrl) return "";

    if (
        imageUrl.startsWith("http://") ||
        imageUrl.startsWith("https://")
    ) {
        return imageUrl;
    }

    return `${BACKEND_URL}/${imageUrl.replace(/^\/+/, "")}`;
}

function getOrderId(order) {
    return String(order?._id || order?.id || "");
}

function getFoodName(order) {
    return (
        order?.food?.foodName ||
        order?.foodName ||
        "Food delivery"
    );
}

function getRestaurantName(order) {
    return (
        order?.restaurant?.name ||
        order?.restaurant?.restaurantName ||
        "Restaurant unavailable"
    );
}

function getCustomerName(order) {
    return (
        order?.customer?.name ||
        order?.customer?.fullName ||
        order?.deliveryAddress?.fullName ||
        "Customer unavailable"
    );
}

function getDeliveryDate(order) {
    const value =
        order?.deliveredAt ||
        order?.updatedAt ||
        order?.createdAt;

    if (!value) return null;

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? null
        : date;
}

function formatDate(value) {
    if (!value) return "Date unavailable";

    const date =
        value instanceof Date
            ? value
            : new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    }).format(date);
}

function formatDateTime(value) {
    if (!value) return "Date unavailable";

    const date =
        value instanceof Date
            ? value
            : new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return new Intl.DateTimeFormat("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    }).format(date);
}

function formatCurrency(value) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return "Not available";
    }

    const amount = Number(value);

    if (!Number.isFinite(amount)) {
        return "Not available";
    }

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
    }).format(amount);
}

function isCompletedDelivery(order) {
    return (
        order?.orderStatus === "delivered" ||
        order?.deliveryAssignmentStatus === "completed"
    );
}

function isWithinDateFilter(date, filter) {
    if (filter === "all") return true;
    if (!date) return false;

    const now = new Date();

    if (filter === "week") {
        const startOfWeek = new Date(now);

        startOfWeek.setHours(0, 0, 0, 0);

        const day = startOfWeek.getDay();
        const difference = (day + 6) % 7;

        startOfWeek.setDate(
            startOfWeek.getDate() - difference
        );

        return date >= startOfWeek && date <= now;
    }

    if (filter === "month") {
        const startOfMonth = new Date(
            now.getFullYear(),
            now.getMonth(),
            1
        );

        return date >= startOfMonth && date <= now;
    }

    return true;
}

function getDeliveryAddress(order) {
    const address =
        order?.deliveryAddress ||
        order?.address;

    if (!address) {
        return "Delivery address not available";
    }

    if (typeof address === "string") {
        return address;
    }

    const parts = [
        address.houseNumber,
        address.street,
        address.addressLine,
        address.landmark,
        address.city,
        address.state,
        address.postalCode || address.pincode
    ].filter(Boolean);

    return parts.length
        ? parts.join(", ")
        : "Delivery address not available";
}

// ========================================
// FOOD IMAGE
// ========================================

function FoodImage({ order }) {
    const imageUrl = getFoodImageUrl(
        order?.food?.imageUrl ||
        order?.imageUrl
    );

    const [imageFailed, setImageFailed] = useState(false);

    useEffect(() => {
        setImageFailed(false);
    }, [imageUrl]);

    if (!imageUrl || imageFailed) {
        return (
            <div className="dh-food-placeholder">
                <span>🍱</span>
            </div>
        );
    }

    return (
        <img
            className="dh-food-image"
            src={imageUrl}
            alt={getFoodName(order)}
            loading="lazy"
            onError={() => setImageFailed(true)}
        />
    );
}

// ========================================
// DELIVERY CARD
// ========================================

function DeliveryCard({ order, expanded, onToggle }) {
    const orderId = getOrderId(order);
    const deliveryDate = getDeliveryDate(order);

    return (
        <article className="dh-delivery-card">

            <div className="dh-delivery-main">

                <FoodImage order={order} />

                <div className="dh-delivery-info">

                    <h3>{getFoodName(order)}</h3>

                    <p className="dh-restaurant-name">
                        {getRestaurantName(order)}
                    </p>

                    <p className="dh-delivery-date">
                        {formatDateTime(deliveryDate)}
                    </p>

                    <span className="dh-order-id">
                        Order #{orderId.slice(-8).toUpperCase()}
                    </span>

                </div>

                <div className="dh-delivery-actions">

                    <span className="dh-status-badge">
                        <span>✓</span>
                        Delivered
                    </span>

                    <button
                        type="button"
                        className="dh-details-button"
                        onClick={onToggle}
                        aria-expanded={expanded}
                    >
                        {expanded
                            ? "Hide details"
                            : "View details"}

                        <span
                            className={
                                expanded
                                    ? "dh-chevron open"
                                    : "dh-chevron"
                            }
                        >
                            ⌄
                        </span>
                    </button>

                </div>

            </div>

            {expanded && (
                <div className="dh-expanded-details">

                    <div className="dh-details-grid">

                        <div className="dh-detail-item">
                            <span>Full order ID</span>
                            <strong>{orderId}</strong>
                        </div>

                        <div className="dh-detail-item">
                            <span>Customer</span>
                            <strong>{getCustomerName(order)}</strong>
                        </div>

                        <div className="dh-detail-item">
                            <span>Customer email</span>
                            <strong>
                                {order?.customer?.email || "Not available"}
                            </strong>
                        </div>

                        <div className="dh-detail-item">
                            <span>Restaurant</span>
                            <strong>{getRestaurantName(order)}</strong>
                        </div>

                        <div className="dh-detail-item">
                            <span>Restaurant email</span>
                            <strong>
                                {order?.restaurant?.email || "Not available"}
                            </strong>
                        </div>

                        <div className="dh-detail-item">
                            <span>Quantity</span>
                            <strong>
                                {order?.quantity ?? "Not available"}
                            </strong>
                        </div>

                        <div className="dh-detail-item">
                            <span>Delivery completed</span>
                            <strong>{formatDateTime(deliveryDate)}</strong>
                        </div>

                        <div className="dh-detail-item">
                            <span>Customer order total</span>
                            <strong>
                                {formatCurrency(order?.grandTotal)}
                            </strong>
                        </div>

                        <div className="dh-detail-item">
                            <span>Delivery fee</span>
                            <strong>
                                {formatCurrency(order?.deliveryFee)}
                            </strong>
                        </div>

                        <div className="dh-detail-item dh-address-detail">
                            <span>Delivery address</span>
                            <strong>{getDeliveryAddress(order)}</strong>
                        </div>

                    </div>

                </div>
            )}

        </article>
    );
}

// ========================================
// DELIVERY HISTORY PAGE
// ========================================

function DeliveryHistory() {
    const navigate = useNavigate();

    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");

    const [search, setSearch] = useState("");
    const [dateFilter, setDateFilter] = useState("all");
    const [expandedId, setExpandedId] = useState(null);

    // ========================================
    // FETCH DELIVERY HISTORY
    // ========================================

    const fetchDeliveryHistory = useCallback(
        async (manualRefresh = false, signal) => {
            const token = localStorage.getItem("token");

            if (!token) {
                navigate("/login", { replace: true });
                return;
            }

            try {
                if (manualRefresh) {
                    setRefreshing(true);
                } else {
                    setLoading(true);
                }

                setError("");

                const response = await fetch(
                    `${API_URL}/delivery-partners/my-deliveries`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        },
                        signal
                    }
                );

                const data = await response
                    .json()
                    .catch(() => ({}));

                if (response.status === 401) {
                    localStorage.removeItem("token");
                    localStorage.removeItem("user");

                    navigate("/login", { replace: true });
                    return;
                }

                if (!response.ok) {
                    throw new Error(
                        data.message ||
                        "Failed to load delivery history."
                    );
                }

                const allOrders = Array.isArray(data)
                    ? data
                    : Array.isArray(data.orders)
                        ? data.orders
                        : Array.isArray(data.deliveries)
                            ? data.deliveries
                            : [];

                const completedOrders = allOrders
                    .filter(isCompletedDelivery)
                    .sort((a, b) => {
                        const dateA =
                            getDeliveryDate(a)?.getTime() || 0;

                        const dateB =
                            getDeliveryDate(b)?.getTime() || 0;

                        return dateB - dateA;
                    });

                setOrders(completedOrders);

            } catch (err) {
                if (err.name !== "AbortError") {
                    setError(
                        err.message ||
                        "Something went wrong."
                    );
                }
            } finally {
                if (!signal?.aborted) {
                    setLoading(false);
                    setRefreshing(false);
                }
            }
        },
        [navigate]
    );

    // ========================================
    // INITIAL FETCH AND CLEANUP
    // ========================================

    useEffect(() => {
        const controller = new AbortController();

        fetchDeliveryHistory(false, controller.signal);

        return () => controller.abort();
    }, [fetchDeliveryHistory]);

    // ========================================
    // LATEST DELIVERY
    // ========================================

    const latestDelivery = useMemo(() => {
        return (
            orders
                .map(getDeliveryDate)
                .filter(Boolean)
                .sort(
                    (a, b) =>
                        b.getTime() - a.getTime()
                )[0] || null
        );
    }, [orders]);

    // ========================================
    // THIS MONTH COUNT
    // ========================================

    const thisMonthCount = useMemo(() => {
        return orders.filter((order) =>
            isWithinDateFilter(
                getDeliveryDate(order),
                "month"
            )
        ).length;
    }, [orders]);

    // ========================================
    // FILTERED ORDERS
    // ========================================

    const filteredOrders = useMemo(() => {
        const query = search.trim().toLowerCase();

        return orders.filter((order) => {
            const deliveryDate = getDeliveryDate(order);

            const matchesDate = isWithinDateFilter(
                deliveryDate,
                dateFilter
            );

            const searchableText = [
                getOrderId(order),
                getFoodName(order),
                getRestaurantName(order),
                getCustomerName(order),
                order?.customer?.email,
                order?.restaurant?.email
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            const matchesSearch =
                !query || searchableText.includes(query);

            return matchesDate && matchesSearch;
        });
    }, [orders, search, dateFilter]);

    // ========================================
    // UI HANDLERS
    // ========================================

    function toggleDetails(orderId) {
        setExpandedId((previous) =>
            previous === orderId ? null : orderId
        );
    }

    function clearFilters() {
        setSearch("");
        setDateFilter("all");
    }

    // ========================================
    // UI
    // ========================================

    return (
        <div className="delivery-history-page">

            <div className="dh-container">

                {/* BREADCRUMB */}

                <div className="dh-breadcrumb">
                    <Link to="/delivery-dashboard">
                        Delivery Dashboard
                    </Link>

                    <span> / </span>

                    <span>History</span>
                </div>

                {/* HEADER */}

                <header className="dh-header">

                    <div>
                        <div className="dh-heading-label">
                            <span>📦</span>
                            YOUR DELIVERY JOURNEY
                        </div>

                        <h1>Delivery History</h1>

                        <p>
                            Every successful delivery makes a difference.
                            Track your completed deliveries here.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="dh-refresh-button"
                        disabled={refreshing || loading}
                        onClick={() => fetchDeliveryHistory(true)}
                    >
                        <span
                            className={
                                refreshing
                                    ? "dh-refresh-icon spinning"
                                    : "dh-refresh-icon"
                            }
                        >
                            ↻
                        </span>

                        {refreshing ? "Refreshing..." : "Refresh"}
                    </button>

                </header>

                {/* ERROR */}

                {error && (
                    <div
                        className="dh-error-message"
                        role="alert"
                    >
                        <span>⚠</span>

                        <div>
                            <strong>
                                Unable to load delivery history
                            </strong>

                            <p>{error}</p>
                        </div>

                        <button
                            type="button"
                            onClick={() => fetchDeliveryHistory(true)}
                            disabled={refreshing}
                        >
                            Retry
                        </button>
                    </div>
                )}

                {/* STATISTICS */}

                <section className="dh-stats-grid">

                    <div className="dh-stat-card dh-stat-green">
                        <div className="dh-stat-icon">✓</div>

                        <div>
                            <p>Completed deliveries</p>

                            <h2>
                                {loading ? "—" : orders.length}
                            </h2>

                            <span>
                                Total successful deliveries
                            </span>
                        </div>
                    </div>

                    <div className="dh-stat-card dh-stat-blue">
                        <div className="dh-stat-icon">▦</div>

                        <div>
                            <p>This month</p>

                            <h2>
                                {loading ? "—" : thisMonthCount}
                            </h2>

                            <span>
                                Completed this calendar month
                            </span>
                        </div>
                    </div>

                    <div className="dh-stat-card dh-stat-orange">
                        <div className="dh-stat-icon">◷</div>

                        <div>
                            <p>Latest delivery</p>

                            <h2 className="dh-latest-date">
                                {loading
                                    ? "—"
                                    : latestDelivery
                                        ? formatDate(latestDelivery)
                                        : "No deliveries yet"}
                            </h2>

                            <span>
                                Most recent completed delivery
                            </span>
                        </div>
                    </div>

                </section>

                {/* HISTORY SECTION */}

                <section className="dh-history-section">

                    <div className="dh-section-header">

                        <div>
                            <h2>Completed deliveries</h2>

                            <p>
                                Browse and search your successful deliveries.
                            </p>
                        </div>

                        {!loading && !error && (
                            <span className="dh-result-count">
                                {filteredOrders.length}{" "}
                                {filteredOrders.length === 1
                                    ? "delivery"
                                    : "deliveries"}
                            </span>
                        )}

                    </div>

                    {/* SEARCH AND FILTERS */}

                    <div className="dh-toolbar">

                        <div className="dh-search-wrapper">
                            <span className="dh-search-icon">⌕</span>

                            <input
                                type="search"
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                                placeholder="Search food, restaurant, customer or order ID..."
                                aria-label="Search deliveries"
                            />
                        </div>

                        <div className="dh-filter-group">

                            {[
                                ["all", "All completed"],
                                ["week", "This week"],
                                ["month", "This month"]
                            ].map(([value, label]) => (
                                <button
                                    type="button"
                                    key={value}
                                    className={
                                        dateFilter === value
                                            ? "dh-filter active"
                                            : "dh-filter"
                                    }
                                    onClick={() => setDateFilter(value)}
                                    aria-pressed={dateFilter === value}
                                >
                                    {label}
                                </button>
                            ))}

                        </div>

                    </div>

                    {/* LOADING */}

                    {loading && (
                        <div className="dh-loading-state">
                            <div className="dh-spinner" />

                            <p>
                                Loading your delivery history...
                            </p>
                        </div>
                    )}

                    {/* DELIVERY LIST */}

                    {!loading &&
                        !error &&
                        filteredOrders.length > 0 && (
                            <div className="dh-delivery-list">

                                {filteredOrders.map((order) => {
                                    const orderId = getOrderId(order);

                                    return (
                                        <DeliveryCard
                                            key={orderId}
                                            order={order}
                                            expanded={expandedId === orderId}
                                            onToggle={() =>
                                                toggleDetails(orderId)
                                            }
                                        />
                                    );
                                })}

                            </div>
                        )}

                    {/* EMPTY STATE */}

                    {!loading &&
                        !error &&
                        filteredOrders.length === 0 && (
                            <div className="dh-empty-state">

                                <div className="dh-empty-icon">
                                    {orders.length === 0 ? "📦" : "⌕"}
                                </div>

                                <h3>
                                    {orders.length === 0
                                        ? "No completed deliveries yet"
                                        : "No matching deliveries"}
                                </h3>

                                <p>
                                    {orders.length === 0
                                        ? "Once you successfully complete a delivery, it will appear here."
                                        : "Try a different search or change your date filters."}
                                </p>

                                {orders.length === 0 ? (
                                    <Link
                                        to="/delivery-dashboard"
                                        className="dh-primary-button"
                                    >
                                        Go to dashboard
                                    </Link>
                                ) : (
                                    <button
                                        type="button"
                                        className="dh-primary-button"
                                        onClick={clearFilters}
                                    >
                                        Clear filters
                                    </button>
                                )}

                            </div>
                        )}

                </section>

                {/* FOOTER */}

                <div className="dh-footer">
                    <p>
                        🌱 Every successful delivery helps good food reach people.
                    </p>

                    <Link to="/delivery-dashboard">
                        ← Back to dashboard
                    </Link>
                </div>

            </div>
        </div>
    );
}

export default DeliveryHistory;
