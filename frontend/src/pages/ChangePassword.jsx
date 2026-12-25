
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./ChangePassword.css";

const API_URL = "http://localhost:5000/api";

function ChangePassword() {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        currentPassword: "",
        newPassword: "",
        confirmPassword: ""
    });

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [showPasswords, setShowPasswords] = useState(false);

    useEffect(() => {
        if (!localStorage.getItem("token")) {
            navigate("/login", { replace: true });
        }
    }, [navigate]);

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

        setMessage("");
        setError("");

        const token = localStorage.getItem("token");

        if (!token) {
            navigate("/login", { replace: true });
            return;
        }

        const {
            currentPassword,
            newPassword,
            confirmPassword
        } = formData;

        if (!currentPassword || !newPassword || !confirmPassword) {
            setError("Please fill in all password fields.");
            return;
        }

        if (newPassword.length < 8) {
            setError("New password must contain at least 8 characters.");
            return;
        }

        if (newPassword !== confirmPassword) {
            setError("New passwords do not match.");
            return;
        }

        if (currentPassword === newPassword) {
            setError("New password must be different from current password.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(
                `${API_URL}/auth/change-password`,
                {
                    method: "PUT",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        currentPassword,
                        newPassword
                    })
                }
            );

            const data = await response.json();

            if (response.status === 401) {
                localStorage.removeItem("token");
                localStorage.removeItem("user");
                navigate("/login", { replace: true });
                return;
            }

            if (!response.ok) {
                throw new Error(
                    data.message || "Password change failed."
                );
            }

            setMessage("Your password has been changed successfully!");

            setFormData({
                currentPassword: "",
                newPassword: "",
                confirmPassword: ""
            });

        } catch (err) {
            console.error("Change password error:", err);

            setError(
                err.message || "Unable to connect to the server."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="bt-password-page">

            {/* Main Content */}
            <main className="bt-password-main">

                <section className="bt-password-card">

                    <div className="bt-password-icon">
                        <span>⌑</span>
                    </div>

                    <p className="bt-password-eyebrow">
                        ACCOUNT SECURITY
                    </p>

                    <h1>Change your password</h1>

                    <p className="bt-password-description">
                        Keep your account secure by choosing a strong,
                        unique password.
                    </p>

                    <div className="bt-password-divider"></div>

                    <form
                        className="bt-password-form"
                        onSubmit={handleSubmit}
                    >
                        <div className="bt-password-field">
                            <label htmlFor="currentPassword">
                                Current password
                            </label>

                            <input
                                id="currentPassword"
                                type={showPasswords ? "text" : "password"}
                                name="currentPassword"
                                placeholder="Enter your current password"
                                value={formData.currentPassword}
                                onChange={handleChange}
                                autoComplete="current-password"
                                required
                            />
                        </div>

                        <div className="bt-password-field">
                            <label htmlFor="newPassword">
                                New password
                            </label>

                            <input
                                id="newPassword"
                                type={showPasswords ? "text" : "password"}
                                name="newPassword"
                                placeholder="Create a new password"
                                value={formData.newPassword}
                                onChange={handleChange}
                                minLength={8}
                                autoComplete="new-password"
                                required
                            />

                            <span className="bt-password-hint">
                                Use at least 8 characters.
                            </span>
                        </div>

                        <div className="bt-password-field">
                            <label htmlFor="confirmPassword">
                                Confirm new password
                            </label>

                            <input
                                id="confirmPassword"
                                type={showPasswords ? "text" : "password"}
                                name="confirmPassword"
                                placeholder="Re-enter your new password"
                                value={formData.confirmPassword}
                                onChange={handleChange}
                                minLength={8}
                                autoComplete="new-password"
                                required
                            />
                        </div>

                        <label className="bt-password-toggle">
                            <input
                                type="checkbox"
                                checked={showPasswords}
                                onChange={(e) =>
                                    setShowPasswords(e.target.checked)
                                }
                            />

                            <span>Show passwords</span>
                        </label>

                        {message && (
                            <div
                                className="bt-password-alert bt-password-success"
                                role="status"
                            >
                                <span>✓</span>
                                {message}
                            </div>
                        )}

                        {error && (
                            <div
                                className="bt-password-alert bt-password-error"
                                role="alert"
                            >
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            className="bt-password-submit"
                            disabled={loading}
                        >
                            {loading
                                ? "Updating password..."
                                : "Update password"}

                            {!loading && <span>→</span>}
                        </button>
                    </form>

                    <p className="bt-password-footer">
                        Keep your account secure with a strong, unique password.
                    </p>

                </section>

                <p className="bt-password-bottom-note">
                    GOOD FOOD. GREATER GOOD.
                </p>

            </main>
        </div>
    );
}

export default ChangePassword;
