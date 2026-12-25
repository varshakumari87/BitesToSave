import {
    useCallback,
    useEffect,
    useRef,
    useState
} from "react";

import {
    Link,
    useNavigate
} from "react-router-dom";

import DonationMap from "./DonationMap";

import "./SmartRecommendations.css";

const API_URL = "http://localhost:5000/api";
const BACKEND_URL = "http://localhost:5000";

/* =========================================
   EXPLAINABLE RECOMMENDATION FACTORS
========================================= */

const SCORE_FACTORS = [
    ["Category relevance", "categoryRelevance", 25],
    ["Expiry urgency", "expiryUrgency", 25],
    ["Available quantity", "quantity", 15],
    ["Vegetarian suitability", "vegetarian", 10],
    ["Meal count", "mealCount", 10],
    ["Restaurant distance", "distance", 15]
];

/* =========================================
   HELPER FUNCTIONS
========================================= */

function getImageUrl(imageUrl) {
    if (!imageUrl) return "";

    if (/^https?:\/\//i.test(imageUrl)) {
        return imageUrl;
    }

    return `${BACKEND_URL}${
        imageUrl.startsWith("/") ? "" : "/"
    }${imageUrl}`;
}

function getScoreLabel(score) {
    if (score >= 80) return "Excellent match";
    if (score >= 60) return "Good match";
    if (score >= 40) return "Moderate match";

    return "Suggested food";
}

function getExpiryLabel(hours) {
    if (
        hours === null ||
        hours === undefined ||
        hours === "" ||
        !Number.isFinite(Number(hours))
    ) {
        return "Expiry information unavailable";
    }

    const remainingHours = Number(hours);

    if (remainingHours <= 0) return "Expired";

    if (remainingHours <= 6) {
        return "Expiring soon";
    }

    if (remainingHours <= 24) {
        return "Expires within 24 hours";
    }

    if (remainingHours <= 72) {
        return "Expires within 3 days";
    }

    return "Available for collection";
}

function formatExpiry(value) {
    if (!value) return "Not available";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Not available";
    }

    return date.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
    });
}

function formatDistance(distance) {
    if (
        distance === null ||
        distance === undefined ||
        distance === "" ||
        !Number.isFinite(Number(distance)) ||
        Number(distance) < 0
    ) {
        return "Not available";
    }

    return `${Number(distance).toFixed(2)} km`;
}

function getStoredUser() {
    try {
        return JSON.parse(
            localStorage.getItem("user") || "null"
        );
    } catch {
        return null;
    }
}

/* =========================================
   FOOD IMAGE COMPONENT
========================================= */

function FoodImage({ imageUrl, foodName }) {
    const [failed, setFailed] = useState(false);

    if (!imageUrl || failed) {
        return (
            <span aria-hidden="true">
                🥗
            </span>
        );
    }

    return (
        <img
            src={imageUrl}
            alt={foodName || "Food donation"}
            loading="lazy"
            onError={() => setFailed(true)}
        />
    );
}

/* =========================================
   SMART RECOMMENDATIONS COMPONENT
========================================= */

