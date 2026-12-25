
import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";

const API_URL = "http://localhost:5000/api";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const ALLOWED_IMAGE_TYPES = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp"
];

const initialFormData = {
    listingType: "donation",
    foodName: "",
    foodType: "",
    description: "",
    quantity: "",
    mealcount: "",
    isVegetarian: false,
    originalPrice: "",
    salePrice: "",
    expiryTime: "",
    pickupDeadline: ""
};

function AddFood() {
    const navigate = useNavigate();
    const imageInputRef = useRef(null);

    // Prevent outdated AI responses from overwriting newer input.
    const aiRequestId = useRef(0);

    const [formData, setFormData] = useState(initialFormData);
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState("");

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [aiLoading, setAiLoading] = useState(false);
    const [aiGenerated, setAiGenerated] = useState(false);

    useEffect(() => {
        if (!localStorage.getItem("token")) {
            navigate("/login", { replace: true });
        }
    }, [navigate]);

    // Clean up temporary image preview URLs.
    useEffect(() => {
        return () => {
            if (imagePreview) {
                URL.revokeObjectURL(imagePreview);
            }
        };
    }, [imagePreview]);

    // Invalidate pending AI requests when the page unmounts.
    useEffect(() => {
        return () => {
            aiRequestId.current += 1;
        };
    }, []);

    const getMinDateTime = () => {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        return now.toISOString().slice(0, 16);
    };

    const handleLogout = () => {
        aiRequestId.current += 1;

        localStorage.removeItem("token");
        localStorage.removeItem("user");

        navigate("/", { replace: true });
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;

        // Food name, category or description changes invalidate
        // any pending AI generation request.
        if (
            ["foodName", "foodType", "description"].includes(name)
        ) {
            aiRequestId.current += 1;
            setAiLoading(false);
            setAiGenerated(false);
        }

        setFormData((previous) => ({
            ...previous,
            [name]: type === "checkbox" ? checked : value
        }));

        setMessage("");
        setError("");
    };

    // --------------------------------------------------
    // IMAGE UPLOAD
    // --------------------------------------------------

    const handleImageChange = (e) => {
        const file = e.target.files?.[0];

        setError("");
        setMessage("");

        if (!file) return;

        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
            setError(
                "Only JPG, JPEG, PNG and WebP images are allowed."
            );

            e.target.value = "";
            return;
        }

        if (file.size > MAX_IMAGE_SIZE) {
            setError("Image size must not exceed 5 MB.");
            e.target.value = "";
            return;
        }

        setImageFile(file);
        setImagePreview(URL.createObjectURL(file));
    };

    const handleRemoveImage = () => {
        setImageFile(null);
        setImagePreview("");

        if (imageInputRef.current) {
            imageInputRef.current.value = "";
        }
    };

    // --------------------------------------------------
    // AI DESCRIPTION GENERATOR
    // --------------------------------------------------

    const handleGenerateDescription = async () => {
        setMessage("");
        setError("");

        const currentToken = localStorage.getItem("token");

        if (!currentToken) {
            navigate("/login", { replace: true });
            return;
        }

        const foodName = formData.foodName.trim();
        const foodType = formData.foodType.trim();

        if (!foodName) {
            setError("Please enter the food name first.");
            return;
        }

        if (foodName.length > 100 || foodType.length > 60) {
            setError(
                "Please check the food name and category length."
            );
            return;
        }

        const requestId = ++aiRequestId.current;

        setAiLoading(true);
        setAiGenerated(false);

        try {
            const response = await fetch(
                `${API_URL}/ai/food-description`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${currentToken}`
                    },
                    body: JSON.stringify({
                        foodName,
                        foodType
                    })
                }
            );

            let data = {};

            try {
                data = await response.json();
            } catch {
                throw new Error(
                    "Invalid response received from the server."
                );
            }

            // Ignore the result if the user has changed the
            // food name, category or description meanwhile.
            if (requestId !== aiRequestId.current) {
                return;
            }

            if (response.status === 401) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");

                navigate("/login", { replace: true });
                return;
            }

            if (response.status === 429) {
                throw new Error(
                    data.message ||
                    "AI request limit reached. Please try again later."
                );
            }

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    "Unable to generate AI description."
                );
            }

            if (
                typeof data.description !== "string" ||
                !data.description.trim()
            ) {
                throw new Error(
                    "AI returned an empty description."
                );
            }

            if (data.description.trim().length > 1000) {
                throw new Error(
                    "Generated description exceeds the allowed length."
                );
            }

            setFormData((previous) => ({
                ...previous,
                description: data.description.trim()
            }));

            setAiGenerated(true);

            setMessage(
                "AI description generated successfully! You can edit it before publishing."
            );

        } catch (err) {
            if (requestId === aiRequestId.current) {
                setError(
                    err.message ||
                    "Unable to connect to AI service."
                );
            }
        } finally {
            if (requestId === aiRequestId.current) {
                setAiLoading(false);
            }
        }
    };

    // --------------------------------------------------
    // PUBLISH FOOD LISTING
    // --------------------------------------------------

    const handleSubmit = async (e) => {
        e.preventDefault();

        setMessage("");
        setError("");

        const currentToken = localStorage.getItem("token");

        if (!currentToken) {
            navigate("/login", { replace: true });
            return;
        }

        const {
            listingType,
            foodName,
            foodType,
            description,
            quantity,
            mealcount,
            originalPrice,
            salePrice,
            expiryTime,
            pickupDeadline
        } = formData;

        if (
            !foodName.trim() ||
            !foodType.trim() ||
            !description.trim() ||
            Number(quantity) <= 0 ||
            Number(mealcount) <= 0 ||
            !expiryTime ||
            !pickupDeadline
        ) {
            setError("Please complete all required fields.");
            return;
        }

        if (
            !Number.isInteger(Number(quantity)) ||
            !Number.isInteger(Number(mealcount))
        ) {
            setError(
                "Quantity and number of meals must be whole numbers."
            );
            return;
        }

        if (description.trim().length > 1000) {
            setError(
                "Description must not exceed 1000 characters."
            );
            return;
        }

        if (new Date(expiryTime) <= new Date()) {
            setError(
                "Food expiry time must be in the future."
            );
            return;
        }

        if (new Date(pickupDeadline) <= new Date()) {
            setError(
                "Pickup deadline must be in the future."
            );
            return;
        }

        if (new Date(pickupDeadline) > new Date(expiryTime)) {
            setError(
                "Pickup deadline cannot be later than expiry time."
            );
            return;
        }

        if (listingType === "sale") {
            if (
                !originalPrice ||
                !salePrice ||
                Number(originalPrice) <= 0 ||
                Number(salePrice) <= 0
            ) {
                setError("Please enter valid food prices.");
                return;
            }

            if (Number(salePrice) >= Number(originalPrice)) {
                setError(
                    "Discounted price must be lower than original price."
                );
                return;
            }
        }

        if (imageFile) {
            if (!ALLOWED_IMAGE_TYPES.includes(imageFile.type)) {
                setError(
                    "Please select a JPG, PNG or WebP image."
                );
                return;
            }

            if (imageFile.size > MAX_IMAGE_SIZE) {
                setError("Image size must not exceed 5 MB.");
                return;
            }
        }

        setLoading(true);

        try {
            const payload = new FormData();

            payload.append("listingType", listingType);
            payload.append("foodName", foodName.trim());
            payload.append("foodType", foodType.trim());
            payload.append("description", description.trim());
            payload.append("quantity", Number(quantity));
            payload.append("mealcount", Number(mealcount));
            payload.append(
                "isVegetarian",
                formData.isVegetarian
            );
            payload.append("expiryTime", expiryTime);
            payload.append("pickupDeadline", pickupDeadline);

            if (listingType === "sale") {
                payload.append(
                    "originalPrice",
                    Number(originalPrice)
                );

                payload.append(
                    "salePrice",
                    Number(salePrice)
                );
            }

            if (imageFile) {
                payload.append("foodImage", imageFile);
            }

            const response = await fetch(`${API_URL}/food`, {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${currentToken}`
                },
                body: payload
            });

            let data = {};

            try {
                data = await response.json();
            } catch {
                throw new Error(
                    "Invalid response received from the server."
                );
            }

            if (response.status === 401) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");

                navigate("/login", { replace: true });
                return;
            }

            if (!response.ok) {
                throw new Error(
                    data.message ||
                    "Failed to publish food listing."
                );
            }

            setMessage(
                data.message ||
                "Food listing published successfully!"
            );

            setFormData(initialFormData);
            setImageFile(null);
            setImagePreview("");
            setAiGenerated(false);

            if (imageInputRef.current) {
                imageInputRef.current.value = "";
            }

        } catch (err) {
            setError(
                err.message ||
                "Unable to connect to the server."
            );
        } finally {
            setLoading(false);
        }
    };

    // --------------------------------------------------
    // PAGE UI
    // --------------------------------------------------

    return (
        <div className="bt-add-page">
            <header className="bt-add-header">
                <Link to="/dashboard" className="bt-add-brand">
                    🍽️ BitesToSave
                </Link>

                <nav className="bt-add-nav">
                    <Link to="/">Home</Link>
                    <Link to="/dashboard">Dashboard</Link>
                    <Link to="/food">Find Food</Link>
                    <Link to="/change-password">
                        Change Password
                    </Link>

                    <button
                        type="button"
                        onClick={handleLogout}
                    >
                        Logout
                    </button>
                </nav>
            </header>

            <main className="bt-add-main">
                <section className="bt-add-hero">
                    <div>
                        <span className="bt-add-eyebrow">
                            SHARE MORE. WASTE LESS.
                        </span>

                        <h1>
                            Give good food a second chance.
                        </h1>

                        <p>
                            Donate surplus food or sell it at an affordable
                            discounted price. Every meal matters.
                        </p>
                    </div>

                    <div className="bt-add-hero-art">
                        🍱
                    </div>
                </section>

                <div className="bt-add-content">
                    <section className="bt-add-form-card">
                        <div className="bt-add-heading">
                            <span className="bt-add-eyebrow">
                                NEW FOOD LISTING
                            </span>

                            <h2>Add Food</h2>

                            <p>
                                Choose how you want to share your surplus food.
                            </p>
                        </div>

                        {message && (
                            <div
                                className="bt-add-alert success"
                                role="status"
                            >
                                <span>✓</span>
                                {message}
                            </div>
                        )}

                        {error && (
                            <div
                                className="bt-add-alert error"
                                role="alert"
                            >
                                <span>!</span>
                                {error}
                            </div>
                        )}

                        <form
                            onSubmit={handleSubmit}
                            className="bt-add-form"
                        >
                            <label>
                                Listing Type

                                <select
                                    name="listingType"
                                    value={formData.listingType}
                                    onChange={handleChange}
                                >
                                    <option value="donation">
                                        Food Donation
                                    </option>

                                    <option value="sale">
                                        Discounted Food Sale
                                    </option>
                                </select>

                                <small className="bt-add-hint">
                                    Choose donation for NGOs or sale for customers.
                                </small>
                            </label>

                            <label>
                                Food Name

                                <input
                                    type="text"
                                    name="foodName"
                                    placeholder="e.g. Paneer Fried Rice"
                                    value={formData.foodName}
                                    onChange={handleChange}
                                    maxLength="100"
                                    required
                                />
                            </label>

                            <label>
                                Food Category

                                <input
                                    type="text"
                                    name="foodType"
                                    placeholder="e.g. Main Course, Snacks, Bakery"
                                    value={formData.foodType}
                                    onChange={handleChange}
                                    maxLength="60"
                                    required
                                />
                            </label>

                            {/* FOOD IMAGE UPLOAD */}

                            <div className="bt-add-image-section">
                                <div className="bt-add-image-heading">
                                    <strong>Food Image</strong>
                                    <span>Optional</span>
                                </div>

                                <p className="bt-add-hint">
                                    Upload a clear photo of your food to
                                    attract more people.
                                </p>

                                {imagePreview ? (
                                    <div className="bt-add-image-preview">
                                        <img
                                            src={imagePreview}
                                            alt="Food preview"
                                        />

                                        <div className="bt-add-image-actions">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    imageInputRef.current?.click()
                                                }
                                            >
                                                Change Image
                                            </button>

                                            <button
                                                type="button"
                                                onClick={handleRemoveImage}
                                            >
                                                Remove Image
                                            </button>
                                        </div>

                                        <small>
                                            {imageFile?.name}
                                        </small>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        className="bt-add-image-upload"
                                        onClick={() =>
                                            imageInputRef.current?.click()
                                        }
                                    >
                                        <span className="bt-add-upload-icon">
                                            📷
                                        </span>

                                        <strong>
                                            Click to upload food image
                                        </strong>

                                        <small>
                                            JPG, PNG or WebP · Maximum 5 MB
                                        </small>
                                    </button>
                                )}

                                <input
                                    ref={imageInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleImageChange}
                                    hidden
                                />
                            </div>

                            {/* AI FOOD DESCRIPTION */}

                            <label>
                                Food Description

                                <textarea
                                    name="description"
                                    placeholder="Describe your food..."
                                    value={formData.description}
                                    onChange={handleChange}
                                    maxLength="1000"
                                    rows="4"
                                    required
                                />

                                <div className="bt-add-ai-actions">
                                    <button
                                        type="button"
                                        onClick={handleGenerateDescription}
                                        disabled={
                                            aiLoading ||
                                            loading ||
                                            !formData.foodName.trim()
                                        }
                                        className="bt-add-ai-button"
                                    >
                                        {aiLoading
                                            ? "✨ Generating..."
                                            : aiGenerated
                                                ? "🔄 Regenerate AI Description"
                                                : "✨ Generate AI Description"}
                                    </button>
                                </div>

                                <small className="bt-add-hint">
                                    {aiGenerated
                                        ? "AI description generated. You can edit it or generate another version."
                                        : "Generate a description with Gemini AI. You can edit it before publishing."}
                                </small>

                                {aiLoading && (
                                    <small
                                        className="bt-add-hint"
                                        role="status"
                                    >
                                        Please wait while Gemini creates your description...
                                    </small>
                                )}
                            </label>

                            <div className="bt-add-two-columns">
                                <label>
                                    Quantity

                                    <input
                                        type="number"
                                        name="quantity"
                                        placeholder="e.g. 10"
                                        value={formData.quantity}
                                        onChange={handleChange}
                                        min="1"
                                        step="1"
                                        required
                                    />
                                </label>

                                <label>
                                    Number of Meals

                                    <input
                                        type="number"
                                        name="mealcount"
                                        placeholder="e.g. 10"
                                        value={formData.mealcount}
                                        onChange={handleChange}
                                        min="1"
                                        step="1"
                                        required
                                    />
                                </label>
                            </div>

                            {formData.listingType === "sale" && (
                                <>
                                    <div className="bt-add-two-columns">
                                        <label>
                                            Original Price (₹)

                                            <input
                                                type="number"
                                                name="originalPrice"
                                                placeholder="e.g. 150"
                                                value={formData.originalPrice}
                                                onChange={handleChange}
                                                min="0.01"
                                                step="0.01"
                                                required
                                            />
                                        </label>

                                        <label>
                                            Discounted Price (₹)

                                            <input
                                                type="number"
                                                name="salePrice"
                                                placeholder="e.g. 90"
                                                value={formData.salePrice}
                                                onChange={handleChange}
                                                min="0.01"
                                                step="0.01"
                                                required
                                            />
                                        </label>
                                    </div>

                                    {Number(formData.originalPrice) > 0 &&
                                        Number(formData.salePrice) > 0 &&
                                        Number(formData.salePrice) <
                                            Number(formData.originalPrice) && (
                                            <p className="bt-add-hint">
                                                You are offering a{" "}
                                                {Math.round(
                                                    (1 -
                                                        Number(formData.salePrice) /
                                                        Number(formData.originalPrice)) *
                                                        100
                                                )}% discount.
                                            </p>
                                        )}
                                </>
                            )}

                            <label className="bt-add-veg-option">
                                <input
                                    type="checkbox"
                                    name="isVegetarian"
                                    checked={formData.isVegetarian}
                                    onChange={handleChange}
                                />

                                <span>
                                    <strong>Vegetarian Food</strong>
                                    <small>
                                        Check this if your food is vegetarian.
                                    </small>
                                </span>

                                <span className="bt-add-veg-icon">
                                    🥬
                                </span>
                            </label>

                            <label>
                                Food Expiry Time

                                <input
                                    type="datetime-local"
                                    name="expiryTime"
                                    value={formData.expiryTime}
                                    onChange={handleChange}
                                    min={getMinDateTime()}
                                    required
                                />

                                <small className="bt-add-hint">
                                    Enter the actual expiry time of the food.
                                </small>
                            </label>

                            <label>
                                Pickup Deadline

                                <input
                                    type="datetime-local"
                                    name="pickupDeadline"
                                    value={formData.pickupDeadline}
                                    onChange={handleChange}
                                    min={getMinDateTime()}
                                    max={formData.expiryTime || undefined}
                                    required
                                />

                                <small className="bt-add-hint">
                                    Pickup must happen before the food expires.
                                </small>
                            </label>

                            <button
                                type="submit"
                                disabled={loading || aiLoading}
                                className="bt-add-submit"
                            >
                                {loading
                                    ? "Publishing..."
                                    : formData.listingType === "sale"
                                        ? "＋ Publish Discounted Food"
                                        : "＋ Publish Food Donation"}
                            </button>
                        </form>

                        <p className="bt-add-back">
                            <Link to="/food">
                                ← Back to Food Listings
                            </Link>
                        </p>
                    </section>

                    <aside className="bt-add-info">
                        <div className="bt-add-info-icon">
                            🌱
                        </div>

                        <h2>Every meal matters!</h2>

                        <p>
                            Help reduce food waste by sharing surplus food
                            with people who need it.
                        </p>

                        <div className="bt-add-tip">
                            <span>🍱</span>
                            <div>
                                <strong>Provide accurate details</strong>
                                <p>
                                    Describe the food and quantity clearly.
                                </p>
                            </div>
                        </div>

                        <div className="bt-add-tip">
                            <span>⏰</span>
                            <div>
                                <strong>Set realistic deadlines</strong>
                                <p>
                                    Allow enough time for food collection.
                                </p>
                            </div>
                        </div>

                        <div className="bt-add-tip">
                            <span>🥗</span>
                            <div>
                                <strong>Share food responsibly</strong>
                                <p>
                                    Only publish safe and suitable food.
                                </p>
                            </div>
                        </div>

                        <div className="bt-add-quote">
                            "Save food. Share happiness. Change lives."
                        </div>
                    </aside>
                </div>

                <footer className="bt-add-footer">
                    🍃 BitesToSave — Together towards zero food waste.
                </footer>
            </main>
        </div>
    );
}

export default AddFood;
