import {
    useCallback,
    useEffect,
    useRef,
    useState
} from "react";
import "./AdminOrders.css";

const API_URL = "http://localhost:5000/api";

const ORDER_STATUS_OPTIONS = [
    { value: "all", label: "All Order Statuses" },
    { value: "pending", label: "Pending" },
    { value: "confirmed", label: "Confirmed" },
    { value: "preparing", label: "Preparing" },
    { value: "ready", label: "Ready" },
    { value: "picked_up", label: "Picked Up" },
    { value: "out_for_delivery", label: "Out for Delivery" },
    { value: "delivered", label: "Delivered" },
    { value: "collected", label: "Collected" },
    { value: "cancelled", label: "Cancelled" },
    { value: "expired", label: "Expired" }
];

const PAYMENT_STATUS_OPTIONS = [
    { value: "all", label: "All Payments" },
    { value: "paid", label: "Paid" },
    { value: "pending", label: "Pending" },
    { value: "failed", label: "Failed" },
    { value: "refunded", label: "Refunded" }
];

const ACTIVE_STATUSES = [
    "confirmed",
    "preparing",
    "ready",
    "picked_up",
    "out_for_delivery"
];

const COMPLETED_STATUSES = [
    "delivered",
    "collected"
];

const FOCUSABLE_ELEMENTS = [
    "button:not([disabled])",
    "a[href]",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    '[tabindex]:not([tabindex="-1"])'
].join(", ");

/* =========================================
   HELPER FUNCTIONS
========================================= */

function normalizeStatus(status) {
    return String(status || "")
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, "_");
}

function formatStatus(status) {
    const normalized = normalizeStatus(status);

    if (!normalized) return "—";

    return normalized.replace(/_/g, " ");
}

function getStatusClass(status) {
    return normalizeStatus(status).replace(/_/g, "-") || "unknown";
}

function formatCurrency(amount) {
    if (amount === null || amount === undefined || amount === "") {
        return "—";
    }

    const value = Number(amount);

    if (!Number.isFinite(value)) {
        return "—";
    }

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    }).format(value);
}

function formatDate(date) {
    if (!date) return "—";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "—";
    }

    return parsedDate.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
    });
}

function getOrderAmount(order) {
    return (
        order?.grandTotal ??
        order?.totalAmount ??
        order?.total ??
        null
    );
}

function getOrderId(order) {
    const id = order?._id ?? order?.id;

    return id ? String(id) : "";
}

function getShortOrderId(order) {
    const id = getOrderId(order);

    return id ? `#${id.slice(-7).toUpperCase()}` : "—";
}

function getFoodName(order) {
    return (
        order?.food?.foodName ||
        order?.food?.name ||
        "Food item"
    );
}

function getCustomerName(order) {
    return order?.customer?.name || "Unknown";
}

function getRestaurantName(order) {
    return order?.restaurant?.name || "Unknown";
}

function getDeliveryPartnerName(order) {
    return order?.deliveryPartner?.name || "Not assigned";
}

async function readResponse(response) {
    const rawText = await response.text();

    if (!rawText) return null;

    try {
        return JSON.parse(rawText);
    } catch {
        if (!response.ok) {
            throw new Error(
                `Unable to load orders (HTTP ${response.status}).`
            );
        }

        throw new Error(
            "The server returned an invalid response."
        );
    }
}

/* =========================================
   ADMIN ORDERS COMPONENT
========================================= */