function SmartRecommendations() {
    const navigate = useNavigate();

    const [recommendations, setRecommendations] =
        useState([]);

    const [requestedIds, setRequestedIds] =
        useState([]);

    const [loading, setLoading] = useState(true);

    const [requestingId, setRequestingId] =
        useState("");

    const [error, setError] = useState("");

    const [message, setMessage] = useState("");

    const [locationConfigured, setLocationConfigured] =
        useState(false);

    const [distanceFilter, setDistanceFilter] =
        useState("all");

    const fetchControllerRef = useRef(null);

    const requestControllerRef = useRef(null);

    const requestingRef = useRef(false);

    /* =========================================
       AUTHENTICATION
    ========================================= */

    const handleUnauthorized = useCallback(() => {
        localStorage.removeItem("token");
        localStorage.removeItem("user");

        navigate("/login", {
            replace: true
        });
    }, [navigate]);

    /* =========================================
       FETCH RECOMMENDATIONS
    ========================================= */

    const fetchRecommendations = useCallback(
        async (preserveData = false) => {
            const token = localStorage.getItem("token");

            const user = getStoredUser();

            if (!token) {
                handleUnauthorized();
                return;
            }

            if (user?.role !== "ngo") {
                navigate("/dashboard", {
                    replace: true
                });

                return;
            }

            // Cancel any previous recommendation request.
            fetchControllerRef.current?.abort();

            const controller = new AbortController();

            fetchControllerRef.current = controller;

            if (!preserveData) {
                setLoading(true);
            }

            setError("");

            try {
                const [
                    recommendationResponse,
                    requestResponse
                ] = await Promise.all([
                    fetch(
                        `${API_URL}/recommendations`,
                        {
                            headers: {
                                Authorization: `Bearer ${token}`
                            },
                            signal: controller.signal
                        }
                    ),

                    fetch(
                        `${API_URL}/requests`,
                        {
                            headers: {
                                Authorization: `Bearer ${token}`
                            },
                            signal: controller.signal
                        }
                    )
                ]);

                if (
                    recommendationResponse.status === 401 ||
                    requestResponse.status === 401
                ) {
                    handleUnauthorized();
                    return;
                }

                const recommendationData =
                    await recommendationResponse.json();

                const requestData =
                    await requestResponse.json();

                if (!recommendationResponse.ok) {
                    throw new Error(
                        recommendationData.message ||
                        "Unable to load recommendations."
                    );
                }

                if (!requestResponse.ok) {
                    throw new Error(
                        requestData.message ||
                        "Unable to load your food requests."
                    );
                }

                const requests = Array.isArray(requestData)
                    ? requestData
                    : Array.isArray(requestData.requests)
                        ? requestData.requests
                        : [];

                const foodIds = requests
                    .map(request =>
                        typeof request.food === "object"
                            ? request.food?._id
                            : request.food
                    )
                    .filter(Boolean);

                const recommendationList =
                    Array.isArray(
                        recommendationData.recommendations
                    )
                        ? recommendationData.recommendations
                        : [];

                if (controller.signal.aborted) {
                    return;
                }

                setRequestedIds(foodIds);

                setRecommendations(recommendationList);

                setLocationConfigured(
                    Boolean(
                        recommendationData.locationConfigured
                    )
                );

            } catch (err) {
                if (err.name === "AbortError") {
                    return;
                }

                console.error(
                    "Smart recommendations error:",
                    err
                );

                setError(
                    err.message ||
                    "Unable to load recommendations."
                );

            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        },
        [navigate, handleUnauthorized]
    );

    /* =========================================
       INITIAL LOAD AND CLEANUP
    ========================================= */

    useEffect(() => {
        fetchRecommendations();

        return () => {
            fetchControllerRef.current?.abort();

            requestControllerRef.current?.abort();
        };
    }, [fetchRecommendations]);

    /* =========================================
       SUBMIT FOOD REQUEST
    ========================================= */

    async function handleRequest(foodId) {
        if (
            !foodId ||
            requestingRef.current ||
            requestedIds.includes(foodId)
        ) {
            return;
        }

        const token = localStorage.getItem("token");

        if (!token) {
            handleUnauthorized();
            return;
        }

        const controller = new AbortController();

        requestControllerRef.current = controller;

        requestingRef.current = true;

        try {
            setRequestingId(foodId);

            setError("");

            setMessage("");

            const response = await fetch(
                `${API_URL}/requests`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",

                        Authorization: `Bearer ${token}`
                    },

                    body: JSON.stringify({
                        foodId
                    }),

                    signal: controller.signal
                }
            );

            if (response.status === 401) {
                handleUnauthorized();
                return;
            }

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    "Unable to submit food request."
                );
            }

            if (controller.signal.aborted) {
                return;
            }

            setRequestedIds(previous =>
                previous.includes(foodId)
                    ? previous
                    : [...previous, foodId]
            );

            setMessage(
                "Food request submitted successfully!"
            );

            // Refresh recommendations without removing
            // the existing cards during the request.
            await fetchRecommendations(true);

        } catch (err) {
            if (err.name === "AbortError") {
                return;
            }

            console.error(
                "Food request error:",
                err
            );

            setError(
                err.message ||
                "Unable to submit food request."
            );

        } finally {
            requestingRef.current = false;

            if (!controller.signal.aborted) {
                setRequestingId("");
            }
        }
    }

    /* =========================================
       DISTANCE FILTER
    ========================================= */

    const filteredRecommendations =
        recommendations.filter(food => {
            if (distanceFilter === "all") {
                return true;
            }

            if (
                food.distanceKm === null ||
                food.distanceKm === undefined ||
                food.distanceKm === ""
            ) {
                return false;
            }

            const distance = Number(
                food.distanceKm
            );

            const maximumDistance = Number(
                distanceFilter
            );

            return (
                Number.isFinite(distance) &&
                distance >= 0 &&
                distance <= maximumDistance
            );
        });

    /* =========================================
       PAGE UI
    ========================================= */

    return (
        <section className="bt-recommend-section">

            {/* PAGE HEADING */}

            <div className="bt-recommend-heading">

                <div>
                    <span>
                        AI-POWERED FOOD DISCOVERY
                    </span>

                    <h2>
                        Smart Recommendations
                    </h2>

                    <p>
                        Discover donation listings ranked by
                        food relevance, expiry urgency,
                        quantity and restaurant proximity.
                    </p>
                </div>

                <button
                    type="button"
                    className="bt-recommend-refresh"
                    onClick={() =>
                        fetchRecommendations()
                    }
                    disabled={loading}
                >
                    ↻ {loading
                        ? "Loading..."
                        : "Refresh"}
                </button>

            </div>

            {/* NGO LOCATION ALERT */}

            {!loading &&
                !error &&
                !locationConfigured && (
                    <div className="bt-recommend-alert">

                        <strong>
                            📍 Set your NGO location
                        </strong>

                        <p>
                            Save your organization's location
                            to enable distance-based food
                            recommendations.
                        </p>

                        <Link to="/ngo-location">
                            Set NGO Location →
                        </Link>

                    </div>
                )}

            {/* SUCCESS MESSAGE */}

            {message && (
                <div
                    className="bt-recommend-alert success"
                    role="status"
                    aria-live="polite"
                >
                    {message}
                </div>
            )}

            {/* ERROR MESSAGE */}

            {error && (
                <div
                    className="bt-recommend-alert error"
                    role="alert"
                >
                    {error}
                </div>
            )}

            {/* LOADING STATE */}

            {loading ? (

                <div className="bt-recommend-empty">

                    <span aria-hidden="true">
                        🌿
                    </span>

                    <h3>
                        Finding suitable food donations...
                    </h3>

                    <p>
                        Ranking available food according to
                        your recommendation score.
                    </p>

                </div>

            ) : error &&
                recommendations.length === 0 ? (

                /* ERROR STATE */

                <div className="bt-recommend-empty">

                    <span aria-hidden="true">
                        ⚠️
                    </span>

                    <h3>
                        Unable to load recommendations
                    </h3>

                    <p>
                        Please check your connection and
                        try again.
                    </p>

                    <button
                        type="button"
                        onClick={() =>
                            fetchRecommendations()
                        }
                    >
                        Try Again
                    </button>

                </div>

            ) : recommendations.length === 0 ? (

                /* EMPTY STATE */

                <div className="bt-recommend-empty">

                    <span aria-hidden="true">
                        🥗
                    </span>

                    <h3>
                        No new recommendations yet
                    </h3>

                    <p>
                        New available donations will
                        appear here.
                    </p>

                    <Link to="/food">
                        Browse All Food →
                    </Link>

                </div>

            ) : (

                <>
                    {/* RECOMMENDATION SUMMARY */}

                    <div className="bt-recommend-summary">

                        <span>
                            ✨{" "}
                            {filteredRecommendations.length}
                            {" "}of{" "}
                            {recommendations.length}
                            {" "}recommendations
                        </span>

                        <span>
                            Ranked by relevance, urgency
                            and distance
                        </span>

                    </div>

                    {/* DISTANCE FILTER */}

                    <div className="bt-distance-filter">

                        <div>
                            <strong>
                                📍 Filter by Distance
                            </strong>

                            <p>
                                Find donations within your
                                preferred collection radius.
                            </p>
                        </div>

                        <select
                            aria-label="Filter recommendations by distance"
                            value={distanceFilter}
                            onChange={event =>
                                setDistanceFilter(
                                    event.target.value
                                )
                            }
                            disabled={!locationConfigured}
                        >
                            <option value="all">
                                All distances
                            </option>

                            <option value="5">
                                Within 5 km
                            </option>

                            <option value="10">
                                Within 10 km
                            </option>

                            <option value="20">
                                Within 20 km
                            </option>

                            <option value="50">
                                Within 50 km
                            </option>

                        </select>

                    </div>

                    {!locationConfigured && (
                        <p className="bt-distance-hint">
                            Set your NGO location to use
                            distance filters.
                        </p>
                    )}

                    {/* DONATION MAP */}

                    <DonationMap
                        recommendations={
                            filteredRecommendations
                        }
                    />

                    {/* NO FILTERED RESULTS */}

                    {filteredRecommendations.length === 0 ? (

                        <div className="bt-recommend-empty">

                            <span aria-hidden="true">
                                📍
                            </span>

                            <h3>
                                No donations within this
                                distance
                            </h3>

                            <p>
                                Try selecting a larger
                                collection radius or choose
                                All distances.
                            </p>

                            <button
                                type="button"
                                onClick={() =>
                                    setDistanceFilter("all")
                                }
                            >
                                Show All Recommendations
                            </button>

                        </div>

                    ) : (

                        /* RECOMMENDATION CARDS */

                        <div className="bt-recommend-grid">

                            {filteredRecommendations.map(
                                food => {

                                    const rawScore = Number(
                                        food.recommendationScore ?? 0
                                    );

                                    const score =
                                        Number.isFinite(rawScore)
                                            ? Math.min(
                                                100,
                                                Math.max(0, rawScore)
                                            )
                                            : 0;

                                    const imageUrl =
                                        getImageUrl(
                                            food.imageUrl
                                        );

                                    const hasRequested =
                                        requestedIds.includes(
                                            food._id
                                        );

                                    return (
                                        <article
                                            className="bt-recommend-card"
                                            key={food._id}
                                        >

                                            {/* FOOD IMAGE */}

                                            <div className="bt-recommend-image">

                                                <FoodImage
                                                    key={imageUrl}
                                                    imageUrl={imageUrl}
                                                    foodName={food.foodName}
                                                />

                                                <span className="bt-recommend-score">
                                                    {score}/100 Match
                                                </span>

                                            </div>

                                            {/* CARD BODY */}

                                            <div className="bt-recommend-card-body">

                                                <div className="bt-recommend-card-top">

                                                    <span className="bt-recommend-category">
                                                        {food.foodType ||
                                                            "Other"}
                                                    </span>

                                                    <span className="bt-recommend-match">
                                                        {getScoreLabel(score)}
                                                    </span>

                                                </div>

                                                <h3>
                                                    {food.foodName}
                                                </h3>

                                                <p className="bt-recommend-restaurant">

                                                    🏪{" "}

                                                    {food.restaurant?.name ||
                                                        "Restaurant"}

                                                </p>

                                                <p className="bt-recommend-description">

                                                    {food.description ||
                                                        "No description available."}

                                                </p>

                                                {/* FOOD DETAILS */}

                                                <div className="bt-recommend-details">

                                                    <div>

                                                        <span>
                                                            Available quantity
                                                        </span>

                                                        <strong>
                                                            {food.availableQuantity ??
                                                                food.quantity ??
                                                                0}
                                                        </strong>

                                                    </div>

                                                    <div>

                                                        <span>
                                                            Meals
                                                        </span>

                                                        <strong>
                                                            {food.mealcount ?? 0}
                                                        </strong>

                                                    </div>

                                                </div>

                                                {/* DISTANCE */}

                                                <div className="bt-recommend-distance">

                                                    <span aria-hidden="true">
                                                        📍
                                                    </span>

                                                    <div>

                                                        <strong>
                                                            Restaurant distance
                                                        </strong>

                                                        <small>
                                                            {formatDistance(
                                                                food.distanceKm
                                                            )}

                                                            {!locationConfigured &&
                                                                " — Set your NGO location"}
                                                        </small>

                                                    </div>

                                                </div>

                                                {/* EXPIRY */}

                                                <div className="bt-recommend-expiry">

                                                    <span aria-hidden="true">
                                                        ⏰
                                                    </span>

                                                    <div>

                                                        <strong>
                                                            {getExpiryLabel(
                                                                food.hoursRemaining
                                                            )}
                                                        </strong>

                                                        <small>
                                                            Expires:{" "}

                                                            {formatExpiry(
                                                                food.expiryTime
                                                            )}
                                                        </small>

                                                    </div>

                                                </div>

                                                {/* EXPLAINABLE SCORE */}

                                                {food.scoreBreakdown && (

                                                    <div className="bt-recommend-breakdown">

                                                        <div className="bt-breakdown-heading">

                                                            <strong>
                                                                Recommendation Score
                                                            </strong>

                                                            <span>
                                                                {score}/100
                                                            </span>

                                                        </div>

                                                        {SCORE_FACTORS.map(
                                                            ([
                                                                label,
                                                                key,
                                                                maximum
                                                            ]) => {

                                                                const rawValue =
                                                                    Number(
                                                                        food.scoreBreakdown[key] ?? 0
                                                                    );

                                                                const value =
                                                                    Number.isFinite(rawValue)
                                                                        ? rawValue
                                                                        : 0;

                                                                const percentage =
                                                                    Math.min(
                                                                        100,
                                                                        Math.max(
                                                                            0,
                                                                            (value / maximum) * 100
                                                                        )
                                                                    );

                                                                return (
                                                                    <div
                                                                        className="bt-score-row"
                                                                        key={key}
                                                                    >

                                                                        <div className="bt-score-label">

                                                                            <span>
                                                                                {label}
                                                                            </span>

                                                                            <span>
                                                                                {value}/{maximum}
                                                                            </span>

                                                                        </div>

                                                                        <div
                                                                            className="bt-score-track"
                                                                            role="progressbar"
                                                                            aria-label={label}
                                                                            aria-valuemin={0}
                                                                            aria-valuemax={maximum}
                                                                            aria-valuenow={Math.min(
                                                                                maximum,
                                                                                Math.max(0, value)
                                                                            )}
                                                                        >

                                                                            <div
                                                                                className="bt-score-fill"
                                                                                style={{
                                                                                    width: `${percentage}%`
                                                                                }}
                                                                            />

                                                                        </div>

                                                                    </div>
                                                                );
                                                            }
                                                        )}

                                                    </div>

                                                )}

                                                {/* RECOMMENDATION REASONS */}

                                                {Array.isArray(
                                                    food.recommendationReasons
                                                ) &&
                                                    food.recommendationReasons.length >
                                                        0 && (

                                                        <div className="bt-recommend-reasons">

                                                            <strong>
                                                                Why recommended?
                                                            </strong>

                                                            {food.recommendationReasons.map(
                                                                (
                                                                    reason,
                                                                    index
                                                                ) => (

                                                                    <span key={index}>
                                                                        ✓ {reason}
                                                                    </span>

                                                                )
                                                            )}

                                                        </div>

                                                    )}

                                                {/* REQUEST BUTTON */}

                                                <button
                                                    type="button"
                                                    className="bt-recommend-button"
                                                    onClick={() =>
                                                        handleRequest(
                                                            food._id
                                                        )
                                                    }
                                                    disabled={
                                                        hasRequested ||
                                                        Boolean(
                                                            requestingId
                                                        )
                                                    }
                                                >

                                                    {hasRequested
                                                        ? "✓ Request Submitted"
                                                        : requestingId ===
                                                            food._id
                                                            ? "Submitting..."
                                                            : "Request This Food →"}

                                                </button>

                                            </div>

                                        </article>
                                    );
                                }
                            )}

                        </div>

                    )}

                </>

            )}

            {/* FOOTER */}

            <div className="bt-recommend-footer">

                <Link to="/food">
                    View All Food Donations →
                </Link>

            </div>

        </section>
    );
}

export default SmartRecommendations;