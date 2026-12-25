
import "./FoodList.css";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { openRazorpayCheckout } from "../utils/razorpay";

const API_URL = "http://localhost:5000/api";
const BACKEND_URL = "http://localhost:5000";
const DELIVERY_FEE = 30;

function getFoodImageUrl(imageUrl) {
    if (!imageUrl) return "";

    if (/^https?:\/\//i.test(imageUrl)) return imageUrl;

    return `${BACKEND_URL}${imageUrl.startsWith("/") ? "" : "/"}${imageUrl}`;
}

function getUser() {
    try {
        return JSON.parse(localStorage.getItem("user") || "null");
    } catch {
        return null;
    }
}

function getId(value) {
    if (!value) return "";
    return typeof value === "object" ? value._id || value.id || "" : value;
}

function getDateTimeValue(value) {
    if (!value) return "";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";

    const offset = date.getTimezoneOffset() * 60000;
    return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function getDonationStatus(food, requests) {
    const foodId = getId(food._id);

    const relatedRequests = requests.filter(
        (request) => getId(request.food) === foodId
    );

    if (relatedRequests.some((r) => r.status === "completed")) return "COMPLETED";
    if (relatedRequests.some((r) => r.status === "approved")) return "APPROVED";
    if (relatedRequests.some((r) => r.status === "pending")) return "REQUESTED";

    return String(food.status || "available").toUpperCase();
}

function formatDate(value) {
    if (!value) return "Not specified";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? "Not specified"
        : date.toLocaleString();
}

function FoodList() {
    const navigate = useNavigate();

    const token = localStorage.getItem("token");
    const user = getUser();
    const role = user?.role?.toLowerCase();

    const processingRef = useRef(new Set());

    const isRestaurant = role === "restaurant" || role === "admin";
    const isNGO = role === "ngo";
    const isCustomer = role === "customer";

    const [foods, setFoods] = useState([]);
    const [requests, setRequests] = useState([]);
    const [ngoRequests, setNgoRequests] = useState([]);

    const [loading, setLoading] = useState(true);
    const [loadingRequests, setLoadingRequests] = useState(false);

    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const [requestingId, setRequestingId] = useState("");
    const [updatingId, setUpdatingId] = useState("");
    const [deletingId, setDeletingId] = useState("");

    const [requestedIds, setRequestedIds] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [vegetarianOnly, setVegetarianOnly] = useState(false);
    const [sortBy, setSortBy] = useState("default");

    const [editingFood, setEditingFood] = useState(null);
    const [savingEdit, setSavingEdit] = useState(false);

    const [quantities, setQuantities] = useState({});
    const [orderTypes, setOrderTypes] = useState({});
    const [processingFoodId, setProcessingFoodId] = useState("");

    const [savedAddresses, setSavedAddresses] = useState([]);
    const [loadingAddresses, setLoadingAddresses] = useState(false);

    const [editForm, setEditForm] = useState({
        foodName: "",
        foodType: "",
        description: "",
        quantity: "",
        mealcount: "",
        isVegetarian: false,
        expiryTime: "",
        pickupDeadline: ""
    });

    function handleUnauthorized(response) {
        if (response.status === 401) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
            navigate("/login", { replace: true });
            return true;
        }

        return false;
    }

    async function fetchFoods() {
        try {
            setError("");

            let url;

            if (isRestaurant) {
                url = `${API_URL}/food?mine=true`;
            } else if (isCustomer) {
                url = `${API_URL}/food?listingType=sale`;
            } else {
                url = `${API_URL}/food`;
            }

            const headers = {};

            if ((isRestaurant || isCustomer) && token) {
                headers.Authorization = `Bearer ${token}`;
            }

            const response = await fetch(url, { headers });

            if (handleUnauthorized(response)) return;

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to load food listings.");
            }

            setFoods(
                Array.isArray(data)
                    ? data
                    : Array.isArray(data.food)
                        ? data.food
                        : []
            );
        } catch (err) {
            setError(err.message || "Unable to load food listings.");
        } finally {
            setLoading(false);
        }
    }

    async function fetchSavedAddresses() {
        if (!isCustomer || !token) return;

        try {
            setLoadingAddresses(true);

            const response = await fetch(`${API_URL}/addresses`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (handleUnauthorized(response)) return;

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to load saved addresses.");
            }

            setSavedAddresses(
                Array.isArray(data.addresses) ? data.addresses : []
            );
        } catch (err) {
            setError(err.message || "Unable to load saved delivery addresses.");
        } finally {
            setLoadingAddresses(false);
        }
    }

    async function fetchRequests() {
        if (!isRestaurant || !token) return;

        try {
            setLoadingRequests(true);

            const response = await fetch(`${API_URL}/requests`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (handleUnauthorized(response)) return;

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to load requests.");
            }

            setRequests(Array.isArray(data) ? data : data.requests || []);
        } catch (err) {
            setError(err.message || "Unable to load requests.");
        } finally {
            setLoadingRequests(false);
        }
    }

    async function fetchNGORequests() {
        if (!isNGO || !token) return;

        try {
            const response = await fetch(`${API_URL}/requests`, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (handleUnauthorized(response)) return;

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to load your requests.");
            }

            const requestList = Array.isArray(data)
                ? data
                : data.requests || [];

            setNgoRequests(requestList);
            setRequestedIds(
                requestList.map((request) => getId(request.food))
            );
        } catch (err) {
            setError(err.message || "Unable to load your requests.");
        }
    }

    useEffect(() => {
        fetchFoods();

        if (isRestaurant) fetchRequests();
        if (isNGO) fetchNGORequests();
        if (isCustomer) fetchSavedAddresses();
    }, []);

    function handleQuantityChange(foodId, value, maximum) {
        if (value === "") {
            setQuantities((previous) => ({
                ...previous,
                [foodId]: ""
            }));
            return;
        }

        const parsed = Number(value);

        if (!Number.isInteger(parsed) || parsed < 1) return;

        setQuantities((previous) => ({
            ...previous,
            [foodId]: Math.min(parsed, maximum)
        }));
    }

    function handleOrderTypeChange(foodId, value) {
        setOrderTypes((previous) => ({
            ...previous,
            [foodId]: value
        }));

        setError("");
        setMessage("");
    }

    async function handleBuyFood(food) {
        if (!token) {
            navigate("/login", { replace: true });
            return;
        }

        const foodId = food._id;

        if (processingRef.current.has(foodId)) return;

        processingRef.current.add(foodId);

        const availableQuantity = Number(food.availableQuantity ?? 0);
        const selectedQuantity = Number(quantities[foodId] || 1);

        const selectedOrderType =
            orderTypes[foodId] ||
            (food.isPickupAvailable ? "pickup" : "delivery");

        const selectedAddress =
            savedAddresses.find((address) => address.isDefault) ||
            savedAddresses[0];

        const selectedAddressId = selectedAddress?._id || "";

        if (food.listingType !== "sale") {
            setError("This food listing is not available for purchase.");
            processingRef.current.delete(foodId);
            return;
        }

        if (food.status !== "available") {
            setError("This food listing is no longer available.");
            processingRef.current.delete(foodId);
            return;
        }

        if (selectedOrderType === "pickup" && !food.isPickupAvailable) {
            setError("Restaurant pickup is unavailable.");
            processingRef.current.delete(foodId);
            return;
        }

        if (selectedOrderType === "delivery" && !food.isDeliveryAvailable) {
            setError("Home delivery is unavailable.");
            processingRef.current.delete(foodId);
            return;
        }

        if (
            !Number.isInteger(selectedQuantity) ||
            selectedQuantity < 1 ||
            selectedQuantity > availableQuantity
        ) {
            setError("Please select a valid food quantity.");
            processingRef.current.delete(foodId);
            return;
        }

        if (selectedOrderType === "delivery") {
            if (loadingAddresses) {
                setError("Please wait while your saved delivery address loads.");
                processingRef.current.delete(foodId);
                return;
            }

            if (!selectedAddressId) {
                setError("Please add a valid saved delivery address before ordering.");
                processingRef.current.delete(foodId);
                return;
            }
        }

        setProcessingFoodId(foodId);
        setMessage("");
        setError("");

        try {
            const orderResponse = await fetch(`${API_URL}/orders`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    foodId,
                    quantity: selectedQuantity,
                    paymentMethod: "online",
                    orderType: selectedOrderType,
                    ...(selectedOrderType === "delivery" && {
                        addressId: selectedAddressId
                    })
                })
            });

            if (handleUnauthorized(orderResponse)) return;

            const orderData = await orderResponse.json();

            if (!orderResponse.ok) {
                throw new Error(orderData.message || "Unable to create your order.");
            }

            const internalOrderId = orderData.order?._id;

            if (!internalOrderId) {
                throw new Error("Order ID was not returned by the server.");
            }

            const paymentResponse = await fetch(
                `${API_URL}/payments/create-order`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        orderId: internalOrderId
                    })
                }
            );

            if (handleUnauthorized(paymentResponse)) return;

            const paymentData = await paymentResponse.json();

            if (!paymentResponse.ok) {
                throw new Error(
                    paymentData.message || "Unable to initialize online payment."
                );
            }

            if (
                !paymentData.keyId ||
                !paymentData.razorpayOrderId ||
                !paymentData.amount
            ) {
                throw new Error("Invalid payment details received from the server.");
            }

            openRazorpayCheckout(
                paymentData,
                {
                    name: user?.name || "",
                    email: user?.email || "",
                    phone: user?.phone || ""
                },
                async (razorpayResponse) => {
                    try {
                        setError("");
                        setMessage("Payment received. Verifying payment...");

                        const verifyResponse = await fetch(
                            `${API_URL}/payments/verify`,
                            {
                                method: "POST",
                                headers: {
                                    "Content-Type": "application/json",
                                    Authorization: `Bearer ${token}`
                                },
                                body: JSON.stringify({
                                    orderId: internalOrderId,
                                    razorpay_order_id: razorpayResponse.razorpay_order_id,
                                    razorpay_payment_id: razorpayResponse.razorpay_payment_id,
                                    razorpay_signature: razorpayResponse.razorpay_signature
                                })
                            }
                        );

                        if (handleUnauthorized(verifyResponse)) return;

                        const verifyData = await verifyResponse.json();

                        if (!verifyResponse.ok) {
                            throw new Error(
                                verifyData.message || "Payment verification failed."
                            );
                        }

                        setMessage(
                            verifyData.message ||
                            "Payment successful! Your food order is confirmed."
                        );

                        setQuantities((previous) => ({
                            ...previous,
                            [foodId]: 1
                        }));

                        await fetchFoods();
                    } catch (verificationError) {
                        setError(
                            verificationError.message ||
                            "Unable to verify payment. Check your order history."
                        );
                    } finally {
                        processingRef.current.delete(foodId);
                        setProcessingFoodId("");
                    }
                },
                (failureMessage) => {
                    setError(failureMessage || "Payment was not completed.");
                    setMessage("");

                    processingRef.current.delete(foodId);
                    setProcessingFoodId("");

                    fetchFoods();
                }
            );
        } catch (err) {
            setError(err.message || "Unable to process your order.");
            processingRef.current.delete(foodId);
            setProcessingFoodId("");
        }
    }

    async function handleRequest(foodId) {
        if (!token) {
            navigate("/login", { replace: true });
            return;
        }

        try {
            setRequestingId(foodId);
            setMessage("");
            setError("");

            const response = await fetch(`${API_URL}/requests`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({ foodId })
            });

            if (handleUnauthorized(response)) return;

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to request food.");
            }

            setMessage("Food request submitted successfully!");

            await fetchNGORequests();
            await fetchFoods();
        } catch (err) {
            setError(err.message || "Unable to request food.");
        } finally {
            setRequestingId("");
        }
    }

    async function handleRequestUpdate(requestId, status) {
        try {
            setUpdatingId(requestId);
            setMessage("");
            setError("");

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

            if (handleUnauthorized(response)) return;

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to update request.");
            }

            setMessage(`Request ${status} successfully!`);

            await fetchRequests();
            await fetchFoods();
        } catch (err) {
            setError(err.message || "Unable to update request.");
        } finally {
            setUpdatingId("");
        }
    }

    function openEditForm(food) {
        setEditingFood(food);

        setEditForm({
            foodName: food.foodName || "",
            foodType: food.foodType || "",
            description: food.description || "",
            quantity: food.quantity ?? "",
            mealcount: food.mealcount ?? "",
            isVegetarian: Boolean(food.isVegetarian),
            expiryTime: getDateTimeValue(food.expiryTime),
            pickupDeadline: getDateTimeValue(food.pickupDeadline)
        });

        setMessage("");
        setError("");
    }

    function handleEditChange(event) {
        const { name, value, type, checked } = event.target;

        setEditForm((previous) => ({
            ...previous,
            [name]: type === "checkbox" ? checked : value
        }));
    }

    async function handleEditSubmit(event) {
        event.preventDefault();

        if (!editingFood) return;

        if (
            !editForm.foodName.trim() ||
            !editForm.description.trim() ||
            Number(editForm.quantity) <= 0 ||
            Number(editForm.mealcount) <= 0 ||
            !editForm.expiryTime
        ) {
            setError("Please enter valid food listing details.");
            return;
        }

        try {
            setSavingEdit(true);
            setMessage("");
            setError("");

            const response = await fetch(
                `${API_URL}/food/${editingFood._id}`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        ...editForm,
                        foodName: editForm.foodName.trim(),
                        description: editForm.description.trim(),
                        quantity: Number(editForm.quantity),
                        mealcount: Number(editForm.mealcount),
                        pickupDeadline: editForm.pickupDeadline || null
                    })
                }
            );

            if (handleUnauthorized(response)) return;

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to update food listing.");
            }

            setMessage("Food listing updated successfully!");
            setEditingFood(null);

            await fetchFoods();
        } catch (err) {
            setError(err.message || "Unable to update food listing.");
        } finally {
            setSavingEdit(false);
        }
    }

    async function handleDelete(food) {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${food.foodName}"?`
        );

        if (!confirmed) return;

        try {
            setDeletingId(food._id);
            setMessage("");
            setError("");

            const response = await fetch(
                `${API_URL}/food/${food._id}`,
                {
                    method: "DELETE",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (handleUnauthorized(response)) return;

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to delete food listing.");
            }

            setMessage("Food listing deleted successfully!");
            await fetchFoods();
        } catch (err) {
            setError(err.message || "Unable to delete food listing.");
        } finally {
            setDeletingId("");
        }
    }

    const categories = [
        "All",
        ...new Set(foods.map((food) => food.foodType).filter(Boolean))
    ];

    const filteredFoods = foods
        .filter((food) => {
            const search = searchTerm.toLowerCase().trim();

            const matchesSearch =
                food.foodName?.toLowerCase().includes(search) ||
                food.description?.toLowerCase().includes(search) ||
                food.foodType?.toLowerCase().includes(search) ||
                food.restaurant?.name?.toLowerCase().includes(search);

            const matchesCategory =
                selectedCategory === "All" ||
                food.foodType === selectedCategory;

            const matchesVegetarian =
                !vegetarianOnly || Boolean(food.isVegetarian);

            return matchesSearch && matchesCategory && matchesVegetarian;
        })
        .sort((a, b) => {
            if (sortBy === "price-low") {
                return Number(a.salePrice || 0) - Number(b.salePrice || 0);
            }

            if (sortBy === "price-high") {
                return Number(b.salePrice || 0) - Number(a.salePrice || 0);
            }

            if (sortBy === "expiry") {
                return new Date(a.expiryTime || 0) -
                    new Date(b.expiryTime || 0);
            }

            return 0;
        });

    const activeRequests = requests.filter(
        (request) =>
            request.status === "pending" ||
            request.status === "approved"
    );

    const pendingCount = requests.filter(
        (request) => request.status === "pending"
    ).length;

    const donationCount = foods.filter(
        (food) => food.listingType !== "sale"
    ).length;

    const saleCount = foods.filter(
        (food) => food.listingType === "sale"
    ).length;

    const canDelete = (food) => {
        const status = getDonationStatus(food, requests);

        return (
            status === "AVAILABLE" ||
            status === "EXPIRED" ||
            status === "REJECTED"
        );
    };

    function clearFilters() {
        setSearchTerm("");
        setSelectedCategory("All");
        setVegetarianOnly(false);
        setSortBy("default");
    }

    return (
        <div className="bt-food-page">
            <main className="bt-food-main">

                <section className="bt-food-hero">
                    <div>
                        <span className="bt-food-eyebrow">
                            GOOD FOOD. BETTER TOMORROW.
                        </span>

                        <h1>
                            {isRestaurant
                                ? "Your food listings make a difference."
                                : isCustomer
                                    ? "Rescue good food at great prices."
                                    : "Find food. Share hope."}
                        </h1>

                        <p>
                            {isRestaurant
                                ? "Manage your food donations and discounted sales in one place."
                                : isCustomer
                                    ? "Discover surplus food from restaurants, choose your quantity and order online."
                                    : "Discover surplus food and help make every meal count."}
                        </p>

                        {isRestaurant ? (
                            <Link to="/add-food" className="bt-food-primary-link">
                                + Add Food Listing
                            </Link>
                        ) : (
                            <a href="#food-list" className="bt-food-primary-link">
                                Explore Food
                            </a>
                        )}
                    </div>

                    <div className="bt-food-hero-art" aria-hidden="true">
                        <span>🥗</span>
                        <span>🍱</span>
                        <span>🥘</span>
                    </div>
                </section>

                <section className="bt-food-summary">
                    <div className="bt-food-summary-card">
                        <span className="bt-food-summary-icon">🍱</span>
                        <div>
                            <strong>
                                {isRestaurant ? donationCount : foods.length}
                            </strong>
                            <span>
                                {isRestaurant
                                    ? "Food Donations"
                                    : isCustomer
                                        ? "Sale Listings"
                                        : "Available Donations"}
                            </span>
                        </div>
                    </div>

                    {isRestaurant && (
                        <div className="bt-food-summary-card">
                            <span className="bt-food-summary-icon">💰</span>
                            <div>
                                <strong>{saleCount}</strong>
                                <span>Discounted Sales</span>
                            </div>
                        </div>
                    )}

                    <div className="bt-food-summary-card">
                        <span className="bt-food-summary-icon">🤝</span>
                        <div>
                            <strong>
                                {isRestaurant
                                    ? requests.length
                                    : isNGO
                                        ? ngoRequests.length
                                        : "—"}
                            </strong>
                            <span>
                                {isRestaurant
                                    ? "Received requests"
                                    : isNGO
                                        ? "Your requests"
                                        : "Online ordering"}
                            </span>
                        </div>
                    </div>

                    <div className="bt-food-summary-card">
                        <span className="bt-food-summary-icon">⏳</span>
                        <div>
                            <strong>
                                {isRestaurant
                                    ? pendingCount
                                    : isNGO
                                        ? ngoRequests.filter(
                                            (r) => r.status === "pending"
                                        ).length
                                        : "✓"}
                            </strong>
                            <span>
                                {isCustomer ? "Secure checkout" : "Pending requests"}
                            </span>
                        </div>
                    </div>
                </section>

                {message && (
                    <div className="bt-food-alert success">{message}</div>
                )}

                {error && (
                    <div className="bt-food-alert error">{error}</div>
                )}

                {editingFood && (
                    <section className="bt-food-edit-panel">
                        <div className="bt-food-section-heading">
                            <div>
                                <span className="bt-food-eyebrow">MANAGE LISTING</span>
                                <h2>Edit Food Listing</h2>
                            </div>

                            <button
                                type="button"
                                className="bt-food-close"
                                onClick={() => setEditingFood(null)}
                                disabled={savingEdit}
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleEditSubmit} className="bt-food-edit-form">
                            <label>
                                Food Name
                                <input
                                    name="foodName"
                                    value={editForm.foodName}
                                    onChange={handleEditChange}
                                    required
                                />
                            </label>

                            <label>
                                Food Type
                                <input
                                    name="foodType"
                                    value={editForm.foodType}
                                    onChange={handleEditChange}
                                    placeholder="e.g. Indian, Snacks"
                                />
                            </label>

                            <label className="bt-food-full-field">
                                Description
                                <textarea
                                    name="description"
                                    value={editForm.description}
                                    onChange={handleEditChange}
                                    required
                                />
                            </label>

                            <label>
                                Quantity
                                <input
                                    type="number"
                                    name="quantity"
                                    min="1"
                                    value={editForm.quantity}
                                    onChange={handleEditChange}
                                    required
                                />
                            </label>

                            <label>
                                Meal Count
                                <input
                                    type="number"
                                    name="mealcount"
                                    min="1"
                                    value={editForm.mealcount}
                                    onChange={handleEditChange}
                                    required
                                />
                            </label>

                            <label>
                                Expiry Time
                                <input
                                    type="datetime-local"
                                    name="expiryTime"
                                    value={editForm.expiryTime}
                                    onChange={handleEditChange}
                                    required
                                />
                            </label>

                            <label>
                                Pickup Deadline
                                <input
                                    type="datetime-local"
                                    name="pickupDeadline"
                                    value={editForm.pickupDeadline}
                                    onChange={handleEditChange}
                                />
                            </label>

                            <label className="bt-food-checkbox">
                                <input
                                    type="checkbox"
                                    name="isVegetarian"
                                    checked={editForm.isVegetarian}
                                    onChange={handleEditChange}
                                />
                                Vegetarian food
                            </label>

                            <div className="bt-food-edit-actions bt-food-full-field">
                                <button
                                    type="submit"
                                    disabled={savingEdit}
                                    className="bt-food-primary-button"
                                >
                                    {savingEdit ? "Saving..." : "Save Changes"}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setEditingFood(null)}
                                    disabled={savingEdit}
                                    className="bt-food-secondary-button"
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    </section>
                )}

                {isRestaurant && (
                    <section className="bt-food-requests-section">
                        <div className="bt-food-section-heading">
                            <div>
                                <span className="bt-food-eyebrow">STAY UPDATED</span>
                                <h2>Incoming Food Requests</h2>
                                <p>
                                    Review requests from NGOs and update their status.
                                </p>
                            </div>

                            <span className="bt-food-count">
                                {requests.length} requests
                            </span>
                        </div>

                        {loadingRequests ? (
                            <p className="bt-food-empty">Loading requests...</p>
                        ) : requests.length === 0 ? (
                            <p className="bt-food-empty">
                                No NGO requests received yet.
                            </p>
                        ) : (
                            <div className="bt-food-request-grid">
                                {requests.map((request) => {
                                    const foodName =
                                        request.food?.foodName || "Food donation";

                                    const ngoName =
                                        request.ngo?.name ||
                                        request.user?.name ||
                                        request.ngo?.organizationName ||
                                        "NGO";

                                    const ngoEmail =
                                        request.ngo?.email ||
                                        request.user?.email ||
                                        "";

                                    return (
                                        <article
                                            className="bt-food-request-card"
                                            key={request._id}
                                        >
                                            <div className="bt-food-request-top">
                                                <span className="bt-food-request-icon">
                                                    🤝
                                                </span>

                                                <span className={`bt-food-status status-${request.status}`}>
                                                    {request.status}
                                                </span>
                                            </div>

                                            <h3>{foodName}</h3>

                                            <p>
                                                <strong>NGO:</strong> {ngoName}
                                            </p>

                                            {ngoEmail && (
                                                <p>
                                                    <strong>Email:</strong> {ngoEmail}
                                                </p>
                                            )}

                                            <p>
                                                <strong>Requested:</strong>{" "}
                                                {formatDate(request.createdAt)}
                                            </p>

                                            {request.status === "pending" && (
                                                <div className="bt-food-request-actions">
                                                    <button
                                                        onClick={() =>
                                                            handleRequestUpdate(request._id, "approved")
                                                        }
                                                        disabled={updatingId === request._id}
                                                        className="bt-food-primary-button"
                                                    >
                                                        {updatingId === request._id
                                                            ? "Updating..."
                                                            : "Approve"}
                                                    </button>

                                                    <button
                                                        onClick={() =>
                                                            handleRequestUpdate(request._id, "rejected")
                                                        }
                                                        disabled={updatingId === request._id}
                                                        className="bt-food-danger-button"
                                                    >
                                                        Reject
                                                    </button>
                                                </div>
                                            )}

                                            {request.status === "approved" && (
                                                <button
                                                    onClick={() =>
                                                        handleRequestUpdate(request._id, "completed")
                                                    }
                                                    disabled={updatingId === request._id}
                                                    className="bt-food-primary-button"
                                                >
                                                    {updatingId === request._id
                                                        ? "Updating..."
                                                        : "Mark as Completed"}
                                                </button>
                                            )}

                                            {request.status === "completed" && (
                                                <p className="bt-food-completed-note">
                                                    ✓ Donation completed successfully.
                                                </p>
                                            )}
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                )}

                <section className="bt-food-list-section" id="food-list">
                    <div className="bt-food-section-heading">
                        <div>
                            <span className="bt-food-eyebrow">
                                {isRestaurant
                                    ? "YOUR CONTRIBUTION"
                                    : isCustomer
                                        ? "AFFORDABLE FOOD MARKETPLACE"
                                        : "DISCOVER & RESCUE"}
                            </span>

                            <h2>
                                {isRestaurant
                                    ? "Your Food Listings"
                                    : isCustomer
                                        ? "Available Food for Purchase"
                                        : "Explore Available Food"}
                            </h2>

                            <p>
                                {isRestaurant
                                    ? "Keep track of the food you have shared and discounted."
                                    : isCustomer
                                        ? "Choose surplus food, select your ordering method and pay securely online."
                                        : "Find a donation and help prevent good food from going to waste."}
                            </p>
                        </div>

                        <span className="bt-food-count">
                            {filteredFoods.length} results
                        </span>
                    </div>

                    <div className="bt-food-filters">
                        <div className="bt-food-search">
                            <span>⌕</span>
                            <input
                                type="text"
                                placeholder="Search food, description or category..."
                                value={searchTerm}
                                onChange={(event) => setSearchTerm(event.target.value)}
                            />
                        </div>

                        <select
                            value={selectedCategory}
                            onChange={(event) => setSelectedCategory(event.target.value)}
                            aria-label="Filter by food category"
                        >
                            {categories.map((category) => (
                                <option key={category} value={category}>
                                    {category === "All" ? "All Categories" : category}
                                </option>
                            ))}
                        </select>

                        <select
                            value={sortBy}
                            onChange={(event) => setSortBy(event.target.value)}
                            aria-label="Sort food listings"
                        >
                            <option value="default">Sort By: Recommended</option>
                            <option value="price-low">Price: Low to High</option>
                            <option value="price-high">Price: High to Low</option>
                            <option value="expiry">Expiry: Earliest First</option>
                        </select>

                        <label className="bt-food-veg-filter">
                            <input
                                type="checkbox"
                                checked={vegetarianOnly}
                                onChange={(event) => setVegetarianOnly(event.target.checked)}
                            />
                            Vegetarian only
                        </label>
                    </div>

                    {loading ? (
                        <div className="bt-food-empty">
                            <span>🍽️</span>
                            <h3>Loading food listings...</h3>
                        </div>
                    ) : filteredFoods.length === 0 ? (
                        <div className="bt-food-empty">
                            <span>🥗</span>
                            <h3>No food listings found</h3>

                            <p>
                                {foods.length === 0
                                    ? "There are no food listings available right now."
                                    : "Try changing your search or filters."}
                            </p>

                            <button
                                className="bt-food-secondary-button"
                                onClick={clearFilters}
                            >
                                Clear Filters
                            </button>
                        </div>
                    ) : (
                        <div className="bt-food-grid">
                            {filteredFoods.map((food) => {
                                const status = isRestaurant
                                    ? getDonationStatus(food, requests)
                                    : "AVAILABLE";

                                const hasActiveRequest = activeRequests.some(
                                    (request) =>
                                        getId(request.food) === getId(food._id)
                                );

                                const hasRequested = requestedIds.includes(
                                    getId(food._id)
                                );

                                const ngoRequest = ngoRequests.find(
                                    (request) =>
                                        getId(request.food) === getId(food._id)
                                );

                                const availableQuantity = Number(
                                    food.availableQuantity ?? 0
                                );

                                const selectedQuantity = Number(
                                    quantities[food._id] || 1
                                );

                                const selectedOrderType =
                                    orderTypes[food._id] ||
                                    (food.isPickupAvailable ? "pickup" : "delivery");

                                const unitPrice = Number(food.salePrice || 0);
                                const subtotal = unitPrice * selectedQuantity;

                                const deliveryFee =
                                    selectedOrderType === "delivery"
                                        ? DELIVERY_FEE
                                        : 0;

                                const estimatedTotal = subtotal + deliveryFee;
                                const isSale = food.listingType === "sale";

                                // Sale inventory is displayed using remaining stock.
                                // Donation quantities continue using the original listing quantity.
                                const displayQuantity = isSale
                                    ? availableQuantity
                                    : Number(food.quantity || 0);

                                // Meals available scales with remaining sale inventory.
                                const displayMeals = isSale
                                    ? availableQuantity * Number(food.mealcount || 1)
                                    : Number(food.mealcount || 0);

                                return (
                                    <article
                                        className={`bt-food-card ${
                                            isSale
                                                ? "bt-food-sale-card"
                                                : "bt-food-donation-card"
                                        }`}
                                        key={food._id}
                                    >
                                        <div
                                            className={`bt-food-card-visual ${
                                                isSale
                                                    ? "bt-food-sale-visual"
                                                    : "bt-food-donation-visual"
                                            }`}
                                        >
                                            {food.imageUrl ? (
                                                <img
                                                    src={getFoodImageUrl(food.imageUrl)}
                                                    alt={food.foodName}
                                                    className="bt-food-card-image"
                                                    loading="lazy"
                                                    onError={(event) => {
                                                        event.currentTarget.style.display = "none";
                                                    }}
                                                />
                                            ) : (
                                                <span className="bt-food-card-emoji">
                                                    🍲
                                                </span>
                                            )}

                                            <span className="bt-food-category">
                                                {food.foodType || "Food"}
                                            </span>

                                            <span
                                                className={`bt-food-listing-badge ${
                                                    isSale
                                                        ? "bt-food-sale-badge"
                                                        : "bt-food-donation-badge"
                                                }`}
                                            >
                                                {isSale ? "FOR SALE" : "DONATION"}
                                            </span>

                                            {isRestaurant && (
                                                <span className={`bt-food-status status-${status.toLowerCase()}`}>
                                                    {status}
                                                </span>
                                            )}
                                        </div>

                                        <div className="bt-food-card-body">
                                            <div className="bt-food-card-title">
                                                <h3>{food.foodName}</h3>

                                                <span className={
                                                    food.isVegetarian
                                                        ? "bt-food-veg"
                                                        : "bt-food-nonveg"
                                                }>
                                                    {food.isVegetarian ? "🟢 Veg" : "🔴 Non-veg"}
                                                </span>
                                            </div>

                                            <div className="bt-food-restaurant-name">
                                                <span>🏪</span>
                                                <span>
                                                    {food.restaurant?.name || "Restaurant"}
                                                </span>
                                            </div>

                                            <p className="bt-food-description">
                                                {food.description || "No description provided."}
                                            </p>

                                            <div className="bt-food-details">
                                                <div>
                                                    <span>🍱</span>
                                                    <p>
                                                        <strong>{displayQuantity}</strong>
                                                        <small>
                                                            {isSale
                                                                ? "Available Quantity"
                                                                : "Quantity"}
                                                        </small>
                                                    </p>
                                                </div>

                                                <div>
                                                    <span>👥</span>
                                                    <p>
                                                        <strong>{displayMeals}</strong>
                                                        <small>
                                                            {isSale
                                                                ? "Meals Available"
                                                                : "Meals"}
                                                        </small>
                                                    </p>
                                                </div>
                                            </div>

                                            {isCustomer && (
                                                <div className="bt-food-date">
                                                    <span>📦</span>
                                                    <p>
                                                        <small>Available stock</small>
                                                        <strong>{availableQuantity}</strong>
                                                    </p>
                                                </div>
                                            )}

                                            {isCustomer && (
                                                <div className="bt-food-date">
                                                    <span>💰</span>
                                                    <p>
                                                        <small>Discounted price per item</small>
                                                        <strong>₹{unitPrice.toFixed(2)}</strong>

                                                        {food.originalPrice > unitPrice && (
                                                            <small>
                                                                <del>
                                                                    ₹{Number(food.originalPrice).toFixed(2)}
                                                                </del>
                                                            </small>
                                                        )}
                                                    </p>
                                                </div>
                                            )}

                                            <div className="bt-food-date">
                                                <span>⌛</span>
                                                <p>
                                                    <small>Expiry</small>
                                                    <strong>{formatDate(food.expiryTime)}</strong>
                                                </p>
                                            </div>

                                            {food.pickupDeadline && (
                                                <div className="bt-food-date">
                                                    <span>📍</span>
                                                    <p>
                                                        <small>Pickup deadline</small>
                                                        <strong>{formatDate(food.pickupDeadline)}</strong>
                                                    </p>
                                                </div>
                                            )}

                                            <div className="bt-food-card-actions">
                                                {isRestaurant ? (
                                                    <>
                                                        {status === "AVAILABLE" && (
                                                            <button
                                                                onClick={() => openEditForm(food)}
                                                                className="bt-food-secondary-button"
                                                            >
                                                                Edit
                                                            </button>
                                                        )}

                                                        {canDelete(food) && !hasActiveRequest && (
                                                            <button
                                                                onClick={() => handleDelete(food)}
                                                                disabled={deletingId === food._id}
                                                                className="bt-food-danger-button"
                                                            >
                                                                {deletingId === food._id
                                                                    ? "Deleting..."
                                                                    : "Delete"}
                                                            </button>
                                                        )}

                                                        {["COMPLETED", "APPROVED", "REQUESTED"].includes(status) && (
                                                            <p className="bt-food-locked-note">
                                                                This donation is not currently editable.
                                                            </p>
                                                        )}
                                                    </>
                                                ) : isNGO ? (
                                                    <div className="bt-food-ngo-action">
                                                        <button
                                                            onClick={() => handleRequest(food._id)}
                                                            disabled={
                                                                requestingId === food._id ||
                                                                hasRequested
                                                            }
                                                            className="bt-food-primary-button"
                                                        >
                                                            {hasRequested
                                                                ? "Request Submitted"
                                                                : requestingId === food._id
                                                                    ? "Requesting..."
                                                                    : "Request This Food"}
                                                        </button>

                                                        {ngoRequest && (
                                                            <span className={`bt-food-status status-${ngoRequest.status}`}>
                                                                Your request: {ngoRequest.status}
                                                            </span>
                                                        )}
                                                    </div>
                                                ) : isCustomer ? (
                                                    <div className="bt-food-ngo-action">
                                                        <label>
                                                            Select quantity
                                                            <input
                                                                type="number"
                                                                min="1"
                                                                max={availableQuantity}
                                                                value={quantities[food._id] ?? 1}
                                                                onChange={(event) =>
                                                                    handleQuantityChange(
                                                                        food._id,
                                                                        event.target.value,
                                                                        availableQuantity
                                                                    )
                                                                }
                                                                disabled={
                                                                    processingFoodId === food._id ||
                                                                    availableQuantity < 1
                                                                }
                                                            />
                                                        </label>

                                                        <div className="bt-order-type-selector">
                                                            <strong>Choose ordering method</strong>

                                                            <label>
                                                                <input
                                                                    type="radio"
                                                                    name={`order-${food._id}`}
                                                                    value="pickup"
                                                                    checked={selectedOrderType === "pickup"}
                                                                    onChange={() =>
                                                                        handleOrderTypeChange(food._id, "pickup")
                                                                    }
                                                                    disabled={
                                                                        !food.isPickupAvailable ||
                                                                        processingFoodId === food._id
                                                                    }
                                                                />
                                                                🏪 Restaurant Pickup

                                                                {!food.isPickupAvailable && (
                                                                    <small>Not available</small>
                                                                )}
                                                            </label>

                                                            <label>
                                                                <input
                                                                    type="radio"
                                                                    name={`order-${food._id}`}
                                                                    value="delivery"
                                                                    checked={selectedOrderType === "delivery"}
                                                                    onChange={() =>
                                                                        handleOrderTypeChange(food._id, "delivery")
                                                                    }
                                                                    disabled={
                                                                        !food.isDeliveryAvailable ||
                                                                        processingFoodId === food._id
                                                                    }
                                                                />
                                                                🚚 Home Delivery

                                                                {!food.isDeliveryAvailable && (
                                                                    <small>Not available</small>
                                                                )}
                                                            </label>
                                                        </div>

                                                        {selectedOrderType === "delivery" && (
                                                            <div className="bt-food-date">
                                                                <span>🏠</span>
                                                                <p>
                                                                    <small>Delivery address</small>

                                                                    {loadingAddresses ? (
                                                                        <strong>Loading saved address...</strong>
                                                                    ) : savedAddresses.length > 0 ? (
                                                                        <>
                                                                            <strong>
                                                                                {(
                                                                                    savedAddresses.find((address) => address.isDefault) ||
                                                                                    savedAddresses[0]
                                                                                ).houseNumber}{" "}
                                                                                {(
                                                                                    savedAddresses.find((address) => address.isDefault) ||
                                                                                    savedAddresses[0]
                                                                                ).street}
                                                                            </strong>

                                                                            <small>
                                                                                {(
                                                                                    savedAddresses.find((address) => address.isDefault) ||
                                                                                    savedAddresses[0]
                                                                                ).city}
                                                                                {", "}
                                                                                {(
                                                                                    savedAddresses.find((address) => address.isDefault) ||
                                                                                    savedAddresses[0]
                                                                                ).postalCode}
                                                                            </small>
                                                                        </>
                                                                    ) : (
                                                                        <strong>
                                                                            No saved address found. Add an address before ordering.
                                                                        </strong>
                                                                    )}
                                                                </p>
                                                            </div>
                                                        )}

                                                        <div className="bt-order-price-summary">
                                                            <div>
                                                                <span>Food subtotal</span>
                                                                <strong>₹{subtotal.toFixed(2)}</strong>
                                                            </div>

                                                            <div>
                                                                <span>Delivery fee</span>
                                                                <strong>
                                                                    {deliveryFee === 0
                                                                        ? "Free"
                                                                        : `₹${deliveryFee.toFixed(2)}`}
                                                                </strong>
                                                            </div>

                                                            <div className="bt-order-grand-total">
                                                                <span>Estimated total</span>
                                                                <strong>₹{estimatedTotal.toFixed(2)}</strong>
                                                            </div>
                                                        </div>

                                                        <button
                                                            onClick={() => handleBuyFood(food)}
                                                            disabled={
                                                                processingFoodId === food._id ||
                                                                availableQuantity < 1 ||
                                                                (
                                                                    selectedOrderType === "pickup" &&
                                                                    !food.isPickupAvailable
                                                                ) ||
                                                                (
                                                                    selectedOrderType === "delivery" &&
                                                                    (
                                                                        !food.isDeliveryAvailable ||
                                                                        loadingAddresses ||
                                                                        savedAddresses.length === 0
                                                                    )
                                                                )
                                                            }
                                                            className="bt-food-primary-button"
                                                        >
                                                            {processingFoodId === food._id
                                                                ? "Processing Payment..."
                                                                : loadingAddresses &&
                                                                    selectedOrderType === "delivery"
                                                                    ? "Loading Address..."
                                                                    : availableQuantity < 1
                                                                        ? "Out of Stock"
                                                                        : "Continue to Payment"}
                                                        </button>

                                                        <small>
                                                            🔒 Secure online payment through Razorpay
                                                        </small>
                                                    </div>
                                                ) : (
                                                    <Link to="/login" className="bt-food-primary-link">
                                                        Login to Continue
                                                    </Link>
                                                )}
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>

                <footer className="bt-food-footer">
                    <span>🍃</span>
                    Every meal saved makes a difference.
                </footer>
            </main>
        </div>
    );
}

export default FoodList;
