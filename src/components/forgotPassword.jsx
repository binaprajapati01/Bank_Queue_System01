import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../lib/api";
import { GiBank } from "react-icons/gi";
import { FaEnvelope, FaLock, FaKey } from "react-icons/fa";
import "./ForgotPassword.css";

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSendOtp = async () => {
    if (!email) return setError("Email required");
    setLoading(true); setError("");
    try {
      await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setStep(2);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length !== 6) return setError("Enter 6 digit OTP");
    setLoading(true); setError("");
    try {
      await apiRequest("/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email, otp }),
      });
      setStep(3);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (!newPassword) return setError("Enter new password");
    if (newPassword.length < 6) return setError("Minimum 6 characters");
    if (newPassword !== confirmPassword) return setError("Passwords do not match");
    setLoading(true); setError("");
    try {
      await apiRequest("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, newPassword }),
      });
      setStep(4); // success
      setTimeout(() => navigate("/login"), 2500);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fp-page">

      {/* Floating particles */}
      <div className="fp-particles">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="fp-particle" />
        ))}
      </div>

      <div className="fp-card">

        {/* Logo */}
        <div className="fp-logo">
          <div className="fp-logo-icon">
            <GiBank />
          </div>
          <p>Queue Management System</p>
        </div>

        {/* Steps */}
        {step < 4 && (
          <div className="fp-steps">
            <div
              className="fp-steps-progress"
              style={{
                width: step === 1 ? "0%" : step === 2 ? "50%" : "100%",
              }}
            />
            {["Email", "OTP", "Reset"].map((label, i) => (
              <div
                key={label}
                className={`fp-step 
                  ${step > i + 1 ? "done" : ""} 
                  ${step === i + 1 ? "active" : ""}`}
              >
                <div className="fp-step-circle">
                  {step > i + 1 ? "✓" : i + 1}
                </div>
                <span>{label}</span>
              </div>
            ))}
          </div>
        )}

        {/* ── Step 1: Email ── */}
        {step === 1 && (
          <div className="fp-body">
            <h2>Forgot Password?</h2>
            <p>Enter your registered email to receive a 6-digit OTP.</p>

            <div className="fp-input-wrapper">
              <input
                className="fp-input"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSendOtp()}
              />
              <FaEnvelope className="fp-input-icon" />
            </div>

            {error && <p className="fp-error">⚠️ {error}</p>}

            <button
              className={`fp-btn ${loading ? "loading" : ""}`}
              onClick={handleSendOtp}
              disabled={loading}
            >
              {loading ? "Sending OTP..." : "Send OTP →"}
            </button>

            <button className="fp-link" onClick={() => navigate("/login")}>
              ← Back to Login
            </button>
          </div>
        )}

        {/* ── Step 2: OTP ── */}
        {step === 2 && (
          <div className="fp-body">
            <h2>Enter OTP</h2>
            <p>
              A 6-digit OTP has been sent to{" "}
              <strong style={{ color: "#1e3c72" }}>{email}</strong>
            </p>

            <input
              className="fp-input fp-otp-input"
              type="text"
              placeholder="000000"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              onKeyDown={(e) => e.key === "Enter" && handleVerifyOtp()}
            />

            {error && <p className="fp-error">⚠️ {error}</p>}

            <button
              className={`fp-btn ${loading ? "loading" : ""}`}
              onClick={handleVerifyOtp}
              disabled={loading}
            >
              {loading ? "Verifying..." : "Verify OTP →"}
            </button>

            <button
              className="fp-link"
              onClick={() => { setStep(1); setError(""); setOtp(""); }}
            >
              ← Change Email
            </button>
          </div>
        )}

        {/* ── Step 3: New Password ── */}
        {step === 3 && (
          <div className="fp-body">
            <h2>Set New Password</h2>
            <p>Choose a strong password for your account.</p>

            <div className="fp-input-wrapper">
              <input
                className="fp-input"
                type="password"
                placeholder="New Password (min 6 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <FaLock className="fp-input-icon" />
            </div>

            <div className="fp-input-wrapper">
              <input
                className="fp-input"
                type="password"
                placeholder="Confirm Password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleResetPassword()}
              />
              <FaLock className="fp-input-icon" />
            </div>

            {/* Password strength indicator */}
            {newPassword && (
              <div className="fp-strength">
                <div className="fp-strength-bars">
                  <div className={`fp-bar ${newPassword.length >= 1 ? "active weak" : ""}`} />
                  <div className={`fp-bar ${newPassword.length >= 6 ? "active medium" : ""}`} />
                  <div className={`fp-bar ${newPassword.length >= 10 && /[A-Z]/.test(newPassword) && /[0-9]/.test(newPassword) ? "active strong" : ""}`} />
                </div>
                <span className="fp-strength-label">
                  {newPassword.length < 6
                    ? "Weak"
                    : newPassword.length < 10
                    ? "Medium"
                    : "Strong 💪"}
                </span>
              </div>
            )}

            {error && <p className="fp-error">⚠️ {error}</p>}

            <button
              className={`fp-btn ${loading ? "loading" : ""}`}
              onClick={handleResetPassword}
              disabled={loading}
            >
              {loading ? "Resetting..." : "Reset Password →"}
            </button>
          </div>
        )}

        {/* ── Step 4: Success ── */}
        {step === 4 && (
          <div className="fp-success">
            <div className="fp-success-icon">✓</div>
            <h2 style={{ color: "#1a1a1a", marginBottom: "8px" }}>
              Password Reset!
            </h2>
            <p style={{ color: "#6b7280", fontSize: "0.9rem" }}>
              Your password has been updated successfully.
              <br />
              Redirecting to login...
            </p>
            <div className="fp-redirect-bar">
              <div className="fp-redirect-progress" />
            </div>
          </div>
        )}

      </div>
    </div>
  );
}