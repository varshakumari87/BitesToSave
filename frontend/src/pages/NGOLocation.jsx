
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import NGOLocationMap from "../components/NGOLocationMap";
import "./NGOLocation.css";

const API_URL = "http://localhost:5000/api";

function NGOLocation() {
    const navigate = useNavigate();

    const [address, setAddress] = useState("");
    const [latitude, setLatitude] = useState("");
    const [longitude, setLongitude] = useState("");

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchLocation = async () => {
            try {
                const token = localStorage.getItem("token");
                const user = JSON.parse(
                    localStorage.getItem("user") || "{}"
                );

                if (!token || user.role !== "ngo") {
                    navigate("/login");
                    return;
                }

                const response = await fetch(
                    `${API_URL}/ngo-location`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`
                        }
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "Unable to load location."
                    );
                }

                if (data.location) {
                    setAddress(data.location.address || "");
                    setLatitude(
                        String(data.location.latitude ?? "")
                    );
                    setLongitude(
                        String(data.location.longitude ?? "")
                    );
                }
            } catch (err) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        fetchLocation();
    }, [navigate]);

    const handleMapLocationSelect = ({ latitude, longitude }) => {
        setLatitude(String(Number(latitude.toFixed(6))));
        setLongitude(String(Number(longitude.toFixed(6))));
        setMessage("");
        setError("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        setMessage("");
        setError("");

        const lat = Number(latitude);
        const lng = Number(longitude);

        if (
            !address.trim() ||
            latitude.trim() === "" ||
            longitude.trim() === "" ||
            !Number.isFinite(lat) ||
            !Number.isFinite(lng) ||
            lat < -90 ||
            lat > 90 ||
            lng < -180 ||
            lng > 180
        ) {
            setError(
                "Enter a valid address, latitude and longitude."
            );
            return;
        }

        try {
            setSaving(true);

            const token = localStorage.getItem("token");

            const response = await fetch(
                `${API_URL}/ngo-location`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        address: address.trim(),
                        latitude: lat,
                        longitude: lng
                    })
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to save location."
                );
            }

            setMessage("NGO location saved successfully.");

            if (data.location) {
                setLatitude(String(data.location.latitude));
                setLongitude(String(data.location.longitude));
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="ngo-location-loading">
                <div className="ngo-loading-spinner"></div>
                <p>Loading your organization location...</p>
            </div>
        );
    }

    return (
        <main className="ngo-location-page">
            <div className="ngo-location-container">

                <button
                    type="button"
                    className="ngo-location-back"
                    onClick={() => navigate("/dashboard")}
                >
                    <span>←</span> Back to Dashboard
                </button>

                <section className="ngo-location-hero">
                    <div className="ngo-location-hero-content">
                        <span className="ngo-location-eyebrow">
                            ORGANIZATION PROFILE
                        </span>

                        <h1>
                            Your location.
                            <br />
                            <span>More food saved.</span>
                        </h1>

                        <p>
                            Help us connect your organization with
                            nearby restaurants and available food
                            donations by setting your location.
                        </p>
                    </div>

                    <div className="ngo-location-hero-art">
                        <div className="ngo-location-art-circle">
                            <span>📍</span>
                        </div>
                        <div className="ngo-location-art-caption">
                            <span>LOCAL CONNECTIONS</span>
                            <strong>Good food, closer to you.</strong>
                        </div>
                    </div>
                </section>

                <section className="ngo-location-card">

                    <div className="ngo-location-card-heading">
                        <div>
                            <span className="ngo-location-step">
                                LOCATION DETAILS
                            </span>
                            <h2>Set your NGO location</h2>
                            <p>
                                Add your address and mark the exact
                                location on the map.
                            </p>
                        </div>

                        <div className="ngo-location-pin-icon">
                            <span>⌖</span>
                        </div>
                    </div>

                    {message && (
                        <div
                            className="ngo-location-alert ngo-location-success"
                            role="status"
                        >
                            <span>✓</span>
                            {message}
                        </div>
                    )}

                    {error && (
                        <div
                            className="ngo-location-alert ngo-location-error"
                            role="alert"
                        >
                            <span>!</span>
                            {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit}>

                        <div className="ngo-location-form-section">
                            <label htmlFor="ngo-address">
                                Organization address
                                <span className="ngo-required">*</span>
                            </label>

                            <textarea
                                id="ngo-address"
                                value={address}
                                onChange={(e) => {
                                    setAddress(e.target.value);
                                    setMessage("");
                                    setError("");
                                }}
                                placeholder="Enter your NGO name, street, area, city and PIN code..."
                                maxLength={300}
                                required
                            />

                            <span className="ngo-location-field-hint">
                                Use your organization's complete address
                                so food donors can identify your location.
                            </span>
                        </div>

                        <div className="ngo-location-map-section">
                            <div className="ngo-location-section-heading">
                                <div>
                                    <span className="ngo-location-step">
                                        PINPOINT YOUR LOCATION
                                    </span>
                                    <h3>Choose on the map</h3>
                                    <p>
                                        Click anywhere on the map to place
                                        your location marker.
                                    </p>
                                </div>

                                <span className="ngo-map-live-label">
                                    <span></span>
                                    INTERACTIVE MAP
                                </span>
                            </div>

                            <NGOLocationMap
                                latitude={latitude}
                                longitude={longitude}
                                onLocationSelect={handleMapLocationSelect}
                            />
                        </div>

                        <div className="ngo-location-coordinate-section">
                            <div className="ngo-location-section-heading">
                                <div>
                                    <span className="ngo-location-step">
                                        LOCATION COORDINATES
                                    </span>
                                    <h3>Verify your coordinates</h3>
                                    <p>
                                        These values update automatically
                                        when you select a map location.
                                    </p>
                                </div>
                            </div>

                            <div className="ngo-location-coordinate-fields">
                                <div className="ngo-coordinate-field">
                                    <label htmlFor="ngo-latitude">
                                        Latitude
                                    </label>
                                    <input
                                        id="ngo-latitude"
                                        type="number"
                                        step="any"
                                        min="-90"
                                        max="90"
                                        value={latitude}
                                        onChange={(e) => {
                                            setLatitude(e.target.value);
                                            setMessage("");
                                            setError("");
                                        }}
                                        placeholder="e.g. 12.971600"
                                        required
                                    />
                                </div>

                                <div className="ngo-coordinate-field">
                                    <label htmlFor="ngo-longitude">
                                        Longitude
                                    </label>
                                    <input
                                        id="ngo-longitude"
                                        type="number"
                                        step="any"
                                        min="-180"
                                        max="180"
                                        value={longitude}
                                        onChange={(e) => {
                                            setLongitude(e.target.value);
                                            setMessage("");
                                            setError("");
                                        }}
                                        placeholder="e.g. 77.594600"
                                        required
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="ngo-location-note">
                            <span>ⓘ</span>
                            <p>
                                Please ensure the marker represents your
                                organization's actual location. Accurate
                                coordinates help us recommend nearby food
                                donations.
                            </p>
                        </div>

                        <div className="ngo-location-form-footer">
                            <button
                                type="button"
                                className="ngo-location-cancel"
                                onClick={() => navigate("/dashboard")}
                                disabled={saving}
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                className="ngo-location-save"
                                disabled={saving}
                            >
                                {saving ? (
                                    <>
                                        <span className="ngo-button-spinner"></span>
                                        Saving location...
                                    </>
                                ) : (
                                    <>
                                        Save NGO Location
                                        <span>→</span>
                                    </>
                                )}
                            </button>
                        </div>

                    </form>
                </section>

                <p className="ngo-location-footer-note">
                    Together, we're making surplus food reach the people
                    who need it most.
                </p>

            </div>
        </main>
    );
}

export default NGOLocation;
