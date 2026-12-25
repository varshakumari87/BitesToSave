import {
    useCallback,
    useEffect,
    useState
} from "react";

import {
    Link,
    useNavigate
} from "react-router-dom";

import AdminDashboard from "./AdminDashboard";
import SmartRecommendations from "../components/SmartRecommendations";

import "./Dashboard.css";

const API_URL = "http://localhost:5000/api";

// ==========================================
// INITIAL STATISTICS
// ==========================================

const INITIAL_STATS = {
    totalDonations: 0,
    activeDonations: 0,
    mealsSaved: 0,
    foodCategories: 0,
    foodRequests: 0,
    approvedRequests: 0,
    completedRequests: 0
};

const INITIAL_CUSTOMER_STATS = {
    totalOrders: 0,
    activeOrders: 0,
    deliveredOrders: 0,
    totalSpent: 0
};

// ==========================================
// REUSABLE SVG ICONS
// No additional package required
// ==========================================

function Icon({
    name,
    size = 22,
    className = ""
}) {
    const paths = {
        dashboard: (
            <>
                <rect
                    x="3"
                    y="3"
                    width="7"
                    height="9"
                    rx="1"
                />
                <rect
                    x="14"
                    y="3"
                    width="7"
                    height="5"
                    rx="1"
                />
                <rect
                    x="14"
                    y="12"
                    width="7"
                    height="9"
                    rx="1"
                />
                <rect
                    x="3"
                    y="16"
                    width="7"
                    height="5"
                    rx="1"
                />
            </>
        ),

        search: (
            <>
                <circle
                    cx="11"
                    cy="11"
                    r="8"
                />
                <path d="m21 21-4.35-4.35" />
            </>
        ),

        package: (
            <>
                <path d="m12 3 9 5-9 5-9-5 9-5Z" />
                <path d="m3 8 9 5 9-5v8l-9 5-9-5V8Z" />
                <path d="M12 13v8M7.5 5.5l9 5" />
            </>
        ),

        plus: (
            <>
                <path d="M12 5v14M5 12h14" />
            </>
        ),

        settings: (
            <>
                <circle
                    cx="12"
                    cy="12"
                    r="3"
                />

                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06-1.41 1.41-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.5V20h-2v-.08a1.65 1.65 0 0 0-1.08-1.54 1.65 1.65 0 0 0-1.74.36l-.06.06-1.41-1.41.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.5-1H7v-2h.08a1.65 1.65 0 0 0 1.54-1.08 1.65 1.65 0 0 0-.36-1.74l-.06-.06 1.41-1.41.06.06a1.65 1.65 0 0 0 1.82.33 1.65 1.65 0 0 0 1-1.5V7h2v.08a1.65 1.65 0 0 0 1.08 1.54 1.65 1.65 0 0 0 1.74-.36l.06-.06 1.41 1.41-.06.06a1.65 1.65 0 0 0-.33 1.82 1.65 1.65 0 0 0 1.5 1H21v2h-.08A1.65 1.65 0 0 0 19.4 15Z" />
            </>
        ),

        logout: (
            <>
                <path d="M10 17l5-5-5-5M15 12H3" />
                <path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" />
            </>
        ),

        leaf: (
            <>
                <path d="M20 4C9 3 4 8 5 15c1 5 7 7 11 3 4-4 3-9 4-14Z" />
                <path d="M3 21c3-6 7-10 13-13M9 13l5 1" />
            </>
        ),

        utensils: (
            <>
                <path d="M3 3v7a4 4 0 0 0 8 0V3M7 3v18M17 3v18M17 3c4 2 4 7 0 10" />
            </>
        ),

        salad: (
            <>
                <path d="M3 12h18a9 9 0 0 1-18 0Z" />
                <path d="M12 12c-4-5-2-8 1-9 3 2 4 5-1 9ZM12 12c3-5 6-5 8-3" />
                <path d="M8 12C4 9 4 6 6 5c3 1 4 4 3 7" />
            </>
        ),

        clipboard: (
            <>
                <rect
                    x="5"
                    y="5"
                    width="14"
                    height="16"
                    rx="2"
                />
                <rect
                    x="9"
                    y="3"
                    width="6"
                    height="4"
                    rx="1"
                />
                <path d="M9 12h6M9 16h6" />
            </>
        ),

        check: (
            <>
                <circle
                    cx="12"
                    cy="12"
                    r="9"
                />
                <path d="m8 12 3 3 5-6" />
            </>
        ),

        heart: (
            <>
                <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" />
            </>
        ),

        truck: (
            <>
                <path d="M3 5h12v13H3zM15 10h4l3 3v5h-7" />
                <circle
                    cx="7.5"
                    cy="18"
                    r="2"
                />
                <circle
                    cx="18.5"
                    cy="18"
                    r="2"
                />
            </>
        ),

        wallet: (
            <>
                <rect
                    x="3"
                    y="5"
                    width="18"
                    height="14"
                    rx="3"
                />
                <path d="M16 10h5v4h-5a2 2 0 0 1 0-4ZM16 12h.01" />
            </>
        ),

        arrowRight: (
            <>
                <path d="M5 12h14m-7-7 7 7-7 7" />
            </>
        ),

        arrowUpRight: (
            <>
                <path d="M7 17 17 7M7 7h10v10" />
            </>
        ),

        refresh: (
            <>
                <path d="M20 11a8 8 0 1 0-2.5 5.8M20 4v7h-7" />
            </>
        ),

        globe: (
            <>
                <circle
                    cx="12"
                    cy="12"
                    r="9"
                />
                <path d="M3 12h18M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z" />
            </>
        ),

        shield: (
            <>
                <path d="M12 3 4 6v6c0 5 3 8 8 10 5-2 8-5 8-10V6l-8-3Z" />
                <path d="m9 12 2 2 4-4" />
            </>
        ),

        clock: (
            <>
                <circle
                    cx="12"
                    cy="12"
                    r="9"
                />
                <path d="M12 7v5l3 2" />
            </>
        ),

        alert: (
            <>
                <circle
                    cx="12"
                    cy="12"
                    r="9"
                />
                <path d="M12 8v4M12 16h.01" />
            </>
        ),

        menu: (
            <>
                <path d="M4 6h16M4 12h16M4 18h16" />
            </>
        ),

        x: (
            <>
                <path d="m6 6 12 12M18 6 6 18" />
            </>
        ),

        sparkles: (
            <>
                <path d="M12 3c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8ZM19 2v6M16 5h6M5 16v6M2 19h6" />
            </>
        )
    };

    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
            aria-hidden="true"
        >
            {paths[name] || paths.package}
        </svg>
    );
}

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function getStoredUser() {
    try {
        return JSON.parse(
            localStorage.getItem("user") || "null"
        );
    } catch {
        return null;
    }
}

