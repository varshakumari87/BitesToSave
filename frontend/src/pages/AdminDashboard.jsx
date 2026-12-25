import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import {
    Link,
    useNavigate,
} from "react-router-dom";

import "./AdminDashboard.css";

/* =========================================
   BITESTOSAVE — ADMIN DASHBOARD
========================================= */

const API_URL = "http://localhost:5000/api";

/* =========================================
   STATISTICS CONFIGURATION
========================================= */

const STAT_CARDS = [
    {
        key: "totalUsers",
        label: "Total Users",
        icon: "👥",
        color: "green",
    },
    {
        key: "restaurants",
        label: "Restaurants",
        icon: "🍽️",
        color: "orange",
    },
    {
        key: "ngos",
        label: "NGOs",
        icon: "🤝",
        color: "purple",
    },
    {
        key: "customers",
        label: "Customers",
        icon: "🛍️",
        color: "blue",
    },
    {
        key: "deliveryPartners",
        label: "Delivery Partners",
        icon: "🚚",
        color: "pink",
    },
    {
        key: "totalFoodListings",
        label: "Food Listings",
        icon: "🥗",
        color: "green",
    },
    {
        key: "donationListings",
        label: "Donation Listings",
        icon: "💚",
        color: "teal",
    },
    {
        key: "saleListings",
        label: "Sale Listings",
        icon: "🏷️",
        color: "orange",
    },
    {
        key: "totalOrders",
        label: "Total Orders",
        icon: "📦",
        color: "blue",
    },
    {
        key: "paidOrders",
        label: "Paid Orders",
        icon: "💳",
        color: "green",
    },
    {
        key: "totalRequests",
        label: "Donation Requests",
        icon: "📋",
        color: "purple",
    },
    {
        key: "pendingRequests",
        label: "Pending Requests",
        icon: "⏳",
        color: "orange",
    },
    {
        key: "approvedRequests",
        label: "Approved Requests",
        icon: "✅",
        color: "teal",
    },
    {
        key: "completedRequests",
        label: "Completed Requests",
        icon: "🎯",
        color: "green",
    },
    {
        key: "rejectedRequests",
        label: "Rejected Requests",
        icon: "❌",
        color: "pink",
    },
    {
        key: "pendingDeliveryPartners",
        label: "Pending Partner Approvals",
        icon: "🛵",
        color: "orange",
    },
];

/* =========================================
   UTILITY FUNCTIONS
========================================= */

function getCount(value) {
    const number = Number(value);

    return Number.isFinite(number)
        ? Math.max(0, number)
        : 0;
}

function formatNumber(value) {
    return getCount(value).toLocaleString("en-IN");
}

function getPercentage(value, total) {
    const safeValue = getCount(value);
    const safeTotal = getCount(total);

    if (safeTotal === 0) {
        return 0;
    }

    return Math.min(
        100,
        Math.round((safeValue / safeTotal) * 100)
    );
}

function formatDate(value) {
    if (!value) {
        return "Recently";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Recently";
    }

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
}

function getInitials(name = "") {
    return (
        String(name)
            .trim()
            .split(/\s+/)
            .filter(Boolean)
            .map((part) => part.charAt(0))
            .join("")
            .slice(0, 2)
            .toUpperCase() || "A"
    );
}

function getStoredUser() {
    try {
        return (
            JSON.parse(
                localStorage.getItem("user") || "{}"
            ) || {}
        );
    } catch {
        return {};
    }
}

/* =========================================
   DONUT CHART HELPER
========================================= */

function createDonutStyle(items) {
    const total = items.reduce(
        (sum, item) => sum + getCount(item.value),
        0
    );

    if (total <= 0) {
        return {
            background: "#e8eee5",
        };
    }

    let cumulative = 0;

    const segments = items.map((item) => {
        const start = (cumulative / total) * 100;

        cumulative += getCount(item.value);

        const end = (cumulative / total) * 100;

        return `${item.color} ${start}% ${end}%`;
    });

    return {
        background: `conic-gradient(${segments.join(", ")})`,
    };
}

/* =========================================
   API HELPERS
========================================= */

async function readResponse(response) {
    try {
        return await response.json();
    } catch {
        if (response.ok) {
            throw new Error(
                "Invalid response received from the server."
            );
        }

        return {};
    }
}

