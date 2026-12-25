
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./AdminUsers.css";

const API_URL = "http://localhost:5000/api";

function AdminUsers() {
    const [users, setUsers] = useState([]);
    const [search, setSearch] = useState("");
    const [role, setRole] = useState("all");
    const [page, setPage] = useState(1);

    const [pagination, setPagination] = useState({
        currentPage: 1,
        totalPages: 1,
        totalUsers: 0,
        limit: 10
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionLoadingId, setActionLoadingId] = useState(null);

    const fetchUsers = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Please login again.");
            }

            const params = new URLSearchParams({
                page: String(page),
                limit: "10",
                search,
                role
            });

            const response = await fetch(
                `${API_URL}/admin/users?${params.toString()}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to load users."
                );
            }

            setUsers(data.users || []);

            setPagination(
                data.pagination || {
                    currentPage: 1,
                    totalPages: 1,
                    totalUsers: 0,
                    limit: 10
                }
            );
        } catch (err) {
            setError(err.message || "Something went wrong.");
            setUsers([]);
        } finally {
            setLoading(false);
        }
    }, [page, search, role]);

    useEffect(() => {
        const timer = setTimeout(fetchUsers, 300);
        return () => clearTimeout(timer);
    }, [fetchUsers]);

    const handleBlockToggle = async (user) => {
        if (!user || user.role === "admin") return;

        const currentlyBlocked = user.isBlocked === true;
        const action = currentlyBlocked ? "unblock" : "block";

        const confirmed = window.confirm(
            currentlyBlocked
                ? `Are you sure you want to unblock ${user.name}?`
                : `Are you sure you want to block ${user.name}? They will lose access to the platform.`
        );

        if (!confirmed) return;

        try {
            setActionLoadingId(user._id);

            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Please login again.");
            }

            const response = await fetch(
                `${API_URL}/admin/users/${user._id}/${action}`,
                {
                    method: "PUT",
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json"
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || `Unable to ${action} this user.`
                );
            }

            setUsers((currentUsers) =>
                currentUsers.map((currentUser) =>
                    currentUser._id === user._id
                        ? {
                            ...currentUser,
                            isBlocked: !currentlyBlocked,
                            ...(action === "block" &&
                                currentUser.role === "delivery_partner"
                                ? { isAvailable: false }
                                : {})
                        }
                        : currentUser
                )
            );

            window.alert(
                data.message || `User ${action}ed successfully.`
            );
        } catch (err) {
            window.alert(err.message || "Something went wrong.");
        } finally {
            setActionLoadingId(null);
        }
    };

    const handleSearch = (value) => {
        setSearch(value);
        setPage(1);
    };

    const handleRoleChange = (value) => {
        setRole(value);
        setPage(1);
    };

    const formatDate = (date) => {
        if (!date) return "—";

        return new Date(date).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    };

    const getRoleClass = (userRole) => {
        return `admin-role-badge ${String(userRole || "")
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, "")}`;
    };

    const getUserStatus = (user) => {
        if (user.isBlocked) {
            return {
                label: "Blocked",
                className: "blocked"
            };
        }

        if (user.role === "delivery_partner") {
            const status = user.deliveryPartnerStatus || "pending";

            return {
                label: status.replace("_", " "),
                className: status
            };
        }

        return {
            label: "Active",
            className: "registered"
        };
    };

    return (
        <div className="admin-users-page">
            <div className="admin-users-container">

                <header className="admin-users-header">
                    <div className="admin-users-heading-content">
                        <Link to="/dashboard" className="admin-users-back">
                            <span>←</span> Back to Dashboard
                        </Link>

                        <p className="admin-users-eyebrow">
                            BITESTOSAVE / PLATFORM MANAGEMENT
                        </p>

                        <h1>User Management</h1>

                        <p className="admin-users-subtitle">
                            Manage your community, monitor registered accounts
                            and keep the platform secure.
                        </p>
                    </div>

                    <button
                        className="admin-refresh-btn"
                        onClick={fetchUsers}
                        disabled={loading || actionLoadingId !== null}
                    >
                        <span className={loading ? "refresh-spinning" : ""}>
                            ↻
                        </span>
                        Refresh
                    </button>
                </header>

                <section className="admin-users-summary">
                    <div className="admin-users-summary-icon">
                        <span>♧</span>
                    </div>

                    <div className="admin-users-summary-content">
                        <p>Total Registered Users</p>
                        <h2>
                            {pagination.totalUsers.toLocaleString("en-IN")}
                        </h2>
                        <span>Across all platform roles</span>
                    </div>

                    <div className="admin-users-summary-decoration">
                        👥
                    </div>
                </section>

                <section className="admin-users-controls">
                    <div className="admin-users-controls-heading">
                        <div>
                            <h2>Find platform users</h2>
                            <p>Search accounts or filter by user role.</p>
                        </div>
                    </div>

                    <div className="admin-users-filter-row">
                        <div className="admin-users-search">
                            <span className="admin-search-icon">⌕</span>

                            <input
                                type="text"
                                placeholder="Search by name or email..."
                                value={search}
                                onChange={(e) =>
                                    handleSearch(e.target.value)
                                }
                            />

                            {search && (
                                <button
                                    type="button"
                                    className="admin-search-clear"
                                    onClick={() => handleSearch("")}
                                    aria-label="Clear search"
                                >
                                    ×
                                </button>
                            )}
                        </div>

                        <div className="admin-role-select-wrapper">
                            <label htmlFor="admin-role-filter">
                                Filter by role
                            </label>

                            <select
                                id="admin-role-filter"
                                value={role}
                                onChange={(e) =>
                                    handleRoleChange(e.target.value)
                                }
                            >
                                <option value="all">All Roles</option>
                                <option value="admin">Admin</option>
                                <option value="restaurant">Restaurant</option>
                                <option value="ngo">NGO</option>
                                <option value="customer">Customer</option>
                                <option value="delivery_partner">
                                    Delivery Partner
                                </option>
                            </select>
                        </div>
                    </div>
                </section>

                <section className="admin-users-table-section">
                    <div className="admin-users-table-heading">
                        <div>
                            <span className="admin-users-section-label">
                                COMMUNITY DIRECTORY
                            </span>
                            <h2>Platform Users</h2>
                            <p>
                                Showing <strong>{users.length}</strong> of{" "}
                                <strong>{pagination.totalUsers}</strong> users
                            </p>
                        </div>

                        <span className="admin-users-count">
                            {pagination.totalUsers} accounts
                        </span>
                    </div>

                    {loading ? (
                        <div className="admin-users-message">
                            <div className="admin-users-loader"></div>
                            <h3>Loading platform users</h3>
                            <p>Please wait while we fetch the user directory.</p>
                        </div>
                    ) : error ? (
                        <div className="admin-users-error">
                            <span className="admin-state-icon">!</span>
                            <h3>Unable to load users</h3>
                            <p>{error}</p>
                            <button onClick={fetchUsers}>Try Again</button>
                        </div>
                    ) : users.length === 0 ? (
                        <div className="admin-users-empty">
                            <span className="admin-state-icon">⌕</span>
                            <h3>No users found</h3>
                            <p>
                                Try changing your search or selecting another
                                role.
                            </p>
                            <button
                                onClick={() => {
                                    setSearch("");
                                    setRole("all");
                                    setPage(1);
                                }}
                            >
                                Clear filters
                            </button>
                        </div>
                    ) : (
                        <div className="admin-users-table-wrapper">
                            <table className="admin-users-table">
                                <thead>
                                    <tr>
                                        <th>USER</th>
                                        <th>EMAIL ADDRESS</th>
                                        <th>ROLE</th>
                                        <th>STATUS</th>
                                        <th>JOINED DATE</th>
                                        <th>ACTION</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {users.map((user) => {
                                        const status = getUserStatus(user);
                                        const isAdmin = user.role === "admin";
                                        const isProcessing =
                                            actionLoadingId === user._id;

                                        return (
                                            <tr key={user._id}>
                                                <td>
                                                    <div className="admin-user-name">
                                                        <div className="admin-user-avatar">
                                                            {user.name
                                                                ?.charAt(0)
                                                                .toUpperCase() || "U"}
                                                        </div>

                                                        <strong>
                                                            {user.name || "Unknown"}
                                                        </strong>
                                                    </div>
                                                </td>

                                                <td className="admin-user-email">
                                                    {user.email || "—"}
                                                </td>

                                                <td>
                                                    <span className={getRoleClass(user.role)}>
                                                        {user.role?.replace("_", " ") || "Unknown"}
                                                    </span>
                                                </td>

                                                <td>
                                                    <span
                                                        className={`admin-user-status ${status.className}`}
                                                    >
                                                        <span className="admin-status-dot"></span>
                                                        {status.label}
                                                    </span>
                                                </td>

                                                <td className="admin-user-date">
                                                    {formatDate(user.createdAt)}
                                                </td>

                                                <td>
                                                    {isAdmin ? (
                                                        <span className="admin-action-protected">
                                                            <span>✓</span> Protected
                                                        </span>
                                                    ) : (
                                                        <button
                                                            className={`admin-block-btn ${
                                                                user.isBlocked
                                                                    ? "unblock"
                                                                    : "block"
                                                            }`}
                                                            onClick={() =>
                                                                handleBlockToggle(user)
                                                            }
                                                            disabled={
                                                                isProcessing ||
                                                                actionLoadingId !== null
                                                            }
                                                        >
                                                            {isProcessing
                                                                ? "Please wait..."
                                                                : user.isBlocked
                                                                    ? "Unblock"
                                                                    : "Block"}
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {!loading && !error && users.length > 0 && (
                        <div className="admin-users-pagination">
                            <p>
                                Page <strong>{pagination.currentPage || page}</strong>{" "}
                                of <strong>{pagination.totalPages || 1}</strong>
                            </p>

                            <div className="admin-pagination-actions">
                                <button
                                    onClick={() =>
                                        setPage((current) =>
                                            Math.max(1, current - 1)
                                        )
                                    }
                                    disabled={page <= 1}
                                >
                                    ← Previous
                                </button>

                                <button
                                    onClick={() =>
                                        setPage((current) =>
                                            Math.min(
                                                pagination.totalPages,
                                                current + 1
                                            )
                                        )
                                    }
                                    disabled={page >= pagination.totalPages}
                                >
                                    Next →
                                </button>
                            </div>
                        </div>
                    )}
                </section>

                <footer className="admin-users-footer">
                    <span>🍽️</span>
                    <p>
                        <strong>BitesToSave</strong> — Manage Food. Reduce
                        Waste. Create Impact.
                    </p>
                </footer>
            </div>
        </div>
    );
}

export default AdminUsers;
