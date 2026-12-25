
import {
    BrowserRouter,
    Routes,
    Route,
    Link,
    Navigate,
    useLocation,
    useNavigate
} from "react-router-dom";

// ========================================
// PAGE IMPORTS
// ========================================

import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ChangePassword from "./pages/ChangePassword";
import AddFood from "./pages/AddFood";
import FoodList from "./pages/FoodList";
import RequestHistory from "./pages/RequestHistory";
import PaymentTest from "./pages/PaymentTest";
import DeliveryPartnerDashboard from "./pages/DeliveryPartnerDashboard";
import DeliveryHistory from "./pages/DeliveryHistory";
import RestaurantOrders from "./pages/RestaurantOrders";
import MyOrders from "./pages/MyOrders";
import TrackOrder from "./pages/TrackOrder";
import NGOLocation from "./pages/NGOLocation";

import AdminUsers from "./pages/AdminUsers";
import AdminFoodListings from "./pages/AdminFoodListings";
import AdminOrders from "./pages/AdminOrders";
import AdminDonationRequests from "./pages/AdminDonationRequests";

import "./App.css";

// ========================================
// GET CURRENT USER
// ========================================

function getCurrentUser() {
    try {
        const token = localStorage.getItem("token");

        const user = JSON.parse(
            localStorage.getItem("user") || "null"
        );

        if (!token || !user?.role) {
            return null;
        }

        return user;
    } catch (error) {
        console.error(
            "Unable to read user information:",
            error
        );

        return null;
    }
}

// ========================================
// GET ROLE-BASED DASHBOARD
// ========================================

function getDashboardPath(role) {
    switch (role?.toLowerCase()) {
        case "delivery_partner":
            return "/delivery-dashboard";

        default:
            return "/dashboard";
    }
}

// ========================================
// PROTECTED ROUTE
// ========================================

function ProtectedRoute({ children, allowedRoles }) {
    const location = useLocation();
    const user = getCurrentUser();

    if (!user) {
        return (
            <Navigate
                to="/login"
                replace
                state={{ from: location }}
            />
        );
    }

    const role = user.role.toLowerCase();

    if (
        allowedRoles &&
        !allowedRoles.includes(role)
    ) {
        return (
            <Navigate
                to={getDashboardPath(role)}
                replace
            />
        );
    }

    return children;
}

// ========================================
// PUBLIC ROUTE
// ========================================

function PublicRoute({ children }) {
    const user = getCurrentUser();

    if (user) {
        return (
            <Navigate
                to={getDashboardPath(user.role)}
                replace
            />
        );
    }

    return children;
}

// ========================================
// ROLE-BASED DASHBOARD ROUTE
// ========================================

function DashboardRoute() {
    const user = getCurrentUser();

    if (!user) {
        return <Navigate to="/login" replace />;
    }

    const role = user.role.toLowerCase();

    if (role === "delivery_partner") {
        return (
            <Navigate
                to="/delivery-dashboard"
                replace
            />
        );
    }

    return <Dashboard />;
}

// ========================================
// SHARED NAVIGATION BAR
// ========================================

