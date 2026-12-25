
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./Register.css";

const API_URL = "http://localhost:5000/api";

function Register() {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
        role: "customer"
    });

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((previousData) => ({
            ...previousData,
            [name]: value
        }));

        setError("");
        setMessage("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (loading) return;

        setMessage("");
        setError("");

        const name = formData.name.trim();
        const email = formData.email.trim().toLowerCase();
        const password = formData.password;
        const role = formData.role;

        if (!name || !email || !password) {
            setError("Please fill in all required fields.");
            return;
        }

        if (name.length < 2 || name.length > 80) {
            setError("Name must contain between 2 and 80 characters.");
            return;
        }

        if (password.length < 8) {
            setError("Password must contain at least 8 characters.");
            return;
        }

        const allowedRoles = [
            "customer",
            "restaurant",
            "ngo",
            "delivery_partner"
        ];

        if (!allowedRoles.includes(role)) {
            setError("Please select a valid account type.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(`${API_URL}/auth/register`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name,
                    email,
                    password,
                    role
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Registration failed.");
            }

            if (role === "delivery_partner") {
                setMessage(
                    "Account created successfully! Admin approval is required before you can start delivering. Redirecting to login..."
                );
            } else {
                setMessage(
                    "Registration successful! Redirecting to login..."
                );
            }

            setFormData({
                name: "",
                email: "",
                password: "",
                role: "customer"
            });

            setTimeout(() => {
                navigate("/login", { replace: true });
            }, 1500);

        } catch (err) {
            console.error("Registration error:", err);
            setError(err.message || "Unable to connect to the server.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="register-page">
            <section className="register-shell">

                <div className="register-visual">
                    <div className="register-visual-overlay" />

                    <Link to="/" className="register-brand">
                        <span className="register-brand-icon">b.</span>
                        <span>BitesToSave</span>
                    </Link>

                    <div className="register-visual-content">
                        <span className="register-eyebrow">
                            GOOD FOOD. GREATER GOOD.
                        </span>

                        <h1>
                            Be part of
                            <br />
                            something <em>good.</em>
                        </h1>

                        <p>
                            Every meal saved is a step towards a
                            world with less waste and more hope.
                            Let's make that happen together.
                        </p>

                        <div className="register-visual-bottom">
                            <span className="register-visual-line" />
                            <span>Save food. Share kindness.</span>
                        </div>
                    </div>
                </div>

                <div className="register-form-panel">
                    <div className="register-form-container">

                        <Link to="/" className="register-mobile-brand">
                            <span className="register-brand-icon">b.</span>
                            BitesToSave
                        </Link>

                        <div className="register-heading">
                            <span className="register-form-eyebrow">
                                JOIN OUR COMMUNITY
                            </span>

                            <h2>Create your account<span>.</span></h2>

                            <p>
                                A little action can make a big difference.
                                Get started today.
                            </p>
                        </div>

                        <form
                            className="register-form"
                            onSubmit={handleSubmit}
                        >
                            <div className="register-field">
                                <label htmlFor="register-name">
                                    Full name
                                </label>

                                <input
                                    id="register-name"
                                    type="text"
                                    name="name"
                                    placeholder="Enter your full name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    autoComplete="name"
                                    minLength={2}
                                    maxLength={80}
                                    required
                                />
                            </div>

                            <div className="register-field">
                                <label htmlFor="register-email">
                                    Email address
                                </label>

                                <input
                                    id="register-email"
                                    type="email"
                                    name="email"
                                    placeholder="you@example.com"
                                    value={formData.email}
                                    onChange={handleChange}
                                    autoComplete="email"
                                    required
                                />
                            </div>

                            <div className="register-field">
                                <label htmlFor="register-password">
                                    Password
                                </label>

                                <input
                                    id="register-password"
                                    type={showPassword ? "text" : "password"}
                                    name="password"
                                    placeholder="At least 8 characters"
                                    value={formData.password}
                                    onChange={handleChange}
                                    minLength={8}
                                    autoComplete="new-password"
                                    required
                                />

                                <label className="register-password-toggle">
                                    <input
                                        type="checkbox"
                                        checked={showPassword}
                                        onChange={(e) =>
                                            setShowPassword(e.target.checked)
                                        }
                                    />
                                    <span>Show password</span>
                                </label>
                            </div>

                            <div className="register-field">
                                <label htmlFor="register-role">
                                    I want to join as
                                </label>

                                <select
                                    id="register-role"
                                    name="role"
                                    value={formData.role}
                                    onChange={handleChange}
                                    required
                                >
                                    <option value="customer">Customer</option>
                                    <option value="restaurant">Restaurant</option>
                                    <option value="ngo">NGO</option>
                                    <option value="delivery_partner">
                                        Delivery Partner
                                    </option>
                                </select>
                            </div>

                            {formData.role === "delivery_partner" && (
                                <div className="register-delivery-info">
                                    <span className="register-info-icon">✦</span>
                                    <div>
                                        <strong>Delivery Partner account</strong>
                                        <p>
                                            Help deliver food to customers.
                                            Your account requires admin approval
                                            before you can start delivering.
                                        </p>
                                    </div>
                                </div>
                            )}

                            {error && (
                                <div className="register-alert register-alert-error" role="alert">
                                    {error}
                                </div>
                            )}

                            {message && (
                                <div className="register-alert register-alert-success" role="status">
                                    {message}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="register-submit"
                                disabled={loading}
                            >
                                {loading ? "Creating account..." : "Create account"}
                                {!loading && <span>→</span>}
                            </button>
                        </form>

                        <div className="register-login-prompt">
                            Already have an account?
                            <Link to="/login">Log in</Link>
                        </div>

                        <div className="register-footer">
                            By creating an account, you join a community
                            working towards reducing food waste.
                        </div>

                    </div>
                </div>

            </section>
        </main>
    );
}

export default Register;
