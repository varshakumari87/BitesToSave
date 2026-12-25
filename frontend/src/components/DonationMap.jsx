import "./DonationMap.css";
import { useEffect } from "react";
import {
    MapContainer,
    TileLayer,
    Marker,
    Popup,
    useMap
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const markerIcon = L.divIcon({
    className: "donation-map-marker",
    html: '<div class="donation-map-marker-inner"></div>',
    iconSize: [24, 24],
    iconAnchor: [12, 12]
});

function MapBounds({ locations }) {
    const map = useMap();

    useEffect(() => {
        if (locations.length === 1) {
            map.setView(locations[0].position, 13);
        } else if (locations.length > 1) {
            const bounds = L.latLngBounds(
                locations.map(item => item.position)
            );

            map.fitBounds(bounds, {
                padding: [40, 40],
                maxZoom: 13
            });
        }
    }, [locations, map]);

    return null;
}

function DonationMap({ recommendations = [] }) {
    const locations = recommendations
        .map(food => {
            const coordinates =
                food.restaurant?.restaurantLocation?.coordinates;

            if (
                !Array.isArray(coordinates) ||
                coordinates.length !== 2
            ) {
                return null;
            }

            const longitude = Number(coordinates[0]);
            const latitude = Number(coordinates[1]);

            if (
                !Number.isFinite(latitude) ||
                !Number.isFinite(longitude) ||
                latitude < -90 ||
                latitude > 90 ||
                longitude < -180 ||
                longitude > 180
            ) {
                return null;
            }

            return {
                id: food._id,
                food,
                position: [latitude, longitude]
            };
        })
        .filter(Boolean);

    if (locations.length === 0) {
        return (
            <div className="bt-donation-map-empty">
                <span>📍</span>
                <strong>Map locations unavailable</strong>
                <p>
                    Restaurant location coordinates are not available
                    for these recommendations yet.
                </p>
            </div>
        );
    }

    return (
        <section className="bt-donation-map-section">
            <div className="bt-donation-map-heading">
                <div>
                    <span>LOCATION-BASED DISCOVERY</span>
                    <h3>Nearby Food Donations</h3>
                    <p>
                        Explore recommended restaurants on the map.
                        Select a marker to view its donation details.
                    </p>
                </div>

                <span className="bt-donation-map-count">
                    {locations.length} locations
                </span>
            </div>

            <MapContainer
                center={locations[0].position}
                zoom={12}
                scrollWheelZoom={true}
                className="bt-donation-map"
            >
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                <MapBounds locations={locations} />

                {locations.map(({ id, food, position }) => (
                    <Marker
                        key={id}
                        position={position}
                        icon={markerIcon}
                    >
                        <Popup>
                            <div className="bt-donation-popup">
                                <strong>{food.foodName}</strong>

                                <p>
                                    🏪 {food.restaurant?.name || "Restaurant"}
                                </p>

                                <p>
                                    📦 Quantity: {
                                        food.availableQuantity ??
                                        food.quantity ??
                                        0
                                    }
                                </p>

                                <p>
                                    📍 Distance: {
                                        food.distanceKm != null
                                            ? `${Number(food.distanceKm).toFixed(2)} km`
                                            : "Unavailable"
                                    }
                                </p>

                                <p>
                                    ⏰ Expires: {
                                        food.expiryTime
                                            ? new Date(
                                                food.expiryTime
                                            ).toLocaleString("en-IN")
                                            : "Not available"
                                    }
                                </p>
                            </div>
                        </Popup>
                    </Marker>
                ))}
            </MapContainer>

            <p className="bt-donation-map-note">
                Distances are approximate straight-line distances,
                not road travel distances.
            </p>
        </section>
    );
}

export default DonationMap;