async function fetchAdminResource(
    endpoint,
    token,
    signal,
    fallbackMessage
) {
    const response = await fetch(
        `${API_URL}${endpoint}`,
        {
            headers: {
                Authorization: `Bearer ${token}`,
            },
            signal,
        }
    );

    if (
        response.status === 401 ||
        response.status === 403
    ) {
        const error = new Error("Session expired.");

        error.status = response.status;

        throw error;
    }

    const data = await readResponse(response);

    if (!response.ok) {
        throw new Error(
            data?.message || fallbackMessage
        );
    }

    if (
        !data ||
        typeof data !== "object" ||
        Array.isArray(data)
    ) {
        throw new Error(
            "Unexpected response received from the server."
        );
    }

    return data;
}

async function loadDashboardResource(
    endpoint,
    token,
    signal,
    fallbackMessage
) {
    try {
        const data = await fetchAdminResource(
            endpoint,
            token,
            signal,
            fallbackMessage
        );

        return {
            data,
            error: "",
        };
    } catch (error) {
        if (
            error.name === "AbortError" ||
            error.status === 401 ||
            error.status === 403
        ) {
            throw error;
        }

        return {
            data: null,
            error: error.message || fallbackMessage,
        };
    }
}

/* =========================================
   ANALYTICS BAR
========================================= */

