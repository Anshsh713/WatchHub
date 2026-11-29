import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../Context/UserContext.jsx";
import { Eye, EyeOff } from "lucide-react";
import Timer from "../../Services/Timer.jsx";
import "./Login.css";

export default function Login({ stateReset }) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Password Reset States
  const [showReset, setShowReset] = useState(false);
  const [resetStep, setResetStep] = useState(null); // 'Email', 'OTP', 'Password' or null (if not resetting)

  // Simplified Reset State
  const [resetEmail, setResetEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [resetError, setResetError] = useState("");
  const [want, setWant] = useState(false);
  const [otptimer, setOtptimer] = useState(0);
  const [timerKey, setTimerKey] = useState(0);

  const errorTimeoutRef = useRef(null);

  const context = useAuth();
  if (!context) {
    throw new Error("useAuth must be used within a UserProvider");
  }

  const {
    LoginUser,
    PassowrdRestingRequest,
    Password_Reset_Verify,
    Password_Reseting,
  } = context;

  const navigate = useNavigate();

  const ResetingERROR = (duration = 4000) => {
    if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
    errorTimeoutRef.current = setTimeout(() => {
      setError("");
      setResetError("");
    }, duration);
  };

  useEffect(() => {
    return () => {
      if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
    setEmail("");
    setPassword("");
    setResetEmail("");
    setError("");
    setResetError("");
    setNewPassword("");
    setLoading(false);
    setShowPassword(false);
    setShowNewPassword(false);
    setShowReset(false);
    setResetStep(null);
    setWant(false);
  }, [stateReset]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");

    if (!email || !password) {
      setError("Please fill in all fields");
      ResetingERROR();
      setLoading(false);
      return;
    }

    try {
      await LoginUser(email, password);
      navigate("/");
    } catch (error) {
      setError(
        error.message || "Failed to login. Please check your credentials.",
      );
      ResetingERROR();
      console.error(error);
    }
    setLoading(false);
  };

  const togglePassword = () => setShowPassword(!showPassword);

  const handleForgotPasswordClick = () => {
    setShowReset(true);
    setResetStep("Email");
    setResetEmail(email);
    setResetError("");
  };

  const handleSendOTP = async () => {
    if (loading) return;
    if (!resetEmail) {
      setResetError("Please enter your email");
      ResetingERROR();
      return;
    }

    try {
      setLoading(true);
      await PassowrdRestingRequest(resetEmail);
      setOtptimer(5 * 60);
      setTimerKey((prev) => prev + 1);
      setResetStep("OTP");
    } catch (err) {
      setResetError(err.message);
      ResetingERROR();
    }
    setLoading(false);
  };

  const handleVerifyOTP = async () => {
    if (loading) return;
    if (!otp) {
      setResetError("Please enter your OTP");
      ResetingERROR();
      return;
    }

    try {
      setLoading(true);
      setResetError("");
      await Password_Reset_Verify(resetEmail, otp);
      setResetStep("Password");
    } catch (err) {
      setResetError(err.message);
      ResetingERROR();
    }

    setLoading(false);
  };

  const handlePasswordReseting = async () => {
    if (loading) return;
    if (!newPassword) {
      setResetError("Please enter your New Password");
      ResetingERROR();
      return;
    }

    try {
      setLoading(true);
      setResetError("");
      await Password_Reseting(resetEmail, newPassword);
      setShowReset(false);
      setResetStep(null);
      setResetEmail("");
      setOtp("");
      setNewPassword("");
      setWant(false);
    } catch (err) {
      setResetError(err.message);
      ResetingERROR();
    }
    setLoading(false);
  };

  const resendOtp = async () => {
    if (resending) return;
    try {
      setResending(true);
      setOtp("");
      await PassowrdRestingRequest(resetEmail);
      setOtptimer(5 * 60);
      setTimerKey((prev) => prev + 1);
    } catch (err) {
      setError(err.message || "Failed to resend OTP");
      ResetingERROR();
    }
    setResending(false);
  };

  const closeReset = () => {
    setResetEmail("");
    setResetError("");
    setNewPassword("");
    setLoading(false);
    setShowPassword(false);
    setShowNewPassword(false);
    setShowReset(false);
    setResetStep(null);
    setWant(false);
  };

  const renderResetFlow = () => {
    return (
      <div className="Login-form">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
            marginBottom: "5px",
          }}
        >
          <h3 style={{ fontSize: "1.2rem" }}>Reset Password</h3>
          <button
            type="button"
            onClick={() => {
              setWant(true);
            }}
            style={{ color: "var(--color-text-secondary)" }}
          >
            <i className="fa-solid fa-xmark"></i> Close
          </button>
        </div>

        {resetError && <div className="error-message">{resetError}</div>}

        {resetStep === "Email" && (
          <>
            <div className="input-group">
              <input
                type="email"
                placeholder="Enter your email"
                value={resetEmail}
                disabled={loading}
                onChange={(e) => setResetEmail(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSendOTP();
                  }
                }}
              />
            </div>
            <button
              type="button"
              className="submit-btn"
              disabled={loading}
              onClick={handleSendOTP}
            >
              {loading ? "Sending OTP..." : "Send OTP"}
            </button>
          </>
        )}
        {resetStep === "OTP" && (
          <>
            <div className="timer">
              <Timer key={timerKey} duration={otptimer} />
            </div>
            <div className="input-group">
              <input
                type="text"
                placeholder="Enter OTP"
                value={otp}
                disabled={loading}
                maxLength={6}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleVerifyOTP();
                  }
                }}
              />
            </div>
            <button
              type="button"
              className="submit-btn"
              onClick={handleVerifyOTP}
              disabled={loading}
            >
              {loading ? "Verifying OTP..." : "Verify OTP"}
            </button>
            <button
              type="button"
              className="otp-resend-btn"
              onClick={resendOtp}
              disabled={resending}
            >
              {resending ? "Resending..." : "Resend OTP"}
            </button>
          </>
        )}
        {resetStep === "Password" && (
          <>
            <div className="input-group">
              <input
                type={showNewPassword ? "text" : "password"}
                placeholder="New Password"
                value={newPassword}
                disabled={loading}
                onChange={(e) => setNewPassword(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handlePasswordReseting();
                  }
                }}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowNewPassword(!showNewPassword)}
                aria-label="Toggle password visibility"
              >
                {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <button
              type="button"
              className="submit-btn"
              onClick={handlePasswordReseting}
              disabled={loading}
            >
              {loading ? "Resetting Password..." : "Reset Password"}
            </button>
          </>
        )}
        {want && (
          <div className="otp-overlay" onClick={() => setWant(false)}>
            <div className="closing-box" onClick={(e) => e.stopPropagation()}>
              <div className="heading">
                <h2>Discard Password Reset</h2>
                <p>You remember your password now?</p>
              </div>
              <div className="selection">
                <button type="button" onClick={closeReset}>Yes</button>
                <button type="button" onClick={() => setWant(false)}>No</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  if (showReset) {
    return renderResetFlow();
  }

  return (
    <div className="login-container">
      {error && <div className="error-message">{error}</div>}

      <form className="Login-form" onSubmit={handleSubmit}>
        <div className="Login-Input">
          <div className="input-group">
            <input
              type="email"
              placeholder="Email address"
              value={email}
              autoComplete="email"
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="input-group">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Password"
              value={password}
              autoComplete="current-password"
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={togglePassword}
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <span className="reset-link" onClick={handleForgotPasswordClick}>
          Forgot Password?
        </span>

        <button type="submit" className="submit-btn" disabled={loading}>
          {loading ? "Signing In..." : "Sign In"}
        </button>

        <div className="social-login">
          <div className="social-text">Or continue with</div>
          <div className="social-buttons">
            <button
              type="button"
              className="social-btn"
              aria-label="Login with Google"
            >
              <i className="fa-brands fa-google"></i>
            </button>
            <button
              type="button"
              className="social-btn"
              aria-label="Login with Github"
            >
              <i className="fa-brands fa-github"></i>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
