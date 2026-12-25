import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";
import { Link } from "react-router-dom";
import "./AdminFoodListings.css";

const API_URL = "http://localhost:5000/api";

const STATUS_OPTIONS = [
    "available",
    "claimed",
    "requested",
    "approved",
    "completed",
    "expired",
    "rejected"
];

const getRestaurantName = (food) =>
    food.restaurant?.name ||
    food.restaurantName ||
    "Unknown restaurant";

const getListingType = (food) => {
    if (!food.listingType || food.listingType === "donation") {
        return "donation";
    }

    if (food.listingType === "sale") {
        return "sale";
    }

    return "unknown";
};

const getFoodPreference = (value) => {
    if (value === true) return "Vegetarian";
    if (value === false) return "Non-vegetarian";
    return "Not specified";
};

const getStatusClass = (status) =>
    String(status || "unknown")
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "");

const formatDate = (date) => {
    if (!date) return "—";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) return "—";

    return parsed.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
};

const formatDateTime = (date) => {
    if (!date) return "—";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) return "—";

    return parsed.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
};

const formatPrice = (price) => {
    if (price === undefined || price === null || price === "") {
        return "—";
    }

    const value = Number(price);

    if (!Number.isFinite(value)) return "—";

    return `₹${value.toLocaleString("en-IN", {
        maximumFractionDigits: 2
    })}`;
};

const formatType = (type) => {
    if (type === "sale") return "Sale";
    if (type === "donation") return "Donation";
    return "Not specified";
};

const readResponse = async (response) => {
    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            data?.message ||
            `Request failed (${response.status}).`
        );
    }

    return data;
};