function Navbar() {
    const user = getCurrentUser();
    const navigate = useNavigate();

    const role = user?.role?.toLowerCase();

    const dashboardPath = getDashboardPath(role);

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        navigate("/", { replace: true });
    };

    return (
        <nav className="navbar">

            <Link to="/" className="logo">
                🍽️ BitesToSave
            </Link>

            <div className="nav-links">

                <Link to="/">
                    Home
                </Link>

                {user ? (
                    <>
                        <Link to={dashboardPath}>
                            Dashboard
                        </Link>

                        {/* ADMIN NAVIGATION */}

                        {role === "admin" && (
                            <>
                                <Link to="/admin/users">
                                    Manage Users
                                </Link>

                                <Link to="/admin/food">
                                    Manage Food
                                </Link>

                                <Link to="/admin/orders">
                                    Manage Orders
                                </Link>

                                <Link to="/admin/donation-requests">
                                    Manage Donations
                                </Link>
                            </>
                        )}

                        {/* FOOD LISTINGS */}

                        {role !== "delivery_partner" && (
                            <Link to="/food">
                                Find Food
                            </Link>
                        )}

                        {/* CUSTOMER NAVIGATION */}

                        {role === "customer" && (
                            <Link to="/my-orders">
                                My Orders
                            </Link>
                        )}

                        {/* RESTAURANT NAVIGATION */}

                        {(role === "restaurant" ||
                            role === "admin") && (
                            <Link to="/add-food">
                                Add Food
                            </Link>
                        )}

                        {role === "restaurant" && (
                            <Link to="/restaurant-orders">
                                Manage Orders
                            </Link>
                        )}

                        {/* NGO NAVIGATION */}

                        {role === "ngo" && (
                            <>
                                <Link to="/request-history">
                                    My Requests
                                </Link>

                                <Link to="/ngo-location">
                                    NGO Location
                                </Link>
                            </>
                        )}

                        {/* DELIVERY PARTNER NAVIGATION */}

                        {role === "delivery_partner" && (
                            <>
                                <Link to="/delivery-dashboard">
                                    My Deliveries
                                </Link>

                                <Link to="/delivery-history">
                                    Delivery History
                                </Link>
                            </>
                        )}

                        <Link to="/change-password">
                            Change Password
                        </Link>

                        <button
                            type="button"
                            className="login-btn"
                            onClick={handleLogout}
                        >
                            Logout
                        </button>
                    </>
                ) : (
                    <>
                        <Link to="/login">
                            Login
                        </Link>

                        <Link to="/register">
                            Register
                        </Link>
                    </>
                )}

            </div>
        </nav>
    );
}

// ========================================
// SHARED PAGE LAYOUT
// ========================================

function AppLayout({ children }) {
    const location = useLocation();

    // These pages already have their own navigation
    // or should not display the shared navigation.

    const hideNavbarPaths = [
        "/",
        "/login",
        "/register",
        "/dashboard",
        "/delivery-dashboard"
    ];

    const hideNavbar = hideNavbarPaths.includes(
        location.pathname
    );

    return (
        <>
            {!hideNavbar && <Navbar />}

            {children}
        </>
    );
}

// ========================================
// PAGE NOT FOUND
// ========================================

function NotFound() {
    return (
        <div className="auth-page">

            <div className="auth-card">

                <h1>Page Not Found</h1>

                <p>
                    The page you are looking for
                    does not exist.
                </p>

                <Link to="/">
                    Return to Home
                </Link>

            </div>

        </div>
    );
}

// ========================================
// MAIN APP
// ========================================