function formatCurrency(value) {
    const amount = Number(value);

    return `₹${(
        Number.isFinite(amount) ? amount : 0
    ).toLocaleString("en-IN")}`;
}

function formatStatus(status) {
    return String(status || "pending")
        .replace(/_/g, " ")
        .replace(
            /\b\w/g,
            character => character.toUpperCase()
        );
}

function getStatusColor(status) {
    const colors = {
        confirmed: "#2563eb",
        preparing: "#d97706",
        ready: "#0891b2",
        picked_up: "#7c3aed",
        out_for_delivery: "#7c3aed",
        delivered: "#15803d",
        completed: "#15803d",
        cancelled: "#dc2626",
        expired: "#6b7280",
        pending: "#d97706"
    };

    return (
        colors[
            String(status || "").toLowerCase()
        ] || "#6b7280"
    );
}

function canTrackOrder(order) {
    const status = String(
        order.orderStatus || ""
    ).toLowerCase();

    const paymentStatus = String(
        order.paymentStatus || ""
    ).toLowerCase();

    return (
        order.orderType === "delivery" &&
        paymentStatus === "paid" &&
        ![
            "delivered",
            "completed",
            "cancelled",
            "expired"
        ].includes(status)
    );
}

function getOrderAmount(order) {
    const amount = Number(
        order.grandTotal ??
        order.totalAmount ??
        order.amount ??
        0
    );

    return Number.isFinite(amount)
        ? amount
        : 0;
}

// ==========================================
// MAIN DASHBOARD COMPONENT
// ==========================================

