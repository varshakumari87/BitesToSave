import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";
import { useParams, Link } from "react-router-dom";
import {
    MapContainer,
    TileLayer,
    Marker,
    Popup,
    Polyline,
    useMap
} from "react-leaflet";
import L from "leaflet";

import "leaflet/dist/leaflet.css";
import "./TrackOrder.css";

const API_URL = "http://localhost:5000/api";

const restaurantIcon = L.divIcon({
    className: "tracking-map-icon",
    html: '<div class="map-pin restaurant-pin">🏪</div>',
    iconSize: [40, 40],
    iconAnchor: [20, 20]
});

const partnerIcon = L.divIcon({
    className: "tracking-map-icon",
    html: '<div class="map-pin partner-pin">🛵</div>',
    iconSize: [44, 44],
    iconAnchor: [22, 22]
});

const customerIcon = L.divIcon({
    className: "tracking-map-icon",
    html: '<div class="map-pin customer-pin">📍</div>',
    iconSize: [40, 40],
    iconAnchor: [20, 20]
});

function getCoordinates(location) {
    const coordinates = location?.coordinates;

    if (!Array.isArray(coordinates) || coordinates.length < 2) {
        return null;
    }

    const [longitude, latitude] = coordinates;

    if (
        typeof latitude !== "number" ||
        typeof longitude !== "number" ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 ||
        Math.abs(longitude) > 180
    ) {
        return null;
    }

    // GeoJSON: [longitude, latitude]
    // Leaflet: [latitude, longitude]
    return [latitude, longitude];
}

function MapUpdater({ positions, partnerPosition }) {
    const map = useMap();
    const hasInitialised = useRef(false);

    useEffect(() => {
        if (!positions.length) return;

        if (!hasInitialised.current) {
            if (positions.length === 1) {
                map.setView(positions[0], 14);
            } else {
                map.fitBounds(positions, {
                    padding: [55, 55],
                    maxZoom: 15
                });
            }

            hasInitialised.current = true;
            return;
        }

        // Follow the delivery partner as their GPS position changes.
        if (partnerPosition) {
            map.panTo(partnerPosition, {
                animate: true,
                duration: 0.8
            });
        }
    }, [positions, partnerPosition, map]);

    return null;
}

function getStatusStep(status) {
    const steps = [
        "confirmed",
        "preparing",
        "ready",
        "picked_up",
        "out_for_delivery",
        "delivered"
    ];

    return steps.indexOf((status || "").toLowerCase());
}

function formatDate(date) {
    if (!date) return "Not updated yet";

    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
        return "Not updated yet";
    }

    return parsedDate.toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "short"
    });
}

function formatStatus(status) {
    if (!status) return "Unknown";

    return status
        .replaceAll("_", " ")
        .replace(/\b\w/g, letter => letter.toUpperCase());
}