function App() {
    return (
        <BrowserRouter>

            <AppLayout>

                <Routes>

                    {/* HOME */}

                    <Route
                        path="/"
                        element={<Home />}
                    />

                    {/* AUTHENTICATION */}

                    <Route
                        path="/login"
                        element={
                            <PublicRoute>
                                <Login />
                            </PublicRoute>
                        }
                    />

                    <Route
                        path="/register"
                        element={
                            <PublicRoute>
                                <Register />
                            </PublicRoute>
                        }
                    />

                    {/* MAIN DASHBOARD */}

                    <Route
                        path="/dashboard"
                        element={
                            <ProtectedRoute>
                                <DashboardRoute />
                            </ProtectedRoute>
                        }
                    />

                    {/* NGO LOCATION */}

                    <Route
                        path="/ngo-location"
                        element={
                            <ProtectedRoute
                                allowedRoles={["ngo"]}
                            >
                                <NGOLocation />
                            </ProtectedRoute>
                        }
                    />

                    {/* ADMIN USER MANAGEMENT */}

                    <Route
                        path="/admin/users"
                        element={
                            <ProtectedRoute
                                allowedRoles={["admin"]}
                            >
                                <AdminUsers />
                            </ProtectedRoute>
                        }
                    />

                    {/* ADMIN FOOD MANAGEMENT */}

                    <Route
                        path="/admin/food"
                        element={
                            <ProtectedRoute
                                allowedRoles={["admin"]}
                            >
                                <AdminFoodListings />
                            </ProtectedRoute>
                        }
                    />

                    {/* ADMIN ORDER MANAGEMENT */}

                    <Route
                        path="/admin/orders"
                        element={
                            <ProtectedRoute
                                allowedRoles={["admin"]}
                            >
                                <AdminOrders />
                            </ProtectedRoute>
                        }
                    />

                    {/* ADMIN DONATION REQUESTS */}

                    <Route
                        path="/admin/donation-requests"
                        element={
                            <ProtectedRoute
                                allowedRoles={["admin"]}
                            >
                                <AdminDonationRequests />
                            </ProtectedRoute>
                        }
                    />

                    {/* CUSTOMER ORDER HISTORY */}

                    <Route
                        path="/my-orders"
                        element={
                            <ProtectedRoute
                                allowedRoles={["customer"]}
                            >
                                <MyOrders />
                            </ProtectedRoute>
                        }
                    />

                    {/* CUSTOMER ORDER TRACKING */}

                    <Route
                        path="/track-order/:id"
                        element={
                            <ProtectedRoute
                                allowedRoles={["customer"]}
                            >
                                <TrackOrder />
                            </ProtectedRoute>
                        }
                    />

                    {/* RESTAURANT ORDERS */}

                    <Route
                        path="/restaurant-orders"
                        element={
                            <ProtectedRoute
                                allowedRoles={["restaurant"]}
                            >
                                <RestaurantOrders />
                            </ProtectedRoute>
                        }
                    />

                    {/* DELIVERY PARTNER DASHBOARD */}

                    <Route
                        path="/delivery-dashboard"
                        element={
                            <ProtectedRoute
                                allowedRoles={["delivery_partner"]}
                            >
                                <DeliveryPartnerDashboard />
                            </ProtectedRoute>
                        }
                    />

                    {/* DELIVERY HISTORY */}

                    <Route
                        path="/delivery-history"
                        element={
                            <ProtectedRoute
                                allowedRoles={["delivery_partner"]}
                            >
                                <DeliveryHistory />
                            </ProtectedRoute>
                        }
                    />

                    {/* CHANGE PASSWORD */}

                    <Route
                        path="/change-password"
                        element={
                            <ProtectedRoute>
                                <ChangePassword />
                            </ProtectedRoute>
                        }
                    />

                    {/* FOOD LISTINGS */}

                    <Route
                        path="/food"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "restaurant",
                                    "ngo",
                                    "customer",
                                    "admin"
                                ]}
                            >
                                <FoodList />
                            </ProtectedRoute>
                        }
                    />

                    {/* PAYMENT TEST */}

                    <Route
                        path="/payment-test"
                        element={
                            <ProtectedRoute
                                allowedRoles={["customer"]}
                            >
                                <PaymentTest />
                            </ProtectedRoute>
                        }
                    />

                    {/* ADD FOOD */}

                    <Route
                        path="/add-food"
                        element={
                            <ProtectedRoute
                                allowedRoles={[
                                    "restaurant",
                                    "admin"
                                ]}
                            >
                                <AddFood />
                            </ProtectedRoute>
                        }
                    />

                    {/* NGO REQUEST HISTORY */}

                    <Route
                        path="/request-history"
                        element={
                            <ProtectedRoute
                                allowedRoles={["ngo"]}
                            >
                                <RequestHistory />
                            </ProtectedRoute>
                        }
                    />

                    {/* FALLBACK */}

                    <Route
                        path="*"
                        element={<NotFound />}
                    />

                </Routes>

            </AppLayout>

        </BrowserRouter>
    );
}

export default App;
