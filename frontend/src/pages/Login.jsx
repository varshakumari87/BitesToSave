
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./Login.css";

const API_URL = "http://localhost:5000/api";

function Login() {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        email: "",
        password: ""
    });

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
    };

    const getDashboardPath = (user) => {
        const role = user?.role?.toLowerCase();

        switch (role) {
            case "delivery_partner":
                return "/delivery-dashboard";

            case "admin":
            case "restaurant":
            case "ngo":
            case "customer":
                return "/dashboard";

            default:
                return "/";
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");

        const email = formData.email.trim().toLowerCase();
        const password = formData.password;

        if (!email || !password) {
            setError("Please enter your email and password.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(`${API_URL}/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email,
                    password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Login failed. Please try again."
                );
            }

            if (!data.token || !data.user) {
                throw new Error(
                    "Invalid response from server. Please try again."
                );
            }

            localStorage.setItem("token", data.token);
            localStorage.setItem("user", JSON.stringify(data.user));

            navigate(getDashboardPath(data.user), {
                replace: true
            });

        } catch (err) {
            console.error("Login error:", err);

            setError(
                err.message ||
                "Unable to connect to the server. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">

            {/* LEFT VISUAL PANEL */}

            <section className="login-visual">
                <Link to="/" className="login-brand">
                    <span className="login-brand-mark">B</span>
                    <span>Bites<span>ToSave</span></span>
                </Link>

                <div className="login-visual-content">
                    <span className="login-visual-eyebrow">
                        GOOD FOOD. GREATER GOOD.
                    </span>

                    <h1>
                        Every meal
                        <br />
                        has a <em>purpose.</em>
                    </h1>

                    <p>
                        Be part of a community that believes good food
                        deserves a second chance. Together, we can make
                        every meal matter.
                    </p>

                    <div className="login-visual-bottom">
                        <span className="login-visual-line" />
                        <span>LESS WASTE. MORE GOOD.</span>
                    </div>
                </div>

                <div className="login-photo">
                    <img
                        src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=85"
                        alt="Fresh and colorful healthy food"
                    />
                    <div className="login-photo-caption">
                        <span>✳</span>
                        Making surplus food meaningful.
                    </div>
                </div>

                <span className="login-visual-footer">
                    © {new Date().getFullYear()} BITESTOSAVE
                </span>
            </section>

            {/* RIGHT LOGIN PANEL */}

            <section className="login-form-section">

                <Link to="/" className="login-back-link">
                    <span>←</span> Back to home
                </Link>

                <div className="login-form-container">

                    <div className="login-heading">
                        <span className="login-form-eyebrow">
                            WELCOME BACK
                        </span>

                        <h2>
                            Good to see
                            <br />
                            <em>you again.</em>
                        </h2>

                        <p>
                            Sign in to continue your BitesToSave journey.
                        </p>
                    </div>

                    <form
                        className="login-form"
                        onSubmit={handleSubmit}
                    >

                        <div className="login-input-group">
                            <label htmlFor="login-email">
                                Email address
                            </label>

                            <input
                                id="login-email"
                                type="email"
                                name="email"
                                placeholder="Enter your email"
                                value={formData.email}
                                onChange={handleChange}
                                autoComplete="email"
                                required
                            />
                        </div>

                        <div className="login-input-group">
                            <div className="login-password-heading">
                                <label htmlFor="login-password">
                                    Password
                                </label>
                            </div>

                            <div className="login-password-wrapper">
                                <input
                                    id="login-password"
                                    type={showPassword ? "text" : "password"}
                                    name="password"
                                    placeholder="Enter your password"
                                    value={formData.password}
                                    onChange={handleChange}
                                    autoComplete="current-password"
                                    required
                                />

                                <button
                                    type="button"
                                    className="login-show-password"
                                    onClick={() =>
                                        setShowPassword((previous) => !previous)
                                    }
                                >
                                    {showPassword ? "Hide" : "Show"}
                                </button>
                            </div>
                        </div>

                        <label className="login-remember">
                            <input
                                type="checkbox"
                                checked={showPassword}
                                onChange={(e) =>
                                    setShowPassword(e.target.checked)
                                }
                            />
                            <span>Show password</span>
                        </label>

                        {error && (
                            <div className="login-error">
                                <span>!</span>
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            className="login-submit"
                            disabled={loading}
                        >
                            {loading ? "Signing you in..." : "Sign in"}
                            {!loading && <span>↗</span>}
                        </button>

                    </form>

                    <div className="login-register">
                        <span>New to BitesToSave?</span>
                        <Link to="/register">
                            Create an account
                        </Link>
                    </div>

                    <div className="login-form-footer">
                        <span>GOOD FOOD. GREATER GOOD.</span>
                    </div>

                </div>
            </section>

        </div>
    );
}

export default Login;