function TrackOrder() {
    const { id } = useParams();

    const [tracking, setTracking] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [lastChecked, setLastChecked] = useState(null);

    const fetchTracking = useCallback(async () => {
        try {
            const token = localStorage.getItem("token");

            if (!token) {
                throw new Error("Please log in to track your order.");
            }

            const response = await fetch(
                `${API_URL}/orders/${id}/track`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to load tracking details."
                );
            }

            setTracking(data.tracking);
            setError("");
            setLastChecked(new Date());
        } catch (err) {
            setError(err.message || "Unable to refresh tracking.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [id]);

    const handleRefresh = () => {
        if (!refreshing) {
            setRefreshing(true);
            fetchTracking();
        }
    };

    const orderStatus = (tracking?.orderStatus || "").toLowerCase();

    const isFinished = [
        "delivered",
        "cancelled",
        "expired"
    ].includes(orderStatus);

    useEffect(() => {
        fetchTracking();

        if (isFinished) {
            return undefined;
        }

        const interval = setInterval(() => {
            fetchTracking();
        }, 5000);

        return () => clearInterval(interval);
    }, [fetchTracking, isFinished]);

    const restaurantPosition = useMemo(
        () => getCoordinates(tracking?.restaurant?.location),
        [tracking?.restaurant?.location]
    );

    const customerPosition = useMemo(
        () => getCoordinates(tracking?.deliveryAddress?.location),
        [tracking?.deliveryAddress?.location]
    );

    const partnerPosition = useMemo(
        () => getCoordinates(tracking?.deliveryPartner?.currentLocation),
        [tracking?.deliveryPartner?.currentLocation]
    );

    const positions = useMemo(
        () => [
            restaurantPosition,
            customerPosition,
            partnerPosition
        ].filter(Boolean),
        [restaurantPosition, customerPosition, partnerPosition]
    );

    if (loading) {
        return (
            <div className="tracking-page">
                <div className="tracking-message">
                    <div className="tracking-spinner"></div>
                    <h2>Finding your order...</h2>
                    <p>Getting the latest delivery information.</p>
                </div>
            </div>
        );
    }

    if (error && !tracking) {
        return (
            <div className="tracking-page">
                <div className="tracking-message error">
                    <div className="tracking-message-icon">!</div>
                    <h2>Unable to load tracking</h2>
                    <p>{error}</p>

                    <button
                        type="button"
                        onClick={handleRefresh}
                        disabled={refreshing}
                    >
                        {refreshing ? "Trying..." : "Try Again"}
                    </button>

                    <Link to="/my-orders">Back to My Orders</Link>
                </div>
            </div>
        );
    }

    if (!tracking) return null;

    const isDelivery = tracking.orderType === "delivery";
    const status = (tracking.orderStatus || "").toLowerCase();
    const step = getStatusStep(status);

    const steps = [
        { key: "confirmed", label: "Order confirmed", icon: "✓" },
        { key: "preparing", label: "Restaurant preparing", icon: "🍳" },
        { key: "ready", label: "Order ready", icon: "📦" },
        { key: "picked_up", label: "Picked up", icon: "🛵" },
        { key: "out_for_delivery", label: "On the way", icon: "🚴" },
        { key: "delivered", label: "Delivered", icon: "🏠" }
    ];

    const locationUpdatedAt =
        tracking.deliveryPartner?.locationUpdatedAt;

    const locationAge = locationUpdatedAt
        ? Date.now() - new Date(locationUpdatedAt).getTime()
        : null;

    const locationIsRecent =
        locationAge !== null &&
        locationAge >= 0 &&
        locationAge < 30000;

    const foodName =
        tracking.food?.foodName ||
        tracking.food?.name ||
        "Food order";

    const restaurantName =
        tracking.restaurant?.name ||
        tracking.restaurant?.restaurantName ||
        "Restaurant";

    const orderNumber = String(
        tracking.orderId || tracking._id || id
    ).slice(-8).toUpperCase();

    const totalAmount = Number(
        tracking.grandTotal ??
        tracking.totalAmount ??
        tracking.amount ??
        0
    );

    return (
        <div className="tracking-page">
            <div className="tracking-container">

                <Link to="/my-orders" className="tracking-back">
                    <span>←</span> Back to My Orders
                </Link>

                {/* Page heading */}
                <header className="tracking-heading">
                    <div>
                        <span className="tracking-eyebrow">
                            BITESTOSAVE / CUSTOMER
                        </span>

                        <h1>Track Your Order</h1>

                        <p>
                            From the restaurant to your doorstep,
                            follow every step of your order. 💚
                        </p>
                    </div>

                    <button
                        type="button"
                        className="tracking-refresh"
                        onClick={handleRefresh}
                        disabled={refreshing}
                    >
                        <span className={refreshing ? "tracking-refresh-spin" : ""}>
                            ↻
                        </span>
                        {refreshing ? "Updating..." : "Refresh"}
                    </button>
                </header>

                {error && (
                    <div className="tracking-warning">
                        <strong>Update notice:</strong> {error}
                        <span> We will try again automatically.</span>
                    </div>
                )}

                {/* Main order summary */}
                <section className="tracking-order-card">
                    <div className="tracking-order-main">
                        <div className="tracking-order-icon">🍱</div>

                        <div>
                            <span className="tracking-label">
                                ORDER #{orderNumber}
                            </span>

                            <h2>{foodName}</h2>

                            <p>{restaurantName}</p>
                        </div>
                    </div>

                    <div className="tracking-order-status">
                        <span className="tracking-label">
                            ORDER STATUS
                        </span>

                        <strong className={`tracking-status-pill ${status}`}>
                            {formatStatus(status)}
                        </strong>

                        <span className="tracking-payment-label">
                            Payment:{" "}
                            <strong className={`tracking-payment-${(
                                tracking.paymentStatus || ""
                            ).toLowerCase()}`}>
                                {formatStatus(tracking.paymentStatus)}
                            </strong>
                        </span>
                    </div>
                </section>

                {/* Progress timeline */}
                <section className="tracking-section">
                    <div className="tracking-section-heading">
                        <div>
                            <span className="tracking-section-eyebrow">
                                ORDER JOURNEY
                            </span>
                            <h2>Order Progress</h2>
                        </div>

                        {status === "delivered" && (
                            <span className="tracking-complete-label">
                                ✓ Completed
                            </span>
                        )}
                    </div>

                    {["cancelled", "expired"].includes(status) ? (
                        <div className="tracking-warning">
                            This order is {formatStatus(status)}.
                            Live delivery tracking is no longer available.
                        </div>
                    ) : (
                        <div className="tracking-timeline">
                            {steps.map((item, index) => {
                                const completed =
                                    step >= 0 && index <= step;

                                const current = index === step;

                                return (
                                    <div
                                        className={[
                                            "timeline-step",
                                            completed ? "completed" : "",
                                            current ? "current" : ""
                                        ].filter(Boolean).join(" ")}
                                        key={item.key}
                                    >
                                        <div className="timeline-icon">
                                            {item.icon}
                                        </div>

                                        <div className="timeline-text">
                                            <strong>{item.label}</strong>

                                            {current && (
                                                <span>
                                                    {status === "delivered"
                                                        ? "Successfully completed"
                                                        : "Current status"}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Delivery map */}
                {isDelivery && (
                    <section className="tracking-section">
                        <div className="tracking-section-heading">
                            <div>
                                <span className="tracking-section-eyebrow">
                                    LIVE LOCATION
                                </span>
                                <h2>Delivery Map</h2>
                            </div>

                            {partnerPosition && (
                                <span className={
                                    locationIsRecent
                                        ? "location-live"
                                        : "location-stale"
                                }>
                                    <span className="location-dot"></span>
                                    {locationIsRecent ? "Live updates" : "Last known location"}
                                </span>
                            )}
                        </div>

                        <p className="tracking-muted">
                            Follow the latest location shared by your delivery partner.
                        </p>

                        {partnerPosition && (
                            <div className="tracking-location-info">
                                <span>🛵 Partner location</span>
                                <strong>
                                    Updated: {formatDate(locationUpdatedAt)}
                                </strong>
                            </div>
                        )}

                        {!partnerPosition && !isFinished && (
                            <div className="tracking-warning">
                                Your delivery partner's location is not available yet.
                                The map will update when location sharing begins.
                            </div>
                        )}

                        {positions.length > 0 ? (
                            <div className="tracking-map">
                                <MapContainer
                                    center={positions[0]}
                                    zoom={13}
                                    scrollWheelZoom={true}
                                    className="tracking-leaflet-map"
                                >
                                    <TileLayer
                                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                    />

                                    <MapUpdater
                                        positions={positions}
                                        partnerPosition={partnerPosition}
                                    />

                                    {restaurantPosition && (
                                        <Marker
                                            position={restaurantPosition}
                                            icon={restaurantIcon}
                                        >
                                            <Popup>
                                                Restaurant pickup location
                                            </Popup>
                                        </Marker>
                                    )}

                                    {customerPosition && (
                                        <Marker
                                            position={customerPosition}
                                            icon={customerIcon}
                                        >
                                            <Popup>
                                                Your delivery destination
                                            </Popup>
                                        </Marker>
                                    )}

                                    {partnerPosition && (
                                        <Marker
                                            position={partnerPosition}
                                            icon={partnerIcon}
                                        >
                                            <Popup>
                                                Delivery partner's latest shared location
                                            </Popup>
                                        </Marker>
                                    )}

                                    {partnerPosition && customerPosition && (
                                        <Polyline
                                            positions={[
                                                partnerPosition,
                                                customerPosition
                                            ]}
                                            color="#16834a"
                                            weight={4}
                                            opacity={0.8}
                                            dashArray="8 9"
                                        />
                                    )}
                                </MapContainer>
                            </div>
                        ) : (
                            <div className="tracking-map-placeholder">
                                <span>🗺️</span>
                                <strong>Map location unavailable</strong>
                                <p>
                                    Location markers will appear when
                                    coordinates are available.
                                </p>
                            </div>
                        )}

                        <div className="tracking-map-legend">
                            <span><i className="legend-restaurant">🏪</i> Restaurant</span>
                            <span><i className="legend-partner">🛵</i> Delivery partner</span>
                            <span><i className="legend-customer">📍</i> Destination</span>
                        </div>

                        <p className="tracking-map-note">
                            The dashed line is a direct visual guide,
                            not a road route or estimated travel time.
                        </p>
                    </section>
                )}

                {/* Delivery partner */}
                {isDelivery && (
                    <section className="tracking-section">
                        <span className="tracking-section-eyebrow">
                            YOUR DELIVERY
                        </span>

                        <h2>Delivery Partner</h2>

                        {tracking.deliveryPartner ? (
                            <div className="partner-card">
                                <div className="partner-avatar">🛵</div>

                                <div className="partner-info">
                                    <strong>
                                        {tracking.deliveryPartner.name ||
                                            "Delivery Partner"}
                                    </strong>
                                    <p>Assigned delivery partner</p>
                                </div>

                                <span className="partner-assigned">
                                    Assigned
                                </span>
                            </div>
                        ) : (
                            <div className="partner-not-assigned">
                                <span>🛵</span>
                                <p>
                                    A delivery partner has not been assigned yet.
                                    Please check again shortly.
                                </p>
                            </div>
                        )}
                    </section>
                )}

                {/* Pickup information */}
                {!isDelivery && (
                    <section className="tracking-section">
                        <span className="tracking-section-eyebrow">
                            COLLECTION DETAILS
                        </span>

                        <h2>Restaurant Pickup</h2>

                        <div className="pickup-info-card">
                            <span>🏪</span>
                            <div>
                                <strong>{restaurantName}</strong>
                                <p>
                                    This is a restaurant pickup order.
                                    You can collect it when the order is ready.
                                </p>
                            </div>
                        </div>
                    </section>
                )}

                {/* Order details */}
                <section className="tracking-section">
                    <span className="tracking-section-eyebrow">
                        ORDER INFORMATION
                    </span>

                    <h2>Order Details</h2>

                    <div className="tracking-details">
                        <div>
                            <span>Food item</span>
                            <strong>{foodName}</strong>
                        </div>

                        <div>
                            <span>Restaurant</span>
                            <strong>{restaurantName}</strong>
                        </div>

                        <div>
                            <span>Quantity</span>
                            <strong>{tracking.quantity ?? 1}</strong>
                        </div>

                        <div>
                            <span>Total amount</span>
                            <strong>
                                ₹{totalAmount.toLocaleString("en-IN", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2
                                })}
                            </strong>
                        </div>

                        <div>
                            <span>Order placed</span>
                            <strong>{formatDate(tracking.createdAt)}</strong>
                        </div>

                        <div>
                            <span>Last checked</span>
                            <strong>{formatDate(lastChecked)}</strong>
                        </div>
                    </div>
                </section>

                {status === "delivered" && (
                    <div className="tracking-finished">
                        <span>💚</span>
                        Your order has been delivered successfully!
                    </div>
                )}

                {["cancelled", "expired"].includes(status) && (
                    <div className="tracking-finished tracking-finished-muted">
                        This order is {formatStatus(status)}.
                    </div>
                )}

                <footer className="tracking-footer">
                    Made with 💚 for a world with less food waste.
                    <Link to="/my-orders">View all your orders</Link>
                </footer>
            </div>
        </div>
    );
}

export default TrackOrder;