const getFocusableElements = (element) => {
    if (!element) return [];

    return Array.from(
        element.querySelectorAll(
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
    );
};

function AdminFoodListings() {
    const [foods, setFoods] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [hasLoaded, setHasLoaded] = useState(false);

    const [search, setSearch] = useState("");
    const [typeFilter, setTypeFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");

    const [deletingId, setDeletingId] = useState("");
    const [selectedFood, setSelectedFood] = useState(null);

    const mountedRef = useRef(false);
    const fetchControllerRef = useRef(null);
    const deleteControllerRef = useRef(null);

    const fetchLockRef = useRef(false);
    const deleteLockRef = useRef(false);
    const requestVersionRef = useRef(0);

    const modalRef = useRef(null);
    const closeButtonRef = useRef(null);
    const lastFocusedRef = useRef(null);

    /* =========================================
       FETCH FOOD LISTINGS
    ========================================= */

    const fetchFoods = useCallback(async () => {
        if (fetchLockRef.current || deleteLockRef.current) {
            return;
        }

        fetchLockRef.current = true;

        const controller = new AbortController();
        const requestVersion = ++requestVersionRef.current;

        fetchControllerRef.current = controller;

        setLoading(true);
        setError("");

        try {
            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Please login again.");
            }

            /*
             * Verify this endpoint with your backend.
             * It must return all platform listings
             * when requested by an admin.
             */

            const response = await fetch(
                `${API_URL}/food?mine=true`,
                {
                    signal: controller.signal,
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await readResponse(response);

            if (!data || !Array.isArray(data.food)) {
                throw new Error(
                    "Unexpected food listings response."
                );
            }

            if (
                !mountedRef.current ||
                requestVersion !== requestVersionRef.current
            ) {
                return;
            }

            setFoods(data.food);
            setHasLoaded(true);

            setSelectedFood((previous) => {
                if (!previous) return null;

                return (
                    data.food.find(
                        (food) => food._id === previous._id
                    ) || null
                );
            });
        } catch (err) {
            if (
                err.name === "AbortError" ||
                !mountedRef.current ||
                requestVersion !== requestVersionRef.current
            ) {
                return;
            }

            setError(
                err.message || "Unable to fetch food listings."
            );
        } finally {
            if (
                requestVersion === requestVersionRef.current
            ) {
                fetchLockRef.current = false;
                fetchControllerRef.current = null;

                if (mountedRef.current) {
                    setLoading(false);
                }
            }
        }
    }, []);

    /* =========================================
       COMPONENT LIFECYCLE
    ========================================= */

    useEffect(() => {
        mountedRef.current = true;
        fetchFoods();

        return () => {
            mountedRef.current = false;

            requestVersionRef.current += 1;

            fetchControllerRef.current?.abort();
            deleteControllerRef.current?.abort();

            fetchControllerRef.current = null;
            deleteControllerRef.current = null;

            fetchLockRef.current = false;
            deleteLockRef.current = false;
        };
    }, [fetchFoods]);

    /* =========================================
       FILTER FOOD LISTINGS
    ========================================= */

    const filteredFoods = useMemo(() => {
        const query = search.trim().toLowerCase();

        return foods.filter((food) => {
            const name = String(
                food.foodName || ""
            ).toLowerCase();

            const restaurant = getRestaurantName(
                food
            ).toLowerCase();

            const type = getListingType(food);

            const status = String(
                food.status || "unknown"
            ).toLowerCase();

            const matchesSearch =
                name.includes(query) ||
                restaurant.includes(query);

            const matchesType =
                typeFilter === "all" ||
                type === typeFilter;

            const matchesStatus =
                statusFilter === "all" ||
                status === statusFilter;

            return (
                matchesSearch &&
                matchesType &&
                matchesStatus
            );
        });
    }, [foods, search, typeFilter, statusFilter]);

    /* =========================================
       STATISTICS
    ========================================= */

    const stats = useMemo(() => {
        return {
            total: foods.length,

            donation: foods.filter(
                (food) =>
                    getListingType(food) === "donation"
            ).length,

            sale: foods.filter(
                (food) =>
                    getListingType(food) === "sale"
            ).length,

            available: foods.filter(
                (food) =>
                    String(food.status || "")
                        .toLowerCase() === "available"
            ).length
        };
    }, [foods]);

    const displayStat = (value) => {
        if (!hasLoaded) return "—";
        return value;
    };

    /* =========================================
       MODAL KEYBOARD ACCESSIBILITY
    ========================================= */

    const openFoodDetails = (food, event) => {
        lastFocusedRef.current = event.currentTarget;
        setSelectedFood(food);
    };

    const closeFoodDetails = useCallback(() => {
        setSelectedFood(null);
    }, []);

    useEffect(() => {
        if (!selectedFood) return;

        closeButtonRef.current?.focus();

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                closeFoodDetails();
                return;
            }

            if (event.key !== "Tab") return;

            const focusable = getFocusableElements(
                modalRef.current
            );

            if (!focusable.length) return;

            const first = focusable[0];
            const last = focusable[focusable.length - 1];

            if (
                event.shiftKey &&
                document.activeElement === first
            ) {
                event.preventDefault();
                last.focus();
            } else if (
                !event.shiftKey &&
                document.activeElement === last
            ) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener(
            "keydown",
            handleKeyDown
        );

        return () => {
            document.removeEventListener(
                "keydown",
                handleKeyDown
            );
        };
    }, [selectedFood?._id, closeFoodDetails]);

    useEffect(() => {
        if (!selectedFood && lastFocusedRef.current) {
            const previousButton = lastFocusedRef.current;

            if (previousButton.isConnected) {
                previousButton.focus();
            }

            lastFocusedRef.current = null;
        }
    }, [selectedFood]);

    /* =========================================
       DELETE FOOD LISTING
    ========================================= */

    const handleDelete = async (food) => {
        if (
            !food?._id ||
            deleteLockRef.current ||
            fetchLockRef.current
        ) {
            return;
        }

        const confirmed = window.confirm(
            `Are you sure you want to delete "${
                food.foodName || "this listing"
            }"? This action cannot be undone.`
        );

        if (!confirmed) return;

        deleteLockRef.current = true;

        const controller = new AbortController();
        deleteControllerRef.current = controller;

        setDeletingId(food._id);
        setActionError("");
        setSuccessMessage("");

        try {
            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Please login again.");
            }

            const response = await fetch(
                `${API_URL}/food/${encodeURIComponent(food._id)}`,
                {
                    method: "DELETE",
                    signal: controller.signal,
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await readResponse(response);

            if (!mountedRef.current) return;

            setFoods((previous) =>
                previous.filter(
                    (item) => item._id !== food._id
                )
            );

            setSelectedFood((previous) =>
                previous?._id === food._id
                    ? null
                    : previous
            );

            setSuccessMessage(
                data?.message ||
                "Food listing deleted successfully."
            );
        } catch (err) {
            if (
                err.name === "AbortError" ||
                !mountedRef.current
            ) {
                return;
            }

            setActionError(
                err.message || "Unable to delete listing."
            );
        } finally {
            if (mountedRef.current) {
                deleteLockRef.current = false;
                deleteControllerRef.current = null;
                setDeletingId("");
            }
        }
    };

    /* =========================================
       FILTER UTILITIES
    ========================================= */

    const clearFilters = () => {
        setSearch("");
        setTypeFilter("all");
        setStatusFilter("all");
    };

    const hasActiveFilters =
        Boolean(search.trim()) ||
        typeFilter !== "all" ||
        statusFilter !== "all";

    const interactionLocked =
        loading || Boolean(deletingId);

    /* =========================================
       RENDER
    ========================================= */

    return (
        <div className="admin-food-page">
            <div className="admin-food-container">

                {/* HEADER */}

                <header className="admin-food-header">
                    <div>
                        <Link
                            to="/dashboard"
                            className="admin-food-back"
                        >
                            <span aria-hidden="true">←</span>
                            Back to Dashboard
                        </Link>

                        <p className="admin-food-eyebrow">
                            BITESTOSAVE / PLATFORM MANAGEMENT
                        </p>

                        <h1>Manage Food Listings</h1>

                        <p className="admin-food-subtitle">
                            Monitor donations, discounted meals
                            and food listings submitted by restaurants.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="admin-food-refresh"
                        onClick={fetchFoods}
                        disabled={interactionLocked}
                    >
                        <span aria-hidden="true">↻</span>
                        {loading && hasLoaded
                            ? "Refreshing..."
                            : "Refresh"}
                    </button>
                </header>

                {/* ACTION NOTIFICATIONS */}

                {actionError && (
                    <div
                        className="admin-food-error"
                        role="alert"
                    >
                        <span aria-hidden="true">!</span>

                        <h3>Action failed</h3>

                        <p>{actionError}</p>

                        <button
                            type="button"
                            onClick={() => setActionError("")}
                        >
                            Dismiss
                        </button>
                    </div>
                )}

                {successMessage && (
                    <div
                        className="admin-food-message"
                        role="status"
                    >
                        <span aria-hidden="true">✓</span>

                        <h3>Success</h3>

                        <p>{successMessage}</p>

                        <button
                            type="button"
                            onClick={() =>
                                setSuccessMessage("")
                            }
                        >
                            Dismiss
                        </button>
                    </div>
                )}

                {/* STATISTICS */}

                <section
                    className="admin-food-stats"
                    aria-label="Food listing statistics"
                    aria-busy={loading}
                >
                    <article className="admin-food-stat-card">
                        <div
                            className="admin-food-stat-icon green"
                            aria-hidden="true"
                        >
                            🍽️
                        </div>

                        <div>
                            <p>Total Listings</p>
                            <h2>{displayStat(stats.total)}</h2>
                            <span>All food listings</span>
                        </div>
                    </article>

                    <article className="admin-food-stat-card">
                        <div
                            className="admin-food-stat-icon mint"
                            aria-hidden="true"
                        >
                            💚
                        </div>

                        <div>
                            <p>Donations</p>
                            <h2>
                                {displayStat(stats.donation)}
                            </h2>
                            <span>Food shared for free</span>
                        </div>
                    </article>

                    <article className="admin-food-stat-card">
                        <div
                            className="admin-food-stat-icon orange"
                            aria-hidden="true"
                        >
                            🏷️
                        </div>

                        <div>
                            <p>Sale Listings</p>
                            <h2>{displayStat(stats.sale)}</h2>
                            <span>Discounted food items</span>
                        </div>
                    </article>

                    <article className="admin-food-stat-card">
                        <div
                            className="admin-food-stat-icon blue"
                            aria-hidden="true"
                        >
                            ✓
                        </div>

                        <div>
                            <p>Available</p>
                            <h2>
                                {displayStat(stats.available)}
                            </h2>
                            <span>Currently available</span>
                        </div>
                    </article>
                </section>

                {/* MAIN INVENTORY PANEL */}

                <section
                    className="admin-food-panel"
                    aria-labelledby="food-inventory-title"
                >
                    <div className="admin-food-panel-heading">
                        <div>
                            <span className="admin-food-section-label">
                                FOOD INVENTORY
                            </span>

                            <h2 id="food-inventory-title">
                                All Food Listings
                            </h2>

                            <p>
                                Review and manage listings across
                                the platform.
                            </p>
                        </div>

                        <span className="admin-food-total-badge">
                            {hasLoaded
                                ? `${foods.length} listings`
                                : "— listings"}
                        </span>
                    </div>

                    {/* FILTERS */}

                    <div className="admin-food-filters">
                        <div className="admin-food-search">
                            <span aria-hidden="true">⌕</span>

                            <input
                                type="text"
                                aria-label="Search food or restaurant"
                                placeholder="Search food or restaurant..."
                                value={search}
                                onChange={(event) =>
                                    setSearch(event.target.value)
                                }
                            />

                            {search && (
                                <button
                                    type="button"
                                    onClick={() => setSearch("")}
                                    aria-label="Clear search"
                                >
                                    ×
                                </button>
                            )}
                        </div>

                        <select
                            value={typeFilter}
                            onChange={(event) =>
                                setTypeFilter(event.target.value)
                            }
                            aria-label="Filter by listing type"
                        >
                            <option value="all">All Types</option>
                            <option value="donation">Donations</option>
                            <option value="sale">
                                Sale Listings
                            </option>
                        </select>

                        <select
                            value={statusFilter}
                            onChange={(event) =>
                                setStatusFilter(event.target.value)
                            }
                            aria-label="Filter by status"
                        >
                            <option value="all">
                                All Statuses
                            </option>

                            {STATUS_OPTIONS.map((status) => (
                                <option
                                    key={status}
                                    value={status}
                                >
                                    {status.charAt(0).toUpperCase() +
                                        status.slice(1)}
                                </option>
                            ))}
                        </select>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                className="admin-food-clear"
                                onClick={clearFilters}
                            >
                                Clear filters
                            </button>
                        )}
                    </div>

                    {/* CONTENT */}

                    {loading ? (
                        <div
                            className="admin-food-message"
                            role="status"
                        >
                            <div
                                className="admin-food-loader"
                                aria-hidden="true"
                            />

                            <h3>Loading food listings</h3>

                            <p>
                                Please wait while we fetch
                                the inventory.
                            </p>
                        </div>
                    ) : error ? (
                        <div
                            className="admin-food-error"
                            role="alert"
                        >
                            <span aria-hidden="true">!</span>

                            <h3>Unable to load listings</h3>

                            <p>{error}</p>

                            <button
                                type="button"
                                onClick={fetchFoods}
                                disabled={Boolean(deletingId)}
                            >
                                Try Again
                            </button>
                        </div>
                    ) : filteredFoods.length === 0 ? (
                        <div className="admin-food-empty">
                            <span aria-hidden="true">🥗</span>

                            <h3>
                                {hasActiveFilters
                                    ? "No matching listings"
                                    : "No food listings found"}
                            </h3>

                            <p>
                                {hasActiveFilters
                                    ? "Try changing your search or filters."
                                    : "There are currently no food listings to display."}
                            </p>

                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={clearFilters}
                                >
                                    Clear filters
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="admin-food-table-wrap">
                            <table className="admin-food-table">
                                <thead>
                                    <tr>
                                        <th scope="col">
                                            FOOD ITEM
                                        </th>
                                        <th scope="col">
                                            RESTAURANT
                                        </th>
                                        <th scope="col">
                                            TYPE
                                        </th>
                                        <th scope="col">
                                            QUANTITY
                                        </th>
                                        <th scope="col">
                                            STATUS
                                        </th>
                                        <th scope="col">
                                            EXPIRY
                                        </th>
                                        <th scope="col">
                                            ACTION
                                        </th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {filteredFoods.map((food) => {
                                        const type =
                                            getListingType(food);

                                        const foodName =
                                            food.foodName ||
                                            "Unnamed Food";

                                        return (
                                            <tr key={food._id}>
                                                <td>
                                                    <div className="admin-food-name">
                                                        <div
                                                            className="admin-food-avatar"
                                                            aria-hidden="true"
                                                        >
                                                            🍲
                                                        </div>

                                                        <div>
                                                            <strong>
                                                                {foodName}
                                                            </strong>

                                                            <small>
                                                                {food.foodType ||
                                                                    "Other"}
                                                                {" · "}
                                                                {getFoodPreference(
                                                                    food.isVegetarian
                                                                )}
                                                            </small>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="admin-food-restaurant">
                                                    {getRestaurantName(food)}
                                                </td>

                                                <td>
                                                    <span
                                                        className={`admin-food-type ${type}`}
                                                    >
                                                        {formatType(type)}
                                                    </span>
                                                </td>

                                                <td className="admin-food-quantity">
                                                    {type === "sale"
                                                        ? `${food.availableQuantity ??
                                                            food.quantity ??
                                                            "—"} / ${
                                                            food.quantity ?? "—"
                                                        }`
                                                        : food.quantity ?? "—"}
                                                </td>

                                                <td>
                                                    <span
                                                        className={`admin-food-status ${getStatusClass(
                                                            food.status
                                                        )}`}
                                                    >
                                                        <span
                                                            className="admin-food-status-dot"
                                                            aria-hidden="true"
                                                        />

                                                        {food.status ||
                                                            "Unknown"}
                                                    </span>
                                                </td>

                                                <td className="admin-food-expiry">
                                                    {formatDate(
                                                        food.expiryTime
                                                    )}
                                                </td>

                                                <td>
                                                    <div className="admin-food-actions">
                                                        <button
                                                            type="button"
                                                            className="admin-food-view"
                                                            aria-label={`View details for ${foodName}`}
                                                            onClick={(event) =>
                                                                openFoodDetails(
                                                                    food,
                                                                    event
                                                                )
                                                            }
                                                        >
                                                            View
                                                        </button>

                                                        <button
                                                            type="button"
                                                            className="admin-food-delete"
                                                            aria-label={`Delete ${foodName}`}
                                                            disabled={
                                                                interactionLocked
                                                            }
                                                            onClick={() =>
                                                                handleDelete(food)
                                                            }
                                                        >
                                                            {deletingId ===
                                                            food._id
                                                                ? "Deleting..."
                                                                : "Delete"}
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* INVENTORY FOOTER */}

                    <div className="admin-food-footer">
                        <p aria-live="polite">
                            {hasLoaded && !error ? (
                                <>
                                    Showing{" "}
                                    <strong>
                                        {filteredFoods.length}
                                    </strong>{" "}
                                    of{" "}
                                    <strong>
                                        {foods.length}
                                    </strong>{" "}
                                    listings
                                </>
                            ) : (
                                "Listing count unavailable"
                            )}
                        </p>
                    </div>
                </section>

                {/* FOOD DETAILS MODAL */}

                {selectedFood && (
                    <div
                        className="admin-food-modal-overlay"
                        onClick={(event) => {
                            if (
                                event.target ===
                                event.currentTarget
                            ) {
                                closeFoodDetails();
                            }
                        }}
                    >
                        <section
                            ref={modalRef}
                            className="admin-food-modal"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="admin-food-modal-title"
                        >
                            <div className="admin-food-modal-header">
                                <div>
                                    <span className="admin-food-eyebrow">
                                        LISTING DETAILS
                                    </span>

                                    <h2 id="admin-food-modal-title">
                                        {selectedFood.foodName ||
                                            "Food Details"}
                                    </h2>
                                </div>

                                <button
                                    ref={closeButtonRef}
                                    type="button"
                                    className="admin-food-modal-close"
                                    onClick={closeFoodDetails}
                                    aria-label="Close details"
                                >
                                    ×
                                </button>
                            </div>

                            {/* STATUS AND TYPE */}

                            <div className="admin-food-detail-status">
                                <span
                                    className={`admin-food-status ${getStatusClass(
                                        selectedFood.status
                                    )}`}
                                >
                                    <span
                                        className="admin-food-status-dot"
                                        aria-hidden="true"
                                    />

                                    {selectedFood.status ||
                                        "Unknown"}
                                </span>

                                <span
                                    className={`admin-food-type ${getListingType(
                                        selectedFood
                                    )}`}
                                >
                                    {getListingType(
                                        selectedFood
                                    ) === "sale"
                                        ? "Sale Listing"
                                        : formatType(
                                              getListingType(
                                                  selectedFood
                                              )
                                          )}
                                </span>
                            </div>

                            {/* DETAILS */}

                            <div className="admin-food-detail-grid">
                                <div>
                                    <small>Restaurant</small>
                                    <strong>
                                        {getRestaurantName(
                                            selectedFood
                                        )}
                                    </strong>
                                </div>

                                <div>
                                    <small>Food Category</small>
                                    <strong>
                                        {selectedFood.foodType || "—"}
                                    </strong>
                                </div>

                                <div>
                                    <small>Quantity</small>
                                    <strong>
                                        {selectedFood.quantity ?? "—"}
                                    </strong>
                                </div>

                                <div>
                                    <small>Available Quantity</small>
                                    <strong>
                                        {selectedFood.availableQuantity ??
                                            selectedFood.quantity ??
                                            "—"}
                                    </strong>
                                </div>

                                <div>
                                    <small>Food Preference</small>
                                    <strong>
                                        {getFoodPreference(
                                            selectedFood.isVegetarian
                                        )}
                                    </strong>
                                </div>

                                <div>
                                    <small>Expiry Date & Time</small>
                                    <strong>
                                        {formatDateTime(
                                            selectedFood.expiryTime
                                        )}
                                    </strong>
                                </div>

                                {getListingType(selectedFood) ===
                                    "sale" && (
                                    <>
                                        <div>
                                            <small>Sale Price</small>
                                            <strong>
                                                {formatPrice(
                                                    selectedFood.salePrice
                                                )}
                                            </strong>
                                        </div>

                                        <div>
                                            <small>Original Price</small>
                                            <strong>
                                                {formatPrice(
                                                    selectedFood.originalPrice
                                                )}
                                            </strong>
                                        </div>
                                    </>
                                )}

                                <div>
                                    <small>Pickup Available</small>
                                    <strong>
                                        {selectedFood.isPickupAvailable === true
                                            ? "Yes"
                                            : selectedFood.isPickupAvailable ===
                                              false
                                            ? "No"
                                            : "—"}
                                    </strong>
                                </div>

                                <div>
                                    <small>Delivery Available</small>
                                    <strong>
                                        {selectedFood.isDeliveryAvailable === true
                                            ? "Yes"
                                            : selectedFood.isDeliveryAvailable ===
                                              false
                                            ? "No"
                                            : "—"}
                                    </strong>
                                </div>

                                <div>
                                    <small>Listed On</small>
                                    <strong>
                                        {formatDate(
                                            selectedFood.createdAt
                                        )}
                                    </strong>
                                </div>
                            </div>

                            {/* DESCRIPTION */}

                            {selectedFood.description && (
                                <div className="admin-food-description">
                                    <small>Description</small>

                                    <p>
                                        {selectedFood.description}
                                    </p>
                                </div>
                            )}

                            {/* MODAL ACTIONS */}

                            <div className="admin-food-modal-actions">
                                <button
                                    type="button"
                                    className="admin-food-modal-cancel"
                                    onClick={closeFoodDetails}
                                >
                                    Close
                                </button>

                                <button
                                    type="button"
                                    className="admin-food-delete"
                                    disabled={interactionLocked}
                                    onClick={() =>
                                        handleDelete(selectedFood)
                                    }
                                >
                                    {deletingId ===
                                    selectedFood._id
                                        ? "Deleting..."
                                        : "Delete Listing"}
                                </button>
                            </div>
                        </section>
                    </div>
                )}

                {/* BOTTOM FOOTER */}

                <footer className="admin-food-bottom">
                    <span aria-hidden="true">🍽️</span>
                    BitesToSave — Manage Food. Reduce Waste.
                    Create Impact.
                </footer>
            </div>
        </div>
    );
}

export default AdminFoodListings;