
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./AdminDonationRequests.css";

const API_URL = "http://localhost:5000/api";

const STATUSES = [
    "all",
    "pending",
    "approved",
    "rejected",
    "completed"
];

function AdminDonationRequests() {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [updatingId, setUpdatingId] = useState(null);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");

    const getToken = () => localStorage.getItem("token");

    const fetchRequests = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const token = getToken();

            if (!token) {
                setError("Please log in as an administrator.");
                setRequests([]);
                return;
            }

            const response = await fetch(`${API_URL}/requests`, {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to fetch donation requests."
                );
            }

            setRequests(
                Array.isArray(data.requests) ? data.requests : []
            );
        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchRequests();
    }, [fetchRequests]);

    const updateRequestStatus = async (requestId, status) => {
        const actionLabels = {
            approved: "approve",
            rejected: "reject",
            completed: "mark as completed"
        };

        const confirmed = window.confirm(
            `Are you sure you want to ${actionLabels[status]} this donation request?`
        );

        if (!confirmed) return;

        try {
            setUpdatingId(requestId);
            setError("");
            setSuccess("");

            const token = getToken();

            const response = await fetch(
                `${API_URL}/requests/${requestId}`,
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

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to update donation request."
                );
            }

            setSuccess(
                data.message || "Donation request updated successfully."
            );

            await fetchRequests();
        } catch (err) {
            setError(err.message || "Unable to update donation request.");
        } finally {
            setUpdatingId(null);
        }
    };

    const filteredRequests = useMemo(() => {
        const searchText = search.trim().toLowerCase();

        return requests.filter((request) => {
            const food = request.food || {};
            const ngo = request.ngo || {};
            const restaurant = food.restaurant || {};

            const matchesStatus =
                statusFilter === "all" ||
                request.status === statusFilter;

            const searchableText = [
                food.name,
                ngo.name,
                ngo.email,
                restaurant.name,
                restaurant.email
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            const matchesSearch =
                !searchText || searchableText.includes(searchText);

            return matchesStatus && matchesSearch;
        });
    }, [requests, search, statusFilter]);

    const stats = useMemo(() => ({
        total: requests.length,
        pending: requests.filter((r) => r.status === "pending").length,
        approved: requests.filter((r) => r.status === "approved").length,
        rejected: requests.filter((r) => r.status === "rejected").length,
        completed: requests.filter((r) => r.status === "completed").length
    }), [requests]);

    const formatDate = (date) => {
        if (!date) return "—";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) return "—";

        return parsedDate.toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    };

    return (
        <div className="admin-requests-page">

            {/* PAGE HEADER */}
            <header className="admin-requests-header">
                <div className="admin-requests-heading-content">
                    <span className="admin-requests-eyebrow">
                        PLATFORM MANAGEMENT
                    </span>

                    <h1>Donation Requests</h1>

                    <p className="admin-requests-subtitle">
                        Review and manage food donation requests submitted
                        by NGOs across BitesToSave.
                    </p>
                </div>

                <div className="admin-requests-header-actions">
                    <Link
                        to="/dashboard"
                        className="admin-requests-back"
                    >
                        <span>←</span>
                        Dashboard
                    </Link>

                    <button
                        className="admin-requests-refresh"
                        onClick={fetchRequests}
                        disabled={loading}
                    >
                        <span>↻</span>
                        {loading ? "Refreshing..." : "Refresh"}
                    </button>
                </div>
            </header>

            {/* ALERTS */}
            {error && (
                <div className="admin-requests-alert error">
                    <span>⚠</span>
                    {error}
                </div>
            )}

            {success && (
                <div className="admin-requests-alert success">
                    <span>✓</span>
                    {success}
                </div>
            )}

            {/* STATISTICS */}
            <section className="admin-requests-stats">

                <div className="admin-request-stat">
                    <div className="admin-request-stat-top">
                        <span className="stat-icon">📋</span>
                        <span className="admin-request-stat-label">
                            Total Requests
                        </span>
                    </div>
                    <strong>{stats.total}</strong>
                    <small>All donation requests</small>
                </div>

                <div className="admin-request-stat">
                    <div className="admin-request-stat-top">
                        <span className="stat-icon pending-icon">⏳</span>
                        <span className="admin-request-stat-label">
                            Pending
                        </span>
                    </div>
                    <strong>{stats.pending}</strong>
                    <small>Awaiting review</small>
                </div>

                <div className="admin-request-stat">
                    <div className="admin-request-stat-top">
                        <span className="stat-icon approved-icon">✓</span>
                        <span className="admin-request-stat-label">
                            Approved
                        </span>
                    </div>
                    <strong>{stats.approved}</strong>
                    <small>Requests accepted</small>
                </div>

                <div className="admin-request-stat">
                    <div className="admin-request-stat-top">
                        <span className="stat-icon rejected-icon">✕</span>
                        <span className="admin-request-stat-label">
                            Rejected
                        </span>
                    </div>
                    <strong>{stats.rejected}</strong>
                    <small>Requests declined</small>
                </div>

                <div className="admin-request-stat">
                    <div className="admin-request-stat-top">
                        <span className="stat-icon completed-icon">🎉</span>
                        <span className="admin-request-stat-label">
                            Completed
                        </span>
                    </div>
                    <strong>{stats.completed}</strong>
                    <small>Successfully fulfilled</small>
                </div>

            </section>

            {/* REQUESTS PANEL */}
            <section className="admin-requests-content">

                <div className="admin-requests-panel-header">
                    <div>
                        <span className="admin-requests-section-label">
                            DONATION MANAGEMENT
                        </span>
                        <h2>All Donation Requests</h2>
                        <p>
                            Review NGO requests and manage their progress.
                        </p>
                    </div>

                    <span className="admin-requests-count">
                        {filteredRequests.length} Requests
                    </span>
                </div>

                {/* SEARCH AND FILTERS */}
                <div className="admin-requests-toolbar">

                    <div className="admin-requests-toolbar-title">
                        <h3>Request Overview</h3>
                        <p>
                            {filteredRequests.length} matching request(s)
                        </p>
                    </div>

                    <div className="admin-requests-filters">

                        <div className="admin-requests-search">
                            <span>⌕</span>
                            <input
                                type="search"
                                placeholder="Search food, NGO or restaurant..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>

                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                        >
                            {STATUSES.map((status) => (
                                <option key={status} value={status}>
                                    {status === "all"
                                        ? "All Statuses"
                                        : status.charAt(0).toUpperCase() +
                                          status.slice(1)}
                                </option>
                            ))}
                        </select>

                    </div>
                </div>

                {/* LOADING STATE */}
                {loading ? (
                    <div className="admin-requests-empty">
                        <div className="admin-requests-loader" />
                        <h3>Loading donation requests</h3>
                        <p>Please wait while we retrieve the latest requests.</p>
                    </div>
                ) : filteredRequests.length === 0 ? (

                    /* EMPTY STATE */
                    <div className="admin-requests-empty">
                        <span>📭</span>
                        <h3>No donation requests found</h3>
                        <p>
                            Try changing your search or status filter.
                            New NGO requests will appear here.
                        </p>
                    </div>

                ) : (

                    /* REQUESTS TABLE */
                    <div className="admin-requests-table-wrapper">
                        <table className="admin-requests-table">

                            <thead>
                                <tr>
                                    <th>Food Donation</th>
                                    <th>NGO Details</th>
                                    <th>Restaurant</th>
                                    <th>Request Date</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredRequests.map((request) => {
                                    const food = request.food || {};
                                    const ngo = request.ngo || {};
                                    const restaurant = food.restaurant || {};

                                    const isUpdating =
                                        updatingId === request._id;

                                    return (
                                        <tr key={request._id}>

                                            <td>
                                                <div className="request-food-info">
                                                    <div className="request-food-avatar">
                                                        🍱
                                                    </div>

                                                    <div>
                                                        <div className="request-food-name">
                                                            {food.name || "Food unavailable"}
                                                        </div>
                                                        <span className="request-id">
                                                            ID: {request._id}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>

                                            <td>
                                                <div className="request-table-person">
                                                    <strong>
                                                        {ngo.name || "Unknown NGO"}
                                                    </strong>
                                                    <span className="request-secondary">
                                                        {ngo.email || "—"}
                                                    </span>
                                                </div>
                                            </td>

                                            <td>
                                                <div className="request-table-person">
                                                    <strong>
                                                        {restaurant.name || "Unknown restaurant"}
                                                    </strong>
                                                    <span className="request-secondary">
                                                        {restaurant.email || "—"}
                                                    </span>
                                                </div>
                                            </td>

                                            <td>
                                                <span className="request-date">
                                                    {formatDate(request.createdAt)}
                                                </span>
                                            </td>

                                            <td>
                                                <span
                                                    className={`request-status ${request.status || "unknown"}`}
                                                >
                                                    <span className="request-status-dot" />
                                                    {request.status || "Unknown"}
                                                </span>
                                            </td>

                                            <td>
                                                <div className="request-actions">

                                                    {request.status === "pending" && (
                                                        <>
                                                            <button
                                                                className="request-action approve"
                                                                disabled={isUpdating}
                                                                onClick={() =>
                                                                    updateRequestStatus(
                                                                        request._id,
                                                                        "approved"
                                                                    )
                                                                }
                                                            >
                                                                ✓ Approve
                                                            </button>

                                                            <button
                                                                className="request-action reject"
                                                                disabled={isUpdating}
                                                                onClick={() =>
                                                                    updateRequestStatus(
                                                                        request._id,
                                                                        "rejected"
                                                                    )
                                                                }
                                                            >
                                                                ✕ Reject
                                                            </button>
                                                        </>
                                                    )}

                                                    {request.status === "approved" && (
                                                        <button
                                                            className="request-action complete"
                                                            disabled={isUpdating}
                                                            onClick={() =>
                                                                updateRequestStatus(
                                                                    request._id,
                                                                    "completed"
                                                                )
                                                            }
                                                        >
                                                            ✓ Complete
                                                        </button>
                                                    )}

                                                    {["rejected", "completed"].includes(
                                                        request.status
                                                    ) && (
                                                        <span className="request-no-action">
                                                            No actions available
                                                        </span>
                                                    )}

                                                    {isUpdating && (
                                                        <span className="request-updating">
                                                            Updating...
                                                        </span>
                                                    )}

                                                </div>
                                            </td>

                                        </tr>
                                    );
                                })}
                            </tbody>

                        </table>
                    </div>
                )}

                {/* FOOTER */}
                {!loading && (
                    <div className="admin-requests-footer">
                        <span>
                            Showing <strong>{filteredRequests.length}</strong>
                            {" "}of <strong>{requests.length}</strong> requests
                        </span>
                        <span>BitesToSave Admin Panel</span>
                    </div>
                )}

            </section>
        </div>
    );
}

export default AdminDonationRequests;
