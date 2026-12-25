import "./NGOLocationMap.css";
import { useEffect } from "react";
import {
    MapContainer,
    TileLayer,
    Marker,
    useMap,
    useMapEvents
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Custom marker icon to avoid missing marker images in Vite.
const markerIcon = L.divIcon({
    className: "ngo-map-marker",
    html: '<div class="ngo-map-marker-inner"></div>',
    iconSize: [24, 24],
    iconAnchor: [12, 12]
});

function MapClickHandler({ onLocationSelect }) {
    useMapEvents({
        click(event) {
            onLocationSelect({
                latitude: event.latlng.lat,
                longitude: event.latlng.lng
            });
        }
    });

    return null;
}

function MapCenter({ position }) {
    const map = useMap();

    useEffect(() => {
        if (position) {
            map.flyTo(position, 15, { duration: 0.8 });
        }
    }, [position, map]);

    return null;
}

export default function NGOLocationMap({
    latitude,
    longitude,
    onLocationSelect
}) {
    const hasCoordinates =
        latitude !== "" &&
        longitude !== "" &&
        Number.isFinite(Number(latitude)) &&
        Number.isFinite(Number(longitude)) &&
        Number(latitude) >= -90 &&
        Number(latitude) <= 90 &&
        Number(longitude) >= -180 &&
        Number(longitude) <= 180;

    const position = hasCoordinates
        ? [Number(latitude), Number(longitude)]
        : null;

    const defaultCenter = [20.5937, 78.9629];

    const handleCurrentLocation = () => {
        if (!navigator.geolocation) {
            alert("Geolocation is not supported by your browser.");
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (location) => {
                onLocationSelect({
                    latitude: location.coords.latitude,
                    longitude: location.coords.longitude
                });
            },
            () => {
                alert(
                    "Unable to get your location. Please allow location access or select a point on the map."
                );
            },
            {
                enableHighAccuracy: true,
                timeout: 10000
            }
        );
    };

    return (
        <div className="ngo-map-wrapper">
            <div className="ngo-map-heading">
                <div>
                    <h3>Select NGO Location</h3>
                    <p>Click on the map to mark your organization's location.</p>
                </div>

                <button
                    type="button"
                    className="ngo-map-current-btn"
                    onClick={handleCurrentLocation}
                >
                    📍 Use My Location
                </button>
            </div>

            <MapContainer
                center={position || defaultCenter}
                zoom={position ? 15 : 5}
                scrollWheelZoom={true}
                className="ngo-leaflet-map"
            >
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <MapClickHandler onLocationSelect={onLocationSelect} />

                {position && (
                    <>
                        <Marker position={position} icon={markerIcon} />
                        <MapCenter position={position} />
                    </>
                )}
            </MapContainer>

            {position && (
                <div className="ngo-map-coordinates">
                    <span>Latitude: {Number(latitude).toFixed(6)}</span>
                    <span>Longitude: {Number(longitude).toFixed(6)}</span>
                </div>
            )}
        </div>
    );
}