function AdminOrders() {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [hasLoaded, setHasLoaded] = useState(false);

    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");

    const [orderStatus, setOrderStatus] = useState("all");
    const [paymentStatus, setPaymentStatus] = useState("all");

    const [selectedOrder, setSelectedOrder] = useState(null);
    const [refreshVersion, setRefreshVersion] = useState(0);

    const requestVersionRef = useRef(0);
    const modalRef = useRef(null);
    const modalCloseRef = useRef(null);
    const previousFocusRef = useRef(null);

    /* =========================================
       SEARCH DEBOUNCE
    ========================================= */

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(search.trim());
        }, 400);

        return () => clearTimeout(timer);
    }, [search]);

    /* =========================================
       FETCH ORDERS
    ========================================= */

    useEffect(() => {
        const controller = new AbortController();
        const requestVersion = ++requestVersionRef.current;

        async function fetchOrders() {
            try {
                setLoading(true);
                setError("");

                const token = localStorage.getItem("token");

                if (!token) {
                    throw new Error(
                        "Your session is unavailable. Please log in again."
                    );
                }

                const params = new URLSearchParams();

                if (orderStatus !== "all") {
                    params.set("orderStatus", orderStatus);
                }

                if (paymentStatus !== "all") {
                    params.set("paymentStatus", paymentStatus);
                }

                if (debouncedSearch) {
                    params.set("search", debouncedSearch);
                }

                const query = params.toString();

                const response = await fetch(
                    `${API_URL}/admin/orders${query ? `?${query}` : ""}`,
                    {
                        method: "GET",
                        headers: {
                            Authorization: `Bearer ${token}`
                        },
                        signal: controller.signal
                    }
                );

                const data = await readResponse(response);

                if (!response.ok) {
                    throw new Error(
                        data?.message ||
                        `Failed to fetch orders (HTTP ${response.status}).`
                    );
                }

                if (!Array.isArray(data?.orders)) {
                    throw new Error(
                        "The server did not return a valid orders list."
                    );
                }

                if (
                    controller.signal.aborted ||
                    requestVersion !== requestVersionRef.current
                ) {
                    return;
                }

                setOrders(data.orders);
                setHasLoaded(true);
            } catch (err) {
                if (
                    controller.signal.aborted ||
                    err?.name === "AbortError" ||
                    requestVersion !== requestVersionRef.current
                ) {
                    return;
                }

                setError(
                    err?.message ||
                    "Something went wrong while loading orders."
                );
            } finally {
                if (
                    !controller.signal.aborted &&
                    requestVersion === requestVersionRef.current
                ) {
                    setLoading(false);
                }
            }
        }

        fetchOrders();

        return () => controller.abort();
    }, [
        orderStatus,
        paymentStatus,
        debouncedSearch,
        refreshVersion
    ]);

    /* =========================================
       REFRESH AND FILTERS
    ========================================= */

    const refreshOrders = useCallback(() => {
        setRefreshVersion((previous) => previous + 1);
    }, []);

    function clearFilters() {
        setSearch("");
        setDebouncedSearch("");
        setOrderStatus("all");
        setPaymentStatus("all");
    }

    const hasActiveFilters =
        Boolean(search.trim()) ||
        orderStatus !== "all" ||
        paymentStatus !== "all";

    /* =========================================
       MODAL ACCESSIBILITY
    ========================================= */

    const openOrderDetails = useCallback((order) => {
        previousFocusRef.current = document.activeElement;
        setSelectedOrder(order);
    }, []);

    const closeOrderDetails = useCallback(() => {
        setSelectedOrder(null);
    }, []);

    useEffect(() => {
        if (!selectedOrder) return;

        const modal = modalRef.current;

        if (!modal) return;

        const previousBodyOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";

        modalCloseRef.current?.focus();

        function handleKeyDown(event) {
            if (event.key === "Escape") {
                event.preventDefault();
                closeOrderDetails();
                return;
            }

            if (event.key !== "Tab") return;

            const focusableElements = Array.from(
                modal.querySelectorAll(FOCUSABLE_ELEMENTS)
            );

            if (!focusableElements.length) {
                event.preventDefault();
                return;
            }

            const firstElement = focusableElements[0];
            const lastElement =
                focusableElements[focusableElements.length - 1];

            if (
                event.shiftKey &&
                document.activeElement === firstElement
            ) {
                event.preventDefault();
                lastElement.focus();
            } else if (
                !event.shiftKey &&
                document.activeElement === lastElement
            ) {
                event.preventDefault();
                firstElement.focus();
            }
        }

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.body.style.overflow = previousBodyOverflow;

            document.removeEventListener(
                "keydown",
                handleKeyDown
            );

            const previousFocus = previousFocusRef.current;

            if (previousFocus?.isConnected) {
                previousFocus.focus();
            }
        };
    }, [selectedOrder, closeOrderDetails]);

    /* =========================================
       ORDER STATISTICS
    ========================================= */

    const paidOrders = orders.filter(
        (order) =>
            normalizeStatus(order.paymentStatus) === "paid"
    ).length;

    const pendingOrders = orders.filter(
        (order) =>
            ACTIVE_STATUSES.includes(
                normalizeStatus(order.orderStatus)
            )
    ).length;

    const completedOrders = orders.filter(
        (order) =>
            COMPLETED_STATUSES.includes(
                normalizeStatus(order.orderStatus)
            )
    ).length;

    const displayCount = (value) =>
        hasLoaded ? value : "—";

    /* =========================================
       RENDER
    ========================================= */

    return (
        <div className="admin-orders-page">

            {/* PAGE HEADER */}

            <div className="admin-orders-header">
                <div className="admin-orders-heading-content">
                    <span className="admin-orders-eyebrow">
                        PLATFORM MANAGEMENT
                    </span>

                    <h1>Order Management</h1>

                    <p>
                        Track customer purchases, payments and delivery
                        progress across BitesToSave.
                    </p>
                </div>

                <button
                    type="button"
                    className="admin-orders-refresh"
                    onClick={refreshOrders}
                    disabled={loading}
                    aria-label="Refresh orders"
                >
                    <span aria-hidden="true">↻</span>
                    {loading ? "Refreshing..." : "Refresh Orders"}
                </button>
            </div>

            {/* STATISTICS */}

            <div
                className="admin-orders-stats"
                aria-label="Order statistics"
                aria-busy={loading}
            >
                <div className="admin-order-stat">
                    <div className="admin-order-stat-top">
                        <span>Total Orders</span>
                        <div
                            className="admin-order-stat-icon"
                            aria-hidden="true"
                        >
                            📦
                        </div>
                    </div>

                    <strong>{displayCount(orders.length)}</strong>
                    <small>Orders matching current filters</small>
                </div>

                <div className="admin-order-stat">
                    <div className="admin-order-stat-top">
                        <span>Paid Orders</span>
                        <div
                            className="admin-order-stat-icon"
                            aria-hidden="true"
                        >
                            ✓
                        </div>
                    </div>

                    <strong>{displayCount(paidOrders)}</strong>
                    <small>Successfully paid matching orders</small>
                </div>

                <div className="admin-order-stat">
                    <div className="admin-order-stat-top">
                        <span>In Progress</span>
                        <div
                            className="admin-order-stat-icon"
                            aria-hidden="true"
                        >
                            ⏳
                        </div>
                    </div>

                    <strong>{displayCount(pendingOrders)}</strong>
                    <small>Active preparation and delivery</small>
                </div>

                <div className="admin-order-stat">
                    <div className="admin-order-stat-top">
                        <span>Completed</span>
                        <div
                            className="admin-order-stat-icon"
                            aria-hidden="true"
                        >
                            🚚
                        </div>
                    </div>

                    <strong>{displayCount(completedOrders)}</strong>
                    <small>Delivered or collected orders</small>
                </div>
            </div>

            {/* ORDERS PANEL */}

            <div className="admin-orders-panel">

                <div className="admin-orders-panel-header">
                    <div>
                        <span className="admin-orders-section-label">
                            TRANSACTION OVERVIEW
                        </span>

                        <h2>All Orders</h2>

                        <p>
                            Search and monitor platform transactions.
                        </p>
                    </div>

                    <span
                        className="admin-orders-count"
                        aria-live="polite"
                    >
                        {displayCount(orders.length)} Orders
                    </span>
                </div>

                {/* FILTERS */}

                <div className="admin-orders-toolbar">

                    <div className="admin-orders-search">
                        <span aria-hidden="true">⌕</span>

                        <input
                            type="search"
                            aria-label="Search orders"
                            placeholder="Search order, customer, restaurant or food..."
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    <select
                        aria-label="Filter by order status"
                        value={orderStatus}
                        onChange={(event) =>
                            setOrderStatus(event.target.value)
                        }
                    >
                        {ORDER_STATUS_OPTIONS.map((option) => (
                            <option
                                key={option.value}
                                value={option.value}
                            >
                                {option.label}
                            </option>
                        ))}
                    </select>

                    <select
                        aria-label="Filter by payment status"
                        value={paymentStatus}
                        onChange={(event) =>
                            setPaymentStatus(event.target.value)
                        }
                    >
                        {PAYMENT_STATUS_OPTIONS.map((option) => (
                            <option
                                key={option.value}
                                value={option.value}
                            >
                                {option.label}
                            </option>
                        ))}
                    </select>

                    {hasActiveFilters && (
                        <button
                            type="button"
                            className="admin-orders-clear"
                            onClick={clearFilters}
                        >
                            Clear Filters
                        </button>
                    )}
                </div>

                {/* LOADING */}

                {loading && (
                    <div
                        className="admin-orders-message"
                        role="status"
                    >
                        <span aria-hidden="true">⏳</span>
                        <h3>Loading orders</h3>
                        <p>
                            Please wait while we retrieve order information.
                        </p>
                    </div>
                )}

                {/* ERROR */}

                {!loading && error && (
                    <div
                        className="admin-orders-message admin-orders-error"
                        role="alert"
                    >
                        <span aria-hidden="true">⚠</span>

                        <h3>Unable to load orders</h3>

                        <p>{error}</p>

                        <button
                            type="button"
                            className="admin-orders-retry"
                            onClick={refreshOrders}
                        >
                            Try Again
                        </button>
                    </div>
                )}

                {/* EMPTY STATE */}

                {!loading &&
                    !error &&
                    hasLoaded &&
                    orders.length === 0 && (
                        <div className="admin-orders-message">
                            <span aria-hidden="true">📦</span>

                            <h3>No orders found</h3>

                            <p>
                                {hasActiveFilters
                                    ? "No orders match your current search or filters."
                                    : "New customer orders will appear here."}
                            </p>

                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    className="admin-orders-clear"
                                    onClick={clearFilters}
                                >
                                    Clear Filters
                                </button>
                            )}
                        </div>
                    )}

                {/* ORDERS TABLE */}

                {!loading &&
                    !error &&
                    orders.length > 0 && (
                        <div className="admin-orders-table-wrap">
                            <table className="admin-orders-table">
                                <thead>
                                    <tr>
                                        <th scope="col">Order ID</th>
                                        <th scope="col">Customer</th>
                                        <th scope="col">Food Item</th>
                                        <th scope="col">Restaurant</th>
                                        <th scope="col">Amount</th>
                                        <th scope="col">Payment</th>
                                        <th scope="col">Order Status</th>
                                        <th scope="col">Delivery Partner</th>
                                        <th scope="col">Action</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {orders.map((order, index) => {
                                        const orderId = getOrderId(order);

                                        return (
                                            <tr key={orderId || index}>
                                                <td>
                                                    <strong
                                                        className="admin-order-id"
                                                        title={orderId}
                                                    >
                                                        {getShortOrderId(order)}
                                                    </strong>
                                                </td>

                                                <td>
                                                    <div className="admin-order-person">
                                                        <strong>
                                                            {getCustomerName(order)}
                                                        </strong>

                                                        <small>
                                                            {order.customer?.email || "—"}
                                                        </small>
                                                    </div>
                                                </td>

                                                <td>
                                                    <strong className="admin-order-food">
                                                        {getFoodName(order)}
                                                    </strong>
                                                </td>

                                                <td>
                                                    {getRestaurantName(order)}
                                                </td>

                                                <td>
                                                    <strong className="admin-order-amount">
                                                        {formatCurrency(
                                                            getOrderAmount(order)
                                                        )}
                                                    </strong>
                                                </td>

                                                <td>
                                                    <span
                                                        className={`admin-order-badge ${getStatusClass(order.paymentStatus)}`}
                                                    >
                                                        {formatStatus(
                                                            order.paymentStatus
                                                        )}
                                                    </span>

                                                    <small className="admin-order-subtext">
                                                        {order.paymentMethod || "—"}
                                                    </small>
                                                </td>

                                                <td>
                                                    <span
                                                        className={`admin-order-badge ${getStatusClass(order.orderStatus)}`}
                                                    >
                                                        {formatStatus(
                                                            order.orderStatus
                                                        )}
                                                    </span>
                                                </td>

                                                <td>
                                                    <div className="admin-order-person">
                                                        <strong>
                                                            {getDeliveryPartnerName(order)}
                                                        </strong>

                                                        <small>
                                                            {formatStatus(
                                                                order.deliveryAssignmentStatus
                                                            )}
                                                        </small>
                                                    </div>
                                                </td>

                                                <td>
                                                    <button
                                                        type="button"
                                                        className="admin-order-view"
                                                        onClick={() =>
                                                            openOrderDetails(order)
                                                        }
                                                        aria-label={`View details for order ${orderId || "unknown"}`}
                                                    >
                                                        View Details
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                {/* PANEL FOOTER */}

                {!loading && !error && hasLoaded && (
                    <div className="admin-orders-footer">
                        <span>
                            Showing <strong>{orders.length}</strong> order(s)
                        </span>

                        <span>BitesToSave Admin Panel</span>
                    </div>
                )}
            </div>

            {/* ORDER DETAILS MODAL */}

            {selectedOrder && (
                <div
                    className="admin-order-modal-overlay"
                    onClick={(event) => {
                        if (event.target === event.currentTarget) {
                            closeOrderDetails();
                        }
                    }}
                >
                    <div
                        ref={modalRef}
                        className="admin-order-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="admin-order-modal-title"
                        aria-describedby="admin-order-modal-description"
                    >
                        <div className="admin-order-modal-header">
                            <div>
                                <span>TRANSACTION DETAILS</span>

                                <h2 id="admin-order-modal-title">
                                    Order {getShortOrderId(selectedOrder)}
                                </h2>

                                <p id="admin-order-modal-description">
                                    Complete order information
                                </p>
                            </div>

                            <button
                                ref={modalCloseRef}
                                type="button"
                                onClick={closeOrderDetails}
                                aria-label="Close order details"
                            >
                                ×
                            </button>
                        </div>

                        <div className="admin-order-details">

                            <div>
                                <span>Customer</span>

                                <strong>
                                    {getCustomerName(selectedOrder)}
                                </strong>

                                <small>
                                    {selectedOrder.customer?.email || "—"}
                                </small>
                            </div>

                            <div>
                                <span>Food Item</span>

                                <strong>
                                    {getFoodName(selectedOrder)}
                                </strong>
                            </div>

                            <div>
                                <span>Restaurant</span>

                                <strong>
                                    {getRestaurantName(selectedOrder)}
                                </strong>
                            </div>

                            <div>
                                <span>Delivery Partner</span>

                                <strong>
                                    {getDeliveryPartnerName(selectedOrder)}
                                </strong>
                            </div>

                            <div>
                                <span>Order Status</span>

                                <strong>
                                    {formatStatus(selectedOrder.orderStatus)}
                                </strong>
                            </div>

                            <div>
                                <span>Delivery Assignment</span>

                                <strong>
                                    {formatStatus(
                                        selectedOrder.deliveryAssignmentStatus
                                    )}
                                </strong>
                            </div>

                            <div>
                                <span>Payment Status</span>

                                <strong>
                                    {formatStatus(selectedOrder.paymentStatus)}
                                </strong>
                            </div>

                            <div>
                                <span>Payment Method</span>

                                <strong>
                                    {selectedOrder.paymentMethod || "—"}
                                </strong>
                            </div>

                            <div>
                                <span>Order Amount</span>

                                <strong className="admin-order-total">
                                    {formatCurrency(
                                        getOrderAmount(selectedOrder)
                                    )}
                                </strong>
                            </div>

                            <div>
                                <span>Order Date</span>

                                <strong>
                                    {formatDate(selectedOrder.createdAt)}
                                </strong>
                            </div>

                        </div>

                        <button
                            type="button"
                            className="admin-order-modal-close"
                            onClick={closeOrderDetails}
                        >
                            Close Details
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

export default AdminOrders;