function Dashboard() {
    const navigate = useNavigate();

    const user = getStoredUser();
    const token = localStorage.getItem("token");

    const role = user?.role?.toLowerCase();

    const isRestaurant = role === "restaurant";
    const isNGO = role === "ngo";
    const isAdmin = role === "admin";
    const isCustomer = role === "customer";

    const isDeliveryPartner =
        role === "delivery_partner";

    const [stats, setStats] = useState(
        INITIAL_STATS
    );

    const [
        customerStats,
        setCustomerStats
    ] = useState(INITIAL_CUSTOMER_STATS);

    const [
        recentOrders,
        setRecentOrders
    ] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [ordersCount, setOrdersCount] =
        useState(0);

    const [
        mobileMenuOpen,
        setMobileMenuOpen
    ] = useState(false);

    // ======================================
    // LOGOUT
    // ======================================

    const handleLogout = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        navigate("/", {
            replace: true
        });
    }, [navigate]);

    // ======================================
    // FETCH RESTAURANT / NGO STATISTICS
    // ======================================

    const fetchDashboardStats = useCallback(
        async (showLoading = false) => {
            const currentToken =
                localStorage.getItem("token");

            const currentUser =
                localStorage.getItem("user");

            if (!currentToken || !currentUser) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");

                navigate("/login", {
                    replace: true
                });

                return;
            }

            if (showLoading) {
                setLoading(true);
            }

            setError("");

            try {
                const response = await fetch(
                    `${API_URL}/food/stats`,
                    {
                        method: "GET",

                        headers: {
                            Authorization:
                                `Bearer ${currentToken}`
                        }
                    }
                );

                const data = await response
                    .json()
                    .catch(() => ({}));

                if (response.status === 401) {
                    localStorage.removeItem("token");
                    localStorage.removeItem("user");

                    navigate("/login", {
                        replace: true
                    });

                    return;
                }

                if (!response.ok) {
                    throw new Error(
                        data.message ||
                        "Unable to load dashboard statistics."
                    );
                }

                const dashboardStats =
                    data.stats || {};

                setStats({
                    totalDonations:
                        dashboardStats
                            .totalDonations ?? 0,

                    activeDonations:
                        dashboardStats
                            .activeDonations ?? 0,

                    mealsSaved:
                        dashboardStats
                            .mealsSaved ?? 0,

                    foodCategories:
                        dashboardStats
                            .foodCategories ?? 0,

                    foodRequests:
                        dashboardStats
                            .foodRequests ?? 0,

                    approvedRequests:
                        dashboardStats
                            .approvedRequests ?? 0,

                    completedRequests:
                        dashboardStats
                            .completedRequests ?? 0
                });

            } catch (err) {
                console.error(
                    "Dashboard error:",
                    err
                );

                setError(
                    err.message ||
                    "Unable to load dashboard statistics."
                );

            } finally {
                setLoading(false);
            }
        },
        [navigate]
    );

    // ======================================
    // FETCH CUSTOMER ORDERS
    // ======================================

    const fetchCustomerOrders = useCallback(
        async (showLoading = false) => {
            const currentToken =
                localStorage.getItem("token");

            if (!currentToken) {
                localStorage.removeItem("user");

                navigate("/login", {
                    replace: true
                });

                return;
            }

            if (showLoading) {
                setLoading(true);
            }

            setError("");

            try {
                const response = await fetch(
                    `${API_URL}/orders/my-orders`,
                    {
                        method: "GET",

                        headers: {
                            Authorization:
                                `Bearer ${currentToken}`
                        }
                    }
                );

                const data = await response
                    .json()
                    .catch(() => ({}));

                if (response.status === 401) {
                    localStorage.removeItem("token");
                    localStorage.removeItem("user");

                    navigate("/login", {
                        replace: true
                    });

                    return;
                }

                if (!response.ok) {
                    throw new Error(
                        data.message ||
                        "Unable to fetch customer orders."
                    );
                }

                const orders = Array.isArray(
                    data.orders
                )
                    ? data.orders
                    : Array.isArray(data)
                        ? data
                        : [];

                const totalOrders =
                    data.count ?? orders.length;

                // ==============================
                // DELIVERED ORDERS
                // ==============================

                const deliveredOrders =
                    orders.filter(order => {
                        const status = String(
                            order.orderStatus || ""
                        ).toLowerCase();

                        return [
                            "delivered",
                            "completed"
                        ].includes(status);
                    }).length;

                // ==============================
                // ACTIVE PAID ORDERS
                // ==============================

                const activeOrders =
                    orders.filter(order => {
                        const status = String(
                            order.orderStatus || ""
                        ).toLowerCase();

                        const paymentStatus =
                            String(
                                order.paymentStatus || ""
                            ).toLowerCase();

                        return (
                            paymentStatus === "paid" &&
                            ![
                                "delivered",
                                "completed",
                                "cancelled",
                                "expired"
                            ].includes(status)
                        );
                    }).length;

                // ==============================
                // TOTAL PAID AMOUNT
                // ==============================

                const totalSpent = orders.reduce(
                    (total, order) => {
                        const paymentStatus =
                            String(
                                order.paymentStatus || ""
                            ).toLowerCase();

                        if (
                            paymentStatus !== "paid"
                        ) {
                            return total;
                        }

                        return (
                            total +
                            getOrderAmount(order)
                        );
                    },
                    0
                );

                setOrdersCount(totalOrders);

                setCustomerStats({
                    totalOrders,
                    activeOrders,
                    deliveredOrders,
                    totalSpent
                });

                // Latest three orders returned
                // by the backend

                setRecentOrders(
                    orders.slice(0, 3)
                );

            } catch (err) {
                console.error(
                    "Customer orders error:",
                    err
                );

                setError(
                    err.message ||
                    "Unable to load customer orders."
                );

            } finally {
                setLoading(false);
            }
        },
        [navigate]
    );

    // ======================================
    // INITIAL DATA LOADING
    // ======================================

    useEffect(() => {
        if (!token || !role) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");

            navigate("/login", {
                replace: true
            });

            return;
        }

        // Delivery partners have a
        // dedicated dashboard

        if (isDeliveryPartner) {
            navigate("/delivery-dashboard", {
                replace: true
            });

            return;
        }

        // AdminDashboard handles
        // its own API requests

        if (isAdmin) {
            return;
        }

        if (isCustomer) {
            fetchCustomerOrders(true);
            return;
        }

        if (isRestaurant || isNGO) {
            fetchDashboardStats(true);
        }

    }, [
        token,
        role,
        isAdmin,
        isCustomer,
        isRestaurant,
        isNGO,
        isDeliveryPartner,
        navigate,
        fetchDashboardStats,
        fetchCustomerOrders
    ]);

    // ======================================
    // REFRESH CURRENT DASHBOARD
    // ======================================

    const handleRefresh = () => {
        if (loading) {
            return;
        }

        if (isCustomer) {
            fetchCustomerOrders(true);
            return;
        }

        if (isRestaurant || isNGO) {
            fetchDashboardStats(true);
        }
    };

    // ======================================
    // USER INFORMATION
    // ======================================

    const displayName =
        user?.name || "BitesToSave User";

    const firstName =
        displayName
            .trim()
            .split(/\s+/)[0] || "there";

    const initials = displayName
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map(part => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

    const roleLabel = isRestaurant
        ? "Restaurant Partner"
        : isNGO
            ? "NGO Partner"
            : isAdmin
                ? "Administrator"
                : isDeliveryPartner
                    ? "Delivery Partner"
                    : "Customer";

    // ======================================
    // ADMIN DASHBOARD
    // ======================================

    if (isAdmin) {
        return <AdminDashboard />;
    }

    // ======================================
    // DELIVERY PARTNER DASHBOARD
    // ======================================

    if (isDeliveryPartner) {
        return null;
    }

    // ======================================
    // ROLE-BASED STATISTICS
    // ======================================

    const statsCards = isCustomer
        ? [
            {
                icon: "package",
                label: "Total Orders",
                value: customerStats.totalOrders,
                color: "green",
                description: "Your food orders"
            },
            {
                icon: "truck",
                label: "Active Orders",
                value: customerStats.activeOrders,
                color: "blue",
                description: "Currently in progress"
            },
            {
                icon: "check",
                label: "Delivered Orders",
                value: customerStats.deliveredOrders,
                color: "orange",
                description: "Successfully delivered"
            },
            {
                icon: "wallet",
                label: "Total Amount Spent",
                value: formatCurrency(
                    customerStats.totalSpent
                ),
                color: "purple",
                description: "Paid orders only"
            }
        ]
        : isRestaurant
            ? [
                {
                    icon: "package",
                    label: "Total Donations",
                    value: stats.totalDonations,
                    color: "green",
                    description: "Your food donations"
                },
                {
                    icon: "utensils",
                    label: "Meals Listed",
                    value: stats.mealsSaved,
                    color: "orange",
                    description: "Food made available"
                },
                {
                    icon: "clock",
                    label: "Active Donations",
                    value: stats.activeDonations,
                    color: "blue",
                    description: "Currently available"
                },
                {
                    icon: "salad",
                    label: "Food Categories",
                    value: stats.foodCategories,
                    color: "purple",
                    description: "Different food types"
                }
            ]
            : [
                {
                    icon: "clipboard",
                    label: "Total Requests",
                    value: stats.foodRequests,
                    color: "green",
                    description: "Food requests made"
                },
                {
                    icon: "check",
                    label: "Approved Requests",
                    value: stats.approvedRequests,
                    color: "blue",
                    description: "Accepted by restaurants"
                },
                {
                    icon: "package",
                    label: "Completed Requests",
                    value: stats.completedRequests,
                    color: "orange",
                    description: "Successfully completed"
                },
                {
                    icon: "heart",
                    label: "Meals Rescued",
                    value: stats.mealsSaved,
                    color: "purple",
                    description: "Your food rescue activity"
                }
            ];

    // ======================================
    // ROLE-BASED QUICK ACTIONS
    // ======================================

    const quickActions = isRestaurant
        ? [
            {
                icon: "plus",
                title: "Add Food Donation",
                description:
                    "Give surplus food a meaningful second life.",
                link: "/add-food",
                button: "Add Donation",
                color: "green"
            },
            {
                icon: "clipboard",
                title: "Manage Donations",
                description:
                    "View your food listings and incoming requests.",
                link: "/food",
                button: "View Donations",
                color: "orange"
            },
            {
                icon: "package",
                title: "Manage Customer Orders",
                description:
                    "Manage purchases and update meal preparation status.",
                link: "/restaurant-orders",
                button: "Manage Orders",
                color: "blue"
            },
            {
                icon: "shield",
                title: "Account Settings",
                description:
                    "Keep your account secure and up to date.",
                link: "/change-password",
                button: "Manage Account",
                color: "purple"
            }
        ]
        : isCustomer
            ? [
                {
                    icon: "search",
                    title: "Find Available Food",
                    description:
                        "Discover delicious surplus food shared by restaurants.",
                    link: "/food",
                    button: "Explore Food",
                    color: "green"
                },
                {
                    icon: "package",
                    title: "My Orders",
                    description:
                        "View order history, payments and delivery tracking.",
                    link: "/my-orders",
                    button: "View Orders",
                    color: "orange"
                },
                {
                    icon: "shield",
                    title: "Account Settings",
                    description:
                        "Keep your account secure and up to date.",
                    link: "/change-password",
                    button: "Manage Account",
                    color: "purple"
                }
            ]
            : [
                {
                    icon: "search",
                    title: "Find Available Food",
                    description:
                        "Discover surplus food shared by nearby restaurants.",
                    link: "/food",
                    button: "Explore Food",
                    color: "green"
                },
                {
                    icon: "clipboard",
                    title: "My Food Requests",
                    description:
                        "Check the approval and pickup status of your requests.",
                    link: "/request-history",
                    button: "View Requests",
                    color: "orange"
                },
                {
                    icon: "shield",
                    title: "Account Settings",
                    description:
                        "Keep your account secure and up to date.",
                    link: "/change-password",
                    button: "Manage Account",
                    color: "purple"
                }
            ];

    // ======================================
    // SIDEBAR NAVIGATION
    // ======================================

    const navigationItems = [
        {
            icon: "dashboard",
            label: "Dashboard",
            link: "/dashboard",
            active: true
        },
        {
            icon: isRestaurant
                ? "package"
                : "search",

            label: isRestaurant
                ? "My Donations"
                : "Find Food",

            link: "/food"
        },

        ...(isRestaurant
            ? [
                {
                    icon: "plus",
                    label: "Add Food",
                    link: "/add-food"
                },
                {
                    icon: "clipboard",
                    label: "Manage Orders",
                    link: "/restaurant-orders"
                }
            ]
            : []),

        ...(isCustomer
            ? [
                {
                    icon: "package",
                    label: "My Orders",
                    link: "/my-orders",
                    count: ordersCount
                }
            ]
            : []),

        ...(isNGO
            ? [
                {
                    icon: "clipboard",
                    label: "My Requests",
                    link: "/request-history"
                }
            ]
            : []),

        {
            icon: "settings",
            label: "Settings",
            link: "/change-password"
        }
    ];

    // ======================================
    // ROLE-BASED TEXT
    // ======================================

    const heroDescription = isRestaurant
        ? "Turn surplus food into meaningful impact. Share more meals and help build a community with less waste."
        : isCustomer
            ? "Discover good food, rescue surplus meals and make every bite matter."
            : "Connect with nearby restaurants, rescue surplus meals and support your community.";

    const overviewTitle = isCustomer
        ? "Your order activity"
        : isRestaurant
            ? "Your contribution"
            : "Your food rescue activity";

    // ======================================
    // MAIN DASHBOARD UI
    // ======================================

    return (
        <div className="bt-dashboard">

            {/* ==============================
                MOBILE OVERLAY
            ============================== */}

            {mobileMenuOpen && (
                <button
                    type="button"
                    className="bt-mobile-overlay"
                    aria-label="Close menu"
                    onClick={() =>
                        setMobileMenuOpen(false)
                    }
                />
            )}

            {/* ==============================
                SIDEBAR
            ============================== */}

            <aside
                className={`bt-sidebar ${
                    mobileMenuOpen
                        ? "bt-sidebar-open"
                        : ""
                }`}
            >

                {/* BRAND */}

                <Link
                    to="/"
                    className="bt-brand"
                >

                    <span className="bt-brand-icon">

                        <Icon
                            name="leaf"
                            size={26}
                        />

                    </span>

                    <span className="bt-brand-text">

                        <strong>
                            Bites
                            <span>ToSave.</span>
                        </strong>

                        <small>
                            GOOD FOOD. GREATER GOOD.
                        </small>

                    </span>

                </Link>

                {/* NAVIGATION */}

                <div className="bt-sidebar-label">
                    WORKSPACE
                </div>

                <nav className="bt-sidebar-nav">

                    {navigationItems.map(item => (

                        <Link
                            key={item.label}
                            to={item.link}

                            className={`bt-nav-link ${
                                item.active
                                    ? "active"
                                    : ""
                            }`}

                            onClick={() =>
                                setMobileMenuOpen(false)
                            }

                            aria-current={
                                item.active
                                    ? "page"
                                    : undefined
                            }
                        >

                            <Icon
                                name={item.icon}
                                size={20}
                            />

                            <span>
                                {item.label}
                            </span>

                            {item.count !== undefined && (

                                <span className="bt-nav-count">

                                    {item.count > 99
                                        ? "99+"
                                        : item.count}

                                </span>

                            )}

                        </Link>

                    ))}

                </nav>

                {/* SIDEBAR BOTTOM */}

                <div className="bt-sidebar-bottom">

                    <div className="bt-sidebar-message">

                        <div className="bt-sidebar-message-icon">

                            <Icon
                                name="globe"
                                size={24}
                            />

                        </div>

                        <h3>Good food.</h3>

                        <h3>Better future.</h3>

                        <p>
                            Small actions today can make
                            a meaningful difference tomorrow.
                        </p>

                        <div className="bt-sidebar-message-line" />

                        <span>
                            EVERY BITE COUNTS.
                        </span>

                    </div>

                    <button
                        type="button"
                        className="bt-logout"
                        onClick={handleLogout}
                    >

                        <Icon
                            name="logout"
                            size={20}
                        />

                        <span>Logout</span>

                    </button>

                </div>

            </aside>

            {/* ==============================
                MAIN CONTENT
            ============================== */}

            <main className="bt-main">

                {/* TOP HEADER */}

                <header className="bt-topbar">

                    <div className="bt-topbar-left">

                        <button
                            type="button"
                            className="bt-mobile-toggle"
                            aria-label="Open menu"

                            aria-expanded={
                                mobileMenuOpen
                            }

                            onClick={() =>
                                setMobileMenuOpen(true)
                            }
                        >

                            <Icon
                                name="menu"
                                size={24}
                            />

                        </button>

                        <div>

                            <p className="bt-topbar-label">
                                WORKSPACE / OVERVIEW
                            </p>

                            <h2>Your dashboard.</h2>

                        </div>

                    </div>

                    <div className="bt-profile">

                        <div className="bt-profile-text">

                            <strong>
                                {displayName}
                            </strong>

                            <small>
                                {roleLabel}
                            </small>

                        </div>

                        <div className="bt-avatar">

                            {initials || "U"}

                        </div>

                    </div>

                </header>

                {/* ==========================
                    WELCOME HERO
                ========================== */}

                <section className="bt-hero">

                    <div className="bt-hero-content">

                        <span className="bt-hero-tag">

                            <span className="bt-hero-tag-dot" />

                            GOOD FOOD. GREATER GOOD.

                        </span>

                        <h1>

                            Welcome back,

                            <br />

                            <span>
                                {firstName}.
                            </span>

                        </h1>

                        <p>
                            {heroDescription}
                        </p>

                        <div className="bt-hero-buttons">

                            <Link
                                to={
                                    isRestaurant
                                        ? "/add-food"
                                        : "/food"
                                }
                                className="bt-hero-button"
                            >

                                {isRestaurant
                                    ? "Donate food"
                                    : "Explore food"}

                                <Icon
                                    name="arrowRight"
                                    size={19}
                                />

                            </Link>

                        </div>

                    </div>

                    {/* DECORATIVE BRAND ART */}

                    <div
                        className="bt-hero-illustration"
                        aria-hidden="true"
                    >

                        <div className="bt-hero-orbit bt-orbit-one" />

                        <div className="bt-hero-orbit bt-orbit-two" />

                        <div className="bt-hero-orbit bt-orbit-three" />

                        <div className="bt-hero-art-label">

                            <Icon
                                name="sparkles"
                                size={15}
                            />

                            A LITTLE GOOD
                            GOES A LONG WAY.

                        </div>

                        <div className="bt-hero-circle">

                            <Icon
                                name="leaf"
                                size={105}
                            />

                        </div>

                        <div className="bt-hero-art-index">
                            01 / THE GOOD FOOD MOVEMENT
                        </div>

                    </div>

                    <div className="bt-hero-message">

                        <span>
                            THE BITESTOSAVE WAY.
                        </span>

                        <strong>

                            Small actions.

                            <br />

                            <em>Real impact.</em>

                        </strong>

                        <Icon
                            name="arrowUpRight"
                            size={24}
                        />

                    </div>

                </section>

                {/* ==========================
                    ERROR MESSAGE
                ========================== */}

                {error && (

                    <div
                        className="bt-error"
                        role="alert"
                    >

                        <div className="bt-error-content">

                            <Icon
                                name="alert"
                                size={24}
                            />

                            <div>

                                <strong>
                                    Unable to load dashboard data
                                </strong>

                                <p>{error}</p>

                            </div>

                        </div>

                        <button
                            type="button"
                            onClick={handleRefresh}
                            disabled={loading}
                        >

                            Try again

                        </button>

                    </div>

                )}

                {/* ==========================
                    STATISTICS
                ========================== */}

                <section
                    className="bt-stats-section"
                    aria-busy={loading}
                >

                    <div className="bt-section-heading">

                        <div>

                            <span>
                                01 / YOUR OVERVIEW
                            </span>

                            <h2>
                                {overviewTitle}.
                            </h2>

                            <p>
                                A closer look at what
                                you've been doing.
                            </p>

                        </div>

                        <button
                            type="button"
                            className="bt-refresh"
                            onClick={handleRefresh}
                            disabled={loading}
                        >

                            <Icon
                                name="refresh"
                                size={17}

                                className={
                                    loading
                                        ? "bt-spin"
                                        : ""
                                }
                            />

                            {loading
                                ? "Refreshing..."
                                : "Refresh data"}

                        </button>

                    </div>

                    <div className="bt-stats-grid">

                        {statsCards.map(
                            (card, index) => (

                                <article
                                    className="bt-stat-card"
                                    key={card.label}
                                >

                                    <div className="bt-stat-card-top">

                                        <div
                                            className={`bt-stat-icon ${card.color}`}
                                        >

                                            <Icon
                                                name={card.icon}
                                                size={23}
                                            />

                                        </div>

                                        <span className="bt-stat-index">

                                            {String(
                                                index + 1
                                            ).padStart(2, "0")}

                                        </span>

                                    </div>

                                    <div className="bt-stat-info">

                                        <p>
                                            {card.label}
                                        </p>

                                        <h2>

                                            {loading || error
                                                ? "—"
                                                : card.value}

                                        </h2>

                                        <small>
                                            {card.description}
                                        </small>

                                    </div>

                                </article>

                            )
                        )}

                    </div>

                </section>

                {/* ==========================
                    SMART RECOMMENDATIONS
                    NGO ONLY
                ========================== */}

                {isNGO && (

                    <div className="bt-smart-section">

                        <SmartRecommendations />

                    </div>

                )}

                {/* ==========================
                    RECENT CUSTOMER ORDERS
                    CUSTOMER ONLY
                ========================== */}

                {isCustomer && (

                    <section className="bt-actions-section bt-recent-orders-section">

                        <div className="bt-section-heading">

                            <div>

                                <span>
                                    YOUR LATEST ACTIVITY
                                </span>

                                <h2>
                                    Recent orders.
                                </h2>

                                <p>
                                    Keep track of your latest purchases.
                                </p>

                            </div>

                            <Link
                                to="/my-orders"
                                className="bt-view-all"
                            >

                                View all orders

                                <Icon
                                    name="arrowRight"
                                    size={17}
                                />

                            </Link>

                        </div>

                        {/* LOADING STATE */}

                        {loading ? (

                            <div
                                className="bt-no-recent-orders"
                                role="status"
                            >

                                <div className="bt-empty-icon">

                                    <Icon
                                        name="package"
                                        size={34}
                                    />

                                </div>

                                <h3>
                                    Loading recent orders...
                                </h3>

                                <p>
                                    Please wait while we fetch
                                    your latest orders.
                                </p>

                            </div>

                        ) : error ? (

                            /* ERROR STATE */

                            <div className="bt-no-recent-orders">

                                <div className="bt-empty-icon">

                                    <Icon
                                        name="alert"
                                        size={34}
                                    />

                                </div>

                                <h3>
                                    Unable to load recent orders
                                </h3>

                                <p>
                                    Please try refreshing
                                    your dashboard.
                                </p>

                            </div>

                        ) : recentOrders.length === 0 ? (

                            /* EMPTY STATE */

                            <div className="bt-no-recent-orders">

                                <div className="bt-empty-icon">

                                    <Icon
                                        name="package"
                                        size={34}
                                    />

                                </div>

                                <h3>
                                    No recent orders
                                </h3>

                                <p>
                                    Your recent food orders
                                    will appear here.
                                </p>

                                <Link
                                    to="/food"
                                    className="bt-action-link"
                                >

                                    Explore food

                                    <Icon
                                        name="arrowRight"
                                        size={17}
                                    />

                                </Link>

                            </div>

                        ) : (

                            /* RECENT ORDER CARDS */

                            <div className="bt-actions-grid bt-recent-orders-grid">

                                {recentOrders.map(order => {

                                    const foodName =
                                        order.food?.foodName ||
                                        order.food?.name ||
                                        "Food Order";

                                    const restaurantName =
                                        order.restaurant?.name ||
                                        order.restaurant
                                            ?.restaurantName ||
                                        "Restaurant";

                                    const quantity =
                                        order.quantity ?? 1;

                                    const amount =
                                        getOrderAmount(order);

                                    const status = String(
                                        order.orderStatus ||
                                        "pending"
                                    ).toLowerCase();

                                    const paymentStatus =
                                        order.paymentStatus ||
                                        "pending";

                                    const statusColor =
                                        getStatusColor(status);

                                    return (

                                        <article
                                            className="bt-action-card bt-recent-order-card"
                                            key={order._id}
                                        >

                                            <div className="bt-recent-order-top">

                                                <div className="bt-action-icon green">

                                                    <Icon
                                                        name="package"
                                                        size={24}
                                                    />

                                                </div>

                                                <span
                                                    className="bt-order-status"

                                                    style={{
                                                        color: statusColor,

                                                        background:
                                                            `${statusColor}15`
                                                    }}
                                                >

                                                    {formatStatus(status)}

                                                </span>

                                            </div>

                                            <div className="bt-recent-order-info">

                                                <h3>
                                                    {foodName}
                                                </h3>

                                                <p>
                                                    {restaurantName}
                                                </p>

                                            </div>

                                            <div className="bt-recent-order-details">

                                                <span>

                                                    Quantity

                                                    <strong>
                                                        {quantity}
                                                    </strong>

                                                </span>

                                                <span>

                                                    Payment

                                                    <strong>

                                                        {formatStatus(
                                                            paymentStatus
                                                        )}

                                                    </strong>

                                                </span>

                                            </div>

                                            <div className="bt-recent-order-bottom">

                                                <div>

                                                    <small>
                                                        Order amount
                                                    </small>

                                                    <strong className="bt-recent-order-amount">

                                                        {formatCurrency(
                                                            amount
                                                        )}

                                                    </strong>

                                                </div>

                                                {canTrackOrder(order) && (

                                                    <Link
                                                        to={`/track-order/${order._id}`}

                                                        className="bt-track-order-link"
                                                    >

                                                        Track order

                                                        <Icon
                                                            name="arrowRight"
                                                            size={16}
                                                        />

                                                    </Link>

                                                )}

                                            </div>

                                        </article>

                                    );

                                })}

                            </div>

                        )}

                    </section>

                )}

                {/* ==========================
                    QUICK ACTIONS
                ========================== */}

                <section className="bt-actions-section">

                    <div className="bt-section-heading">

                        <div>

                            <span>
                                02 / MAKE A MOVE
                            </span>

                            <h2>
                                What would you like to do?
                            </h2>

                            <p>
                                Good things start with
                                a small action.
                            </p>

                        </div>

                    </div>

                    <div className="bt-actions-grid">

                        {quickActions.map(
                            (action, index) => (

                                <Link
                                    to={action.link}
                                    className="bt-action-card"
                                    key={action.title}
                                >

                                    <div className="bt-action-card-top">

                                        <div
                                            className={`bt-action-icon ${action.color}`}
                                        >

                                            <Icon
                                                name={action.icon}
                                                size={25}
                                            />

                                        </div>

                                        <span className="bt-action-index">

                                            {String(
                                                index + 1
                                            ).padStart(2, "0")}

                                        </span>

                                    </div>

                                    <h3>
                                        {action.title}
                                    </h3>

                                    <p>
                                        {action.description}
                                    </p>

                                    <div className="bt-action-card-bottom">

                                        <span className="bt-action-link">

                                            {action.button}

                                        </span>

                                        <span className="bt-action-arrow">

                                            <Icon
                                                name="arrowUpRight"
                                                size={19}
                                            />

                                        </span>

                                    </div>

                                </Link>

                            )
                        )}

                    </div>

                </section>

                {/* ==========================
                    IMPACT BANNER
                ========================== */}

                <section className="bt-impact-banner">

                    <div className="bt-impact-left">

                        <div className="bt-impact-icon">

                            <Icon
                                name="heart"
                                size={30}
                            />

                        </div>

                        <div className="bt-impact-text">

                            <span>
                                TOGETHER, WE MAKE A DIFFERENCE.
                            </span>

                            <h2>

                                Small actions.

                                <br />

                                <em>Big impact.</em>

                            </h2>

                            <p>
                                Every rescued meal helps reduce
                                food waste and supports a more
                                sustainable community.
                            </p>

                        </div>

                    </div>

                    <div className="bt-impact-number">

                        <span className="bt-impact-number-label">
                            YOUR CONTRIBUTION
                        </span>

                        <strong>

                            {loading || error
                                ? "—"
                                : isCustomer
                                    ? customerStats
                                        .deliveredOrders
                                    : stats.mealsSaved}

                        </strong>

                        <span className="bt-impact-number-caption">

                            {isCustomer
                                ? "Orders delivered"
                                : isRestaurant
                                    ? "Meals listed"
                                    : "Meals rescued"}

                        </span>

                        <Icon
                            name="arrowUpRight"
                            size={23}

                            className="bt-impact-number-arrow"
                        />

                    </div>

                </section>

                {/* ==========================
                    DASHBOARD FOOTER
                ========================== */}

                <footer className="bt-dashboard-footer">

                    <span>

                        BitesToSave

                        <span className="bt-footer-dot">
                            .
                        </span>

                    </span>

                    <p>
                        GOOD FOOD. GREATER GOOD.
                    </p>

                    <div>

                        Made for a better tomorrow.

                        <Icon
                            name="heart"
                            size={15}
                        />

                    </div>

                </footer>

            </main>

        </div>
    );
}

export default Dashboard;