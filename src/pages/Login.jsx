import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  Stethoscope,
  UserRound,
} from "lucide-react";
import AuthShowcase from "../components/AuthShowcase";
import { apiFetch } from "../services/api";
import {
  clearAuthSession,
  getDashboardPath,
  getStoredUser,
  getToken,
  setAuthSession,
} from "../utils/auth";

const Login = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const initialType =
    location.state?.accountType === "doctor" ? "doctor" : "patient";

  const [accountType, setAccountType] = useState(initialType);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const existingToken = getToken();
  const existingUser = getStoredUser();
  const existingDashboard = getDashboardPath(existingUser?.role);

  if (existingToken && existingDashboard) {
    return <Navigate to={existingDashboard} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }

    try {
      setLoading(true);

      const data = await apiFetch("/auth/login", {
        method: "POST",
        auth: false,
        handleUnauthorized: false,
        body: {
          email: email.trim(),
          password,
        },
      });

      const role = data.user?.role;
      const roleDestination = getDashboardPath(role);

      if (!roleDestination) {
        clearAuthSession();
        throw new Error("Your account has an unsupported role.");
      }

      if (role !== "admin" && role !== accountType) {
        const expectedLabel = role === "doctor" ? "Doctor" : "Patient";
        throw new Error(
          `This account is registered as a ${expectedLabel}. Please switch to the ${expectedLabel} login tab.`
        );
      }

      setAuthSession(data.token, data.user);

      const requestedPath = location.state?.from?.pathname;
      const destination =
        requestedPath && role === "patient"
          ? requestedPath
          : roleDestination;

      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-shell">
        <AuthShowcase accountType={accountType} mode="login" />

        <section className="auth-card">
          <span className="eyebrow">Welcome back</span>
          <h1>Sign in to MediBook</h1>
          <p className="muted">
            Select your portal and enter your credentials.
          </p>

          <div
            className="role-switcher"
            role="tablist"
            aria-label="Account type"
          >
            <button
              type="button"
              role="tab"
              aria-selected={accountType === "patient"}
              className={
                accountType === "patient" ? "role-tab active" : "role-tab"
              }
              onClick={() => {
                setAccountType("patient");
                setError("");
              }}
            >
              <UserRound size={16} />
              Patient
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={accountType === "doctor"}
              className={
                accountType === "doctor" ? "role-tab active" : "role-tab"
              }
              onClick={() => {
                setAccountType("doctor");
                setError("");
              }}
            >
              <Stethoscope size={16} />
              Doctor
            </button>
          </div>

          {location.state?.message && (
            <div className="info-message">{location.state.message}</div>
          )}

          <form onSubmit={handleSubmit} className="auth-form">
            <label className="form-label">
              Email address
              <div className="input-wrap">
                <Mail size={17} className="input-icon" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    accountType === "doctor"
                      ? "doctor@clinic.com"
                      : "you@example.com"
                  }
                  autoComplete="email"
                  required
                />
              </div>
            </label>

            <label className="form-label">
              Password
              <div className="input-wrap input-wrap-password">
                <Lock size={17} className="input-icon" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>

            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}

            <button
              className="button button-primary button-full"
              type="submit"
              disabled={loading}
            >
              {loading
                ? "Logging in..."
                : `Sign in as ${accountType === "doctor" ? "Doctor" : "Patient"}`}
            </button>
          </form>

          <p className="auth-switch">
            Don't have an account?{" "}
            <Link to="/register" state={{ accountType }}>
              Register as {accountType === "doctor" ? "Doctor" : "Patient"}
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
};

export default Login;
