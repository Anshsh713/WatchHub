import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "../../Context/UserContext";
import { useNavigate } from "react-router-dom";
import { Eye, EyeOff, X } from "lucide-react";
import Timer from "../../Services/Timer";
import "./Signup.css";

export default function Signup({ stateReset }) {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const errorTimeoutRef = useRef(null);

  const context = useAuth();
  if (!context) {
    throw new Error("useAuth must be used within a UserProvider");
  }

  const { SignupRequest, SignupVerify } = context;
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [otptimer, setOtptimer] = useState(0);
  const [timerKey, setTimerKey] = useState(0);
  const [showOtp, setShowOtp] = useState(false);
  const [want, setWant] = useState(false);
  const [otp, setOtp] = useState("");
  const [resending, setResending] = useState(false);

  const verifyOtp = async () => {
    if (loading) return;
    if (!otp || otp.length !== 6) {
      setError("Please enter a valid 6-digit OTP");
      settingerror();
      return;
    }

    setLoading(true);

    try {
      await SignupVerify(username, email, password, otp);
      setOtp("");
      setShowOtp(false);
      setWant(false);
      navigate("/");
    } catch (error) {
      setError(error.message || "Verification failed");
      settingerror();
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!showOtp) return;

    const handleKeyDown = (e) => {
      if (e.key === "Enter" && !loading) {
        verifyOtp();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showOtp, otp, loading, username, email, password]);

  const settingerror = (duration = 4000) => {
    if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
    errorTimeoutRef.current = setTimeout(() => {
      setError("");
    }, duration);
  };

  useEffect(() => {
    return () => {
      if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (errorTimeoutRef.current) clearTimeout(errorTimeoutRef.current);
    setUsername("");
    setEmail("");
    setPassword("");
    setError("");
    setLoading(false);
    setShowPassword(false);
    setShowOtp(false);
    setWant(false);
  }, [stateReset]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");

    if (!username.trim()) {
      setError("Username is required");
      settingerror();
      setLoading(false);
      return;
    }

    if (!email.trim()) {
      setError("Email is required");
      settingerror();
      setLoading(false);
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError("Please enter a valid email address");
      settingerror();
      setLoading(false);
      return;
    }

    if (!password) {
      setError("Password is required");
      settingerror();
      setLoading(false);
      return;
    }

    try {
      await SignupRequest(username, email, password);
      setOtptimer(5 * 60);
      setTimerKey((prev) => prev + 1);
      setShowOtp(true);
    } catch (error) {
      setError(error.message || "Signup failed");
      settingerror();
    }
    setLoading(false);
  };

  const togglePassword = () => setShowPassword(!showPassword);

  const resendOtp = async () => {
    if (resending) return;
    setResending(true);
    try {
      setOtp("");
      await SignupRequest(username, email, password);
      setOtptimer(5 * 60);
      setTimerKey((prev) => prev + 1);
      setResending(false);
    } catch (err) {
      setError(err.message || "Failed to resend OTP");
      settingerror();
    }
    setResending(false);
  };

  const closeOtp = () => {
    setShowOtp(false);
    setWant(false);
    setOtp("");
    setError("");
  };

  return (
    <div className="signup-container">
      {error && !showOtp && <div className="error">{error}</div>}

      <form className="Signup-form" onSubmit={handleSubmit}>
        <div className="Signup-Input">
          <input
            type="text"
            placeholder="Username"
            value={username}
            disabled={loading}
            onChange={(e) => setUsername(e.target.value)}
          />
          <input
            type="email"
            placeholder="Email address"
            value={email}
            disabled={loading}
            autoComplete="email"
            onChange={(e) => setEmail(e.target.value)}
          />
          <div className="password">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Password"
              value={password}
              disabled={loading}
              autoComplete="new-password"
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={togglePassword}
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div className="Submit">
          <button type="submit" disabled={loading}>
            {loading ? "Joining..." : "Join Now"}
          </button>
        </div>
      </form>

      <div className="socal-box">
        <div className="Social-Signup-text">
          <p>Or sign up with</p>
        </div>
        <div className="social-Platform">
          <button type="button" aria-label="Sign up with Google">
            <i className="fa-brands fa-google"></i>
          </button>
          <button type="button" aria-label="Sign up with Github">
            <i className="fa-brands fa-github"></i>
          </button>
        </div>
      </div>

      {showOtp && (
        <div
          className="otp-overlay"
          onClick={() => {
            if (want) setWant(false);
            else setWant(true);
          }}
        >
          <div className="otp-box" onClick={(e) => e.stopPropagation()}>
            <div className="title">
              <h2>Email Verification</h2>
              <button
                type="button"
                onClick={() => setWant(true)}
                aria-label="Close OTP verification"
              >
                <X size={24} />
              </button>
            </div>

            <div className="otp-subtext">
              <div className="otp-header">
                <span>Enter the 6-digit code sent to</span>
                <Timer key={timerKey} duration={otptimer} />
              </div>
              <p className="otp-email-display">{email}</p>
            </div>

            {error && <div className="otp-error">{error}</div>}

            <input
              type="text"
              placeholder="••••••"
              value={otp}
              disabled={loading}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              maxLength={6}
              className="otp-input"
            />

            <button
              type="button"
              className="otp-verify-btn"
              onClick={verifyOtp}
              disabled={loading}
            >
              {loading ? "Verifying..." : "Verify OTP"}
            </button>

            <button
              type="button"
              className="otp-resend-btn"
              onClick={resendOtp}
              disabled={resending}
            >
              {resending ? "Resending..." : "Resend OTP"}
            </button>
          </div>
          {want && (
            <div className="closing-box" onClick={(e) => e.stopPropagation()}>
              <div className="heading">
                <h2>Discard OTP verification</h2>
                <p>Do you not want to be part of WatchHub?</p>
              </div>
              <div className="selection">
                <button type="button" onClick={closeOtp}>Discard</button>
                <button type="button" onClick={() => setWant(false)}>Cancel</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