function AnalyticsBar({
    label,
    value,
    total,
    color,
}) {
    const percentage = getPercentage(value, total);

    return (
        <div className="bt-analytics-bar-item">

            <div className="bt-analytics-bar-heading">

                <span>
                    <i
                        aria-hidden="true"
                        style={{
                            background: color,
                        }}
                    />

                    {label}
                </span>

                <strong>
                    {formatNumber(value)}
                </strong>

            </div>

            <div
                className="bt-analytics-track"
                role="progressbar"
                aria-label={label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={percentage}
                aria-valuetext={`${formatNumber(value)} of ${formatNumber(total)} (${percentage}%)`}
            >

                <div
                    className="bt-analytics-fill"
                    style={{
                        width: `${percentage}%`,
                        background: color,
                    }}
                />

            </div>

            <small>{percentage}%</small>

        </div>
    );
}

/* =========================================
   ANALYTICS CARD
========================================= */

function AnalyticsCard({
    title,
    subtitle,
    children,
}) {
    return (
        <div className="bt-analytics-card">

            <div className="bt-analytics-card-heading">
                <h3>{title}</h3>
                <p>{subtitle}</p>
            </div>

            {children}

        </div>
    );
}

/* =========================================
   ADMIN DASHBOARD
========================================= */

function AdminDashboard() {
    const navigate = useNavigate();

    /* =====================================
       STATE
    ===================================== */

    const [stats, setStats] = useState({});
    const [partners, setPartners] = useState([]);

    const [hasStats, setHasStats] = useState(false);
    const [hasPartners, setHasPartners] = useState(false);

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const [approvingId, setApprovingId] = useState("");

    const [statsError, setStatsError] = useState("");
    const [partnersError, setPartnersError] = useState("");
    const [approvalError, setApprovalError] = useState("");

    const [success, setSuccess] = useState("");

    /* =====================================
       REFS
    ===================================== */

    const approvalLock = useRef(false);

    const dashboardController = useRef(null);
    const approvalController = useRef(null);

    const requestVersion = useRef(0);
    const mountedRef = useRef(false);

    /* =====================================
       ADMIN INFORMATION
    ===================================== */

    const user = getStoredUser();

    const token = localStorage.getItem("token");

    const adminName =
        typeof user.name === "string" &&
        user.name.trim()
            ? user.name.trim()
            : "Administrator";

    const initials = getInitials(adminName);

    /* =====================================
       LOGOUT
    ===================================== */

    const logout = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        navigate("/login", {
            replace: true,
        });
    }, [navigate]);

    /* =====================================
       FETCH DASHBOARD DATA
    ===================================== */

    const fetchDashboardData = useCallback(
        async (isRefresh = false) => {
            if (!token) {
                logout();
                return;
            }

            dashboardController.current?.abort();

            const controller = new AbortController();

            dashboardController.current = controller;

            const currentVersion =
                ++requestVersion.current;

            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            setStatsError("");
            setPartnersError("");

            try {
                const [
                    statsResult,
                    partnersResult,
                ] = await Promise.all([
                    loadDashboardResource(
                        "/admin/stats",
                        token,
                        controller.signal,
                        "Unable to load platform statistics."
                    ),

                    loadDashboardResource(
                        "/admin/delivery-partners/pending",
                        token,
                        controller.signal,
                        "Unable to load delivery partner applications."
                    ),
                ]);

                if (
                    !mountedRef.current ||
                    currentVersion !== requestVersion.current
                ) {
                    return;
                }

                /* STATISTICS RESPONSE */

                if (statsResult.error) {
                    setStatsError(statsResult.error);
                } else {
                    const statsData = statsResult.data;

                    if (
                        !statsData.stats ||
                        typeof statsData.stats !== "object" ||
                        Array.isArray(statsData.stats)
                    ) {
                        setStatsError(
                            "Unexpected statistics response."
                        );
                    } else {
                        setStats(statsData.stats);
                        setHasStats(true);
                        setStatsError("");
                    }
                }

                /* DELIVERY PARTNER RESPONSE */

                if (partnersResult.error) {
                    setPartnersError(
                        partnersResult.error
                    );
                } else {
                    const partnersData =
                        partnersResult.data;

                    if (
                        !Array.isArray(
                            partnersData.deliveryPartners
                        )
                    ) {
                        setPartnersError(
                            "Unexpected delivery partner response."
                        );
                    } else {
                        setPartners(
                            partnersData.deliveryPartners
                        );

                        setHasPartners(true);
                        setPartnersError("");
                    }
                }
            } catch (error) {
                if (
                    error.name === "AbortError" ||
                    !mountedRef.current ||
                    currentVersion !== requestVersion.current
                ) {
                    return;
                }

                if (
                    error.status === 401 ||
                    error.status === 403
                ) {
                    logout();
                    return;
                }

                const message =
                    error.message ||
                    "Unable to load dashboard data.";

                setStatsError(message);
                setPartnersError(message);
            } finally {
                if (
                    mountedRef.current &&
                    currentVersion === requestVersion.current
                ) {
                    setLoading(false);
                    setRefreshing(false);
                }
            }
        },
        [token, logout]
    );

    /* =====================================
       INITIAL DATA LOADING
    ===================================== */

    useEffect(() => {
        mountedRef.current = true;

        fetchDashboardData();

        return () => {
            mountedRef.current = false;

            dashboardController.current?.abort();
            approvalController.current?.abort();

            requestVersion.current += 1;
        };
    }, [fetchDashboardData]);

    /* =====================================
       APPROVE DELIVERY PARTNER
    ===================================== */

    const approvePartner = async (partnerId) => {
        if (
            approvalLock.current ||
            !partnerId ||
            !token
        ) {
            return;
        }

        approvalLock.current = true;

        const controller = new AbortController();

        approvalController.current = controller;

        setApprovingId(partnerId);
        setApprovalError("");
        setSuccess("");

        try {
            const response = await fetch(
                `${API_URL}/admin/delivery-partners/${encodeURIComponent(
                    partnerId
                )}/approve`,
                {
                    method: "PUT",

                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json",
                    },

                    signal: controller.signal,
                }
            );

            if (
                response.status === 401 ||
                response.status === 403
            ) {
                logout();
                return;
            }

            const data = await readResponse(response);

            if (!response.ok) {
                throw new Error(
                    data?.message ||
                    "Unable to approve delivery partner."
                );
            }

            if (!mountedRef.current) {
                return;
            }

            const partnerName =
                data?.partner?.name ||
                data?.deliveryPartner?.name ||
                partners.find(
                    (partner) =>
                        partner._id === partnerId
                )?.name ||
                "Delivery partner";

            /* REMOVE APPROVED PARTNER IMMEDIATELY */

            setPartners((previousPartners) =>
                previousPartners.filter(
                    (partner) =>
                        partner._id !== partnerId
                )
            );

            /* UPDATE PENDING STATISTIC */

            setStats((previousStats) => ({
                ...previousStats,

                pendingDeliveryPartners: Math.max(
                    0,
                    getCount(
                        previousStats.pendingDeliveryPartners
                    ) - 1
                ),
            }));

            setSuccess(
                `${partnerName} approved successfully.`
            );

            /* SYNC DASHBOARD WITH BACKEND */

            await fetchDashboardData(true);
        } catch (error) {
            if (
                error.name === "AbortError" ||
                !mountedRef.current
            ) {
                return;
            }

            setApprovalError(
                error.message ||
                "Delivery partner approval failed."
            );
        } finally {
            approvalLock.current = false;

            if (mountedRef.current) {
                setApprovingId("");
            }
        }
    };

    /* =====================================
       ANALYTICS DATA
    ===================================== */

    const analytics = useMemo(() => {
        /* USER DISTRIBUTION */

        const users = [
            {
                label: "Restaurants",
                value: getCount(stats.restaurants),
                color: "#e69a45",
            },
            {
                label: "NGOs",
                value: getCount(stats.ngos),
                color: "#9272d5",
            },
            {
                label: "Customers",
                value: getCount(stats.customers),
                color: "#548bd8",
            },
            {
                label: "Delivery Partners",
                value: getCount(stats.deliveryPartners),
                color: "#df83a2",
            },
        ];

        const totalUsers = users.reduce(
            (sum, item) => sum + item.value,
            0
        );

        /* FOOD LISTINGS */

        const food = [
            {
                label: "Donations",
                value: getCount(stats.donationListings),
                color: "#3c9958",
            },
            {
                label: "Sales",
                value: getCount(stats.saleListings),
                color: "#e9a24c",
            },
        ];

        const totalFood = food.reduce(
            (sum, item) => sum + item.value,
            0
        );

        /* DONATION REQUESTS */

        const requests = [
            {
                label: "Pending",
                value: getCount(stats.pendingRequests),
                color: "#e9a24c",
            },
            {
                label: "Approved",
                value: getCount(stats.approvedRequests),
                color: "#319c91",
            },
            {
                label: "Rejected",
                value: getCount(stats.rejectedRequests),
                color: "#df7890",
            },
            {
                label: "Completed",
                value: getCount(stats.completedRequests),
                color: "#3c9958",
            },
        ];

        const totalRequests = requests.reduce(
            (sum, item) => sum + item.value,
            0
        );

        /* ORDERS */

        const totalOrders = getCount(
            stats.totalOrders
        );

        const paidOrders = getCount(
            stats.paidOrders
        );

        const unpaidOrders = Math.max(
            0,
            totalOrders - paidOrders
        );

        return {
            users,
            totalUsers,

            food,
            totalFood,

            requests,
            totalRequests,

            totalOrders,
            paidOrders,
            unpaidOrders,
        };
    }, [stats]);

    /* =====================================
       DONUT CHART STYLES
    ===================================== */

    const userDonutStyle = useMemo(
        () => createDonutStyle(analytics.users),
        [analytics.users]
    );

    const foodDonutStyle = useMemo(
        () => createDonutStyle(analytics.food),
        [analytics.food]
    );

    /* =====================================
       DASHBOARD UI
    ===================================== */

    return (
        <div className="bt-admin-page">

            {/* =================================
                SIDEBAR
            ================================= */}

            <aside className="bt-admin-sidebar">

                <Link
                    to="/dashboard"
                    className="bt-admin-brand"
                >
                    <span
                        className="bt-admin-brand-icon"
                        aria-hidden="true"
                    >
                        🥬
                    </span>

                    <span>
                        <strong>BitesToSave</strong>
                        <small>ADMIN PANEL</small>
                    </span>
                </Link>

                {/* ADMIN PROFILE */}

                <div className="bt-admin-profile">

                    <div
                        className="bt-admin-avatar"
                        aria-hidden="true"
                    >
                        {initials}
                    </div>

                    <div>
                        <strong>{adminName}</strong>
                        <small>Administrator</small>
                    </div>

                </div>

                {/* MAIN MENU */}

                <div className="bt-admin-nav-heading">
                    MAIN MENU
                </div>

                <nav
                    className="bt-admin-nav"
                    aria-label="Admin navigation"
                >

                    <Link
                        to="/dashboard"
                        className="active"
                        aria-current="page"
                    >
                        <span aria-hidden="true">
                            ▦
                        </span>
                        Dashboard
                    </Link>

                    <Link to="/admin/users">
                        <span aria-hidden="true">
                            👥
                        </span>
                        User Management
                    </Link>

                    <Link to="/admin/food">
                        <span aria-hidden="true">
                            🥗
                        </span>
                        Manage Food Listings
                    </Link>

                    <Link to="/admin/orders">
                        <span aria-hidden="true">
                            📦
                        </span>
                        Manage Orders
                    </Link>

                    <Link to="/admin/donation-requests">
                        <span aria-hidden="true">
                            💚
                        </span>
                        Donation Requests
                    </Link>

                </nav>

                {/* ACCOUNT MENU */}

                <div className="bt-admin-sidebar-bottom">

                    <div className="bt-admin-nav-heading">
                        ACCOUNT
                    </div>

                    <Link to="/change-password">
                        <span aria-hidden="true">
                            ⚙️
                        </span>
                        Settings
                    </Link>

                    <button
                        type="button"
                        onClick={logout}
                    >
                        <span aria-hidden="true">
                            ↪
                        </span>
                        Logout
                    </button>

                    <div className="bt-admin-sidebar-footer">

                        <span aria-hidden="true">
                            💚
                        </span>

                        <p>
                            Making every meal count.
                        </p>

                    </div>

                </div>

            </aside>

            {/* =================================
                MAIN CONTENT
            ================================= */}

            <main className="bt-admin-main">

                {/* TOP BAR */}

                <header className="bt-admin-topbar">

                    <div>

                        <div className="bt-admin-breadcrumb">
                            BITESTOSAVE
                            <span> / </span>
                            ADMIN PANEL
                        </div>

                        <h1>Admin Dashboard</h1>

                    </div>

                    <div className="bt-admin-top-profile">

                        <div
                            className="bt-admin-avatar small"
                            aria-hidden="true"
                        >
                            {initials}
                        </div>

                        <div>
                            <strong>{adminName}</strong>
                            <small>Administrator</small>
                        </div>

                    </div>

                </header>

                {/* =================================
                    WELCOME BANNER
                ================================= */}

                <section className="bt-admin-welcome">

                    <div className="bt-admin-welcome-content">

                        <span className="bt-admin-eyebrow">
                            PLATFORM MANAGEMENT 💚
                        </span>

                        <h2>
                            Welcome back,
                            <br />
                            {adminName}!
                        </h2>

                        <p>
                            Monitor users, food listings, orders
                            and delivery partner applications
                            across BitesToSave.
                        </p>

                        <button
                            type="button"
                            className="bt-admin-refresh-btn"
                            onClick={() =>
                                fetchDashboardData(true)
                            }
                            disabled={
                                loading || refreshing
                            }
                        >
                            {refreshing
                                ? "Refreshing..."
                                : "↻ Refresh Dashboard"}
                        </button>

                    </div>

                    <div className="bt-admin-welcome-art">

                        <div
                            className="bt-admin-vegetables"
                            aria-hidden="true"
                        >
                            🍅 🥕 🥑 🌿
                        </div>

                        <h3>
                            Manage Food.
                            <br />
                            Reduce Waste.
                            <br />
                            Create Impact.
                        </h3>

                    </div>

                </section>

                {/* =================================
                    NOTIFICATIONS
                ================================= */}

                {statsError && (
                    <div
                        className="bt-admin-alert error"
                        role="alert"
                    >
                        <span aria-hidden="true">
                            ⚠️
                        </span>

                        <span>{statsError}</span>

                        <button
                            type="button"
                            aria-label="Dismiss statistics error"
                            onClick={() =>
                                setStatsError("")
                            }
                        >
                            ×
                        </button>
                    </div>
                )}

                {partnersError && (
                    <div
                        className="bt-admin-alert error"
                        role="alert"
                    >
                        <span aria-hidden="true">
                            ⚠️
                        </span>

                        <span>{partnersError}</span>

                        <button
                            type="button"
                            aria-label="Dismiss applications error"
                            onClick={() =>
                                setPartnersError("")
                            }
                        >
                            ×
                        </button>
                    </div>
                )}

                {approvalError && (
                    <div
                        className="bt-admin-alert error"
                        role="alert"
                    >
                        <span aria-hidden="true">
                            ⚠️
                        </span>

                        <span>{approvalError}</span>

                        <button
                            type="button"
                            aria-label="Dismiss approval error"
                            onClick={() =>
                                setApprovalError("")
                            }
                        >
                            ×
                        </button>
                    </div>
                )}

                {success && (
                    <div
                        className="bt-admin-alert success"
                        role="status"
                        aria-live="polite"
                    >
                        <span aria-hidden="true">
                            ✓
                        </span>

                        <span>{success}</span>

                        <button
                            type="button"
                            aria-label="Dismiss success message"
                            onClick={() =>
                                setSuccess("")
                            }
                        >
                            ×
                        </button>
                    </div>
                )}

                {/* =================================
                    PLATFORM STATISTICS
                ================================= */}

                <section
                    className="bt-admin-stat-section"
                    aria-labelledby="admin-statistics-heading"
                    aria-busy={loading}
                >

                    <div className="bt-admin-section-heading">

                        <div>

                            <span className="bt-admin-eyebrow">
                                PLATFORM OVERVIEW
                            </span>

                            <h2 id="admin-statistics-heading">
                                Platform Statistics
                            </h2>

                            <p>
                                A complete overview of your
                                BitesToSave platform.
                            </p>

                        </div>

                        <span className="bt-admin-live-label">
                            <span aria-hidden="true" />
                            Platform overview
                        </span>

                    </div>

                    {loading ? (
                        <div
                            className="bt-admin-loading"
                            role="status"
                        >
                            <div
                                className="bt-admin-spinner"
                                aria-hidden="true"
                            />

                            <p>
                                Loading platform statistics...
                            </p>
                        </div>
                    ) : !hasStats ? (
                        <div className="bt-admin-empty">

                            <div
                                className="bt-admin-empty-icon"
                                aria-hidden="true"
                            >
                                ⚠️
                            </div>

                            <h3>Statistics unavailable</h3>

                            <p>
                                We couldn't load the platform
                                statistics.
                            </p>

                            <button
                                type="button"
                                className="bt-admin-refresh-btn"
                                onClick={() =>
                                    fetchDashboardData(true)
                                }
                                disabled={refreshing}
                            >
                                Try Again
                            </button>

                        </div>
                    ) : (
                        <div className="bt-admin-stats-grid">

                            {STAT_CARDS.map((card) => (
                                <div
                                    className="bt-admin-stat-card"
                                    key={card.key}
                                >

                                    <div
                                        className={`bt-admin-stat-icon ${card.color}`}
                                        aria-hidden="true"
                                    >
                                        {card.icon}
                                    </div>

                                    <div className="bt-admin-stat-value">
                                        {formatNumber(
                                            stats[card.key]
                                        )}
                                    </div>

                                    <div className="bt-admin-stat-label">
                                        {card.label}
                                    </div>

                                </div>
                            ))}

                        </div>
                    )}

                </section>

                {/* =================================
                    PLATFORM ANALYTICS
                ================================= */}

                <section
                    className="bt-analytics-section"
                    aria-labelledby="admin-analytics-heading"
                    aria-busy={loading}
                >

                    <div className="bt-admin-section-heading">

                        <div>

                            <span className="bt-admin-eyebrow">
                                DATA INSIGHTS
                            </span>

                            <h2 id="admin-analytics-heading">
                                Platform Analytics
                            </h2>

                            <p>
                                Understand users, food activity,
                                donations and orders.
                            </p>

                        </div>

                    </div>

                    {loading ? (
                        <div
                            className="bt-admin-empty"
                            role="status"
                        >
                            Loading analytics...
                        </div>
                    ) : !hasStats ? (
                        <div className="bt-admin-empty">
                            Analytics are currently
                            unavailable.
                        </div>
                    ) : (
                        <div className="bt-analytics-grid">

                            {/* USER DISTRIBUTION */}

                            <AnalyticsCard
                                title="User Distribution"
                                subtitle="Registered users by account type"
                            >

                                <div className="bt-analytics-donut-layout">

                                    <div
                                        className="bt-analytics-donut"
                                        style={userDonutStyle}
                                        role="img"
                                        aria-label={`User distribution: ${formatNumber(
                                            analytics.totalUsers
                                        )} users`}
                                    >

                                        <div className="bt-analytics-donut-hole">

                                            <strong>
                                                {formatNumber(
                                                    analytics.totalUsers
                                                )}
                                            </strong>

                                            <span>Users</span>

                                        </div>

                                    </div>

                                    <div className="bt-analytics-legend">

                                        {analytics.users.map(
                                            (item) => (
                                                <div
                                                    className="bt-analytics-legend-item"
                                                    key={item.label}
                                                >

                                                    <span>

                                                        <i
                                                            aria-hidden="true"
                                                            style={{
                                                                background:
                                                                    item.color,
                                                            }}
                                                        />

                                                        {item.label}

                                                    </span>

                                                    <strong>
                                                        {formatNumber(
                                                            item.value
                                                        )}
                                                    </strong>

                                                </div>
                                            )
                                        )}

                                    </div>

                                </div>

                            </AnalyticsCard>

                            {/* FOOD LISTING DISTRIBUTION */}

                            <AnalyticsCard
                                title="Food Listing Overview"
                                subtitle="Donation and sale listings"
                            >

                                <div className="bt-analytics-donut-layout">

                                    <div
                                        className="bt-analytics-donut"
                                        style={foodDonutStyle}
                                        role="img"
                                        aria-label={`Food listing distribution: ${formatNumber(
                                            analytics.totalFood
                                        )} listings`}
                                    >

                                        <div className="bt-analytics-donut-hole">

                                            <strong>
                                                {formatNumber(
                                                    analytics.totalFood
                                                )}
                                            </strong>

                                            <span>Listings</span>

                                        </div>

                                    </div>

                                    <div className="bt-analytics-legend">

                                        {analytics.food.map(
                                            (item) => (
                                                <div
                                                    className="bt-analytics-legend-item"
                                                    key={item.label}
                                                >

                                                    <span>

                                                        <i
                                                            aria-hidden="true"
                                                            style={{
                                                                background:
                                                                    item.color,
                                                            }}
                                                        />

                                                        {item.label}

                                                    </span>

                                                    <strong>
                                                        {formatNumber(
                                                            item.value
                                                        )}
                                                    </strong>

                                                </div>
                                            )
                                        )}

                                    </div>

                                </div>

                            </AnalyticsCard>

                            {/* DONATION REQUEST ANALYTICS */}

                            <AnalyticsCard
                                title="Donation Request Status"
                                subtitle="Breakdown of donation request progress"
                            >

                                <div className="bt-analytics-bars">

                                    {analytics.requests.map(
                                        (item) => (
                                            <AnalyticsBar
                                                key={item.label}
                                                label={item.label}
                                                value={item.value}
                                                total={
                                                    analytics.totalRequests
                                                }
                                                color={item.color}
                                            />
                                        )
                                    )}

                                </div>

                                <div className="bt-analytics-total">

                                    <span>Total Requests</span>

                                    <strong>
                                        {formatNumber(
                                            analytics.totalRequests
                                        )}
                                    </strong>

                                </div>

                            </AnalyticsCard>

                            {/* ORDER ANALYTICS */}

                            <AnalyticsCard
                                title="Order Overview"
                                subtitle="Paid orders compared with other orders"
                            >

                                <div className="bt-analytics-order-summary">

                                    <div className="bt-analytics-order-number">

                                        <span>Total Orders</span>

                                        <strong>
                                            {formatNumber(
                                                analytics.totalOrders
                                            )}
                                        </strong>

                                    </div>

                                    <div className="bt-analytics-order-number">

                                        <span>Paid Orders</span>

                                        <strong>
                                            {formatNumber(
                                                analytics.paidOrders
                                            )}
                                        </strong>

                                    </div>

                                </div>

                                <AnalyticsBar
                                    label="Paid Orders"
                                    value={
                                        analytics.paidOrders
                                    }
                                    total={
                                        analytics.totalOrders
                                    }
                                    color="#3c9958"
                                />

                                <AnalyticsBar
                                    label="Other Orders"
                                    value={
                                        analytics.unpaidOrders
                                    }
                                    total={
                                        analytics.totalOrders
                                    }
                                    color="#e9a24c"
                                />

                                <div className="bt-analytics-total">

                                    <span>
                                        Payment completion
                                    </span>

                                    <strong>
                                        {getPercentage(
                                            analytics.paidOrders,
                                            analytics.totalOrders
                                        )}
                                        %
                                    </strong>

                                </div>

                            </AnalyticsCard>

                        </div>
                    )}

                </section>
                                {/* =================================
                    DELIVERY PARTNER APPROVALS
                ================================= */}

                <section
                    className="bt-admin-partner-section"
                    aria-labelledby="admin-partners-heading"
                    aria-busy={loading}
                >

                    <div className="bt-admin-section-heading">

                        <div>

                            <span className="bt-admin-eyebrow">
                                DELIVERY MANAGEMENT
                            </span>

                            <h2 id="admin-partners-heading">
                                Pending Delivery Partner Approvals
                            </h2>

                            <p>
                                Review and approve delivery
                                partner applications.
                            </p>

                        </div>

                        {!loading &&
                            hasPartners &&
                            !partnersError && (
                                <span className="bt-admin-pending-count">
                                    {formatNumber(
                                        partners.length
                                    )}{" "}
                                    Pending
                                </span>
                            )}

                    </div>

                    {loading ? (
                        <div
                            className="bt-admin-empty"
                            role="status"
                        >
                            Loading applications...
                        </div>
                    ) : !hasPartners ? (
                        <div className="bt-admin-empty">

                            <div
                                className="bt-admin-empty-icon"
                                aria-hidden="true"
                            >
                                ⚠️
                            </div>

                            <h3>Applications unavailable</h3>

                            <p>
                                Unable to load delivery partner
                                applications.
                            </p>

                            <button
                                type="button"
                                className="bt-admin-refresh-btn"
                                onClick={() =>
                                    fetchDashboardData(true)
                                }
                                disabled={refreshing}
                            >
                                Try Again
                            </button>

                        </div>
                    ) : partners.length === 0 ? (
                        <div className="bt-admin-empty">

                            <div
                                className="bt-admin-empty-icon"
                                aria-hidden="true"
                            >
                                🎉
                            </div>

                            <h3>No Pending Applications</h3>

                            <p>
                                All delivery partner applications
                                have been reviewed.
                            </p>

                        </div>
                    ) : (
                        <div className="bt-admin-partner-list">

                            {partners.map((partner) => {
                                const partnerName =
                                    partner.name ||
                                    "Delivery Partner";

                                const isApproving =
                                    approvingId ===
                                    partner._id;

                                return (
                                    <div
                                        className="bt-admin-partner-card"
                                        key={partner._id}
                                    >

                                        <div
                                            className="bt-admin-partner-avatar"
                                            aria-hidden="true"
                                        >
                                            {getInitials(
                                                partnerName
                                            ).charAt(0)}
                                        </div>

                                        <div className="bt-admin-partner-info">

                                            <strong>
                                                {partnerName}
                                            </strong>

                                            <span>
                                                {partner.email ||
                                                    "Email unavailable"}
                                            </span>

                                            <small>
                                                Applied{" "}
                                                {formatDate(
                                                    partner.createdAt
                                                )}
                                            </small>

                                        </div>

                                        <span className="bt-admin-status-pending">
                                            Pending
                                        </span>

                                        <button
                                            type="button"
                                            className="bt-admin-approve-btn"
                                            onClick={() =>
                                                approvePartner(
                                                    partner._id
                                                )
                                            }
                                            disabled={
                                                Boolean(
                                                    approvingId
                                                ) ||
                                                !partner._id
                                            }
                                            aria-label={
                                                isApproving
                                                    ? `Approving ${partnerName}`
                                                    : `Approve ${partnerName}`
                                            }
                                        >
                                            {isApproving
                                                ? "Approving..."
                                                : "✓ Approve"}
                                        </button>

                                    </div>
                                );
                            })}

                        </div>
                    )}

                </section>

                {/* =================================
                    IMPACT BANNER
                ================================= */}

                <section className="bt-admin-impact">

                    <div>

                        <span>
                            BITESTOSAVE ADMINISTRATION
                        </span>

                        <h2>
                            Small actions. Big impact.
                        </h2>

                        <p>
                            Together, we're building a world
                            where good food reaches the people
                            who need it.
                        </p>

                    </div>

                    <div className="bt-admin-impact-count">

                        <strong>
                            {loading || !hasStats
                                ? "—"
                                : formatNumber(
                                      stats.totalFoodListings
                                  )}
                        </strong>

                        <span>Food Listings</span>

                    </div>

                </section>

                {/* =================================
                    FOOTER
                ================================= */}

                <footer className="bt-admin-footer">

                    © {new Date().getFullYear()} BitesToSave.
                    Made with 💚 to reduce food waste.

                </footer>

            </main>

        </div>
    );
}

export default AdminDashboard;