
import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./RequestHistory.css";
const API_URL = "http://localhost:5000/api";

function RequestHistory() {
    const navigate = useNavigate();

    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [activeFilter, setActiveFilter] = useState("all");

    const handleLogout = () => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/", { replace: true });
    };

    const fetchRequests = useCallback(async () => {
        const token = localStorage.getItem("token");

        if (!token) {
            setError("Please log in to view your request history.");
            setLoading(false);
            navigate("/login", { replace: true });
            return;
        }

        try {
            setLoading(true);
            setError("");

            const response = await fetch(`${API_URL}/requests`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (response.status === 401) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
                navigate("/login", { replace: true });
                return;
            }

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to load request history."
                );
            }

            const requestList = Array.isArray(data)
                ? data
                : data.requests || [];

            setRequests(requestList);

        } catch (err) {
            console.error("Request history error:", err);
            setError(err.message || "Unable to load your requests.");
        } finally {
            setLoading(false);
        }
    }, [navigate]);

    useEffect(() => {
        fetchRequests();
    }, [fetchRequests]);

    const getStatusClass = (status) => {
        switch (status?.toLowerCase()) {
            case "approved":
                return "approved";
            case "rejected":
                return "rejected";
            case "completed":
                return "completed";
            default:
                return "pending";
        }
    };

    const getStatusMessage = (status) => {
        switch (status?.toLowerCase()) {
            case "completed":
                return "Food handover completed successfully.";
            case "approved":
                return "Your request has been approved!";
            case "rejected":
                return "This request was rejected.";
            default:
                return "Waiting for restaurant approval.";
        }
    };

    const formatDate = (date) => {
        if (!date) return "Not available";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Not available";
        }

        return parsedDate.toLocaleString();
    };

    const counts = {
        all: requests.length,
        pending: requests.filter(
            (r) => r.status?.toLowerCase() === "pending"
        ).length,
        approved: requests.filter(
            (r) => r.status?.toLowerCase() === "approved"
        ).length,
        rejected: requests.filter(
            (r) => r.status?.toLowerCase() === "rejected"
        ).length,
        completed: requests.filter(
            (r) => r.status?.toLowerCase() === "completed"
        ).length
    };

    const filteredRequests = activeFilter === "all"
        ? requests
        : requests.filter(
            (request) =>
                (request.status?.toLowerCase() || "pending") === activeFilter
        );

    const filters = [
        { label: "All Requests", value: "all" },
        { label: "Pending", value: "pending" },
        { label: "Approved", value: "approved" },
        { label: "Completed", value: "completed" },
        { label: "Rejected", value: "rejected" }
    ];

    return (
        <div className="bt-history-page">

            {/* Navigation */}
            <nav className="bt-history-nav">
                <Link to="/" className="bt-history-logo">
                    <span>🍽️</span>
                    BitesToSave
                </Link>

                <div className="bt-history-nav-links">
                    <Link to="/">Home</Link>
                    <Link to="/dashboard">Dashboard</Link>
                    <Link to="/food">Find Food</Link>
                    <Link to="/request-history" className="active">
                        My Requests
                    </Link>
                    <Link to="/change-password">Change Password</Link>

                    <button onClick={handleLogout}>
                        Logout
                    </button>
                </div>
            </nav>

            <main className="bt-history-container">

                {/* Page Heading */}
                <section className="bt-history-hero">
                    <div>
                        <span className="bt-history-eyebrow">
                            YOUR FOOD RESCUE ACTIVITY
                        </span>

                        <h1>My Food Requests</h1>

                        <p>
                            Keep track of your requests and see how
                            your food rescue journey is progressing.
                        </p>
                    </div>

                    <button
                        className="bt-history-refresh"
                        onClick={fetchRequests}
                        disabled={loading}
                    >
                        <span>↻</span>
                        {loading ? "Refreshing..." : "Refresh"}
                    </button>
                </section>

                {/* Summary Cards */}
                {!loading && !error && (
                    <section className="bt-history-stats">

                        <div className="bt-history-stat">
                            <span className="bt-history-stat-icon">📋</span>
                            <div>
                                <h3>{counts.all}</h3>
                                <p>Total Requests</p>
                            </div>
                        </div>

                        <div className="bt-history-stat">
                            <span className="bt-history-stat-icon">⏳</span>
                            <div>
                                <h3>{counts.pending}</h3>
                                <p>Pending</p>
                            </div>
                        </div>

                        <div className="bt-history-stat">
                            <span className="bt-history-stat-icon">✓</span>
                            <div>
                                <h3>{counts.approved}</h3>
                                <p>Approved</p>
                            </div>
                        </div>

                        <div className="bt-history-stat">
                            <span className="bt-history-stat-icon">🎉</span>
                            <div>
                                <h3>{counts.completed}</h3>
                                <p>Completed</p>
                            </div>
                        </div>

                    </section>
                )}

                {/* Loading */}
                {loading && (
                    <div className="bt-history-message">
                        <div className="bt-history-loader"></div>
                        <h2>Loading your requests...</h2>
                        <p>Please wait while we retrieve your activity.</p>
                    </div>
                )}

                {/* Error */}
                {!loading && error && (
                    <div className="bt-history-message bt-history-error">
                        <div className="bt-history-empty-icon">⚠️</div>
                        <h2>Unable to load requests</h2>
                        <p>{error}</p>

                        <button
                            className="bt-history-action"
                            onClick={fetchRequests}
                        >
                            Try Again
                        </button>
                    </div>
                )}

                {/* Empty History */}
                {!loading && !error && requests.length === 0 && (
                    <div className="bt-history-message">
                        <div className="bt-history-empty-icon">🍱</div>
                        <h2>No requests yet</h2>
                        <p>
                            You haven't requested any food donations.
                            Explore available food and rescue your first meal!
                        </p>

                        <Link
                            to="/food"
                            className="bt-history-action"
                        >
                            Explore Available Food
                        </Link>
                    </div>
                )}

                {/* Requests */}
                {!loading && !error && requests.length > 0 && (
                    <section className="bt-history-content">

                        <div className="bt-history-section-heading">
                            <div>
                                <h2>Your Request History</h2>
                                <p>
                                    Manage and track your food requests.
                                </p>
                            </div>

                            <span className="bt-history-total">
                                {filteredRequests.length} shown
                            </span>
                        </div>

                        {/* Filters */}
                        <div className="bt-history-filters">
                            {filters.map((filter) => (
                                <button
                                    key={filter.value}
                                    className={
                                        activeFilter === filter.value
                                            ? "active"
                                            : ""
                                    }
                                    onClick={() =>
                                        setActiveFilter(filter.value)
                                    }
                                >
                                    {filter.label}
                                    <span>{counts[filter.value]}</span>
                                </button>
                            ))}
                        </div>

                        {/* Filter Empty State */}
                        {filteredRequests.length === 0 && (
                            <div className="bt-history-filter-empty">
                                <h3>No {activeFilter} requests</h3>
                                <p>
                                    There are no requests in this category.
                                </p>
                            </div>
                        )}

                        {/* Request Cards */}
                        <div className="bt-history-grid">

                            {filteredRequests.map((request) => {
                                const status =
                                    request.status?.toLowerCase() || "pending";

                                const food = request.food || {};

                                return (
                                    <article
                                        className="bt-history-card"
                                        key={request._id}
                                    >
                                        <div className="bt-history-card-top">
                                            <div className="bt-history-food-icon">
                                                🍱
                                            </div>

                                            <span
                                                className={`bt-history-status ${getStatusClass(status)}`}
                                            >
                                                {status.toUpperCase()}
                                            </span>
                                        </div>

                                        <h3>
                                            {food.foodName || "Food Donation"}
                                        </h3>

                                        <span className="bt-history-food-type">
                                            {food.foodType || "Food Donation"}
                                        </span>

                                        {food.description && (
                                            <p className="bt-history-description">
                                                {food.description}
                                            </p>
                                        )}

                                        <div className="bt-history-details">
                                            <div>
                                                <span>Restaurant</span>
                                                <strong>
                                                    {food.restaurant?.name || "Restaurant"}
                                                </strong>
                                            </div>

                                            <div>
                                                <span>Quantity</span>
                                                <strong>
                                                    {food.quantity ?? 0} items
                                                </strong>
                                            </div>

                                            <div>
                                                <span>Meals</span>
                                                <strong>
                                                    {food.mealcount ?? 0}
                                                </strong>
                                            </div>

                                            <div>
                                                <span>Request Date</span>
                                                <strong>
                                                    {formatDate(request.createdAt)}
                                                </strong>
                                            </div>

                                            <div>
                                                <span>Pickup Deadline</span>
                                                <strong>
                                                    {formatDate(food.pickupDeadline)}
                                                </strong>
                                            </div>
                                        </div>

                                        <div
                                            className={`bt-history-status-message ${getStatusClass(status)}`}
                                        >
                                            {getStatusMessage(status)}
                                        </div>
                                    </article>
                                );
                            })}

                        </div>
                    </section>
                )}

            </main>

            <footer className="bt-history-footer">
                <p>© 2026 BitesToSave. Together, let's reduce food waste.</p>
            </footer>

        </div>
    );
}

export default RequestHistory;
