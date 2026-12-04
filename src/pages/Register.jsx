import { useState } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Stethoscope,
  UserRound,
} from "lucide-react";
import AuthShowcase from "../components/AuthShowcase";
import { specialties } from "../data/doctors";
import { apiFetch } from "../services/api";
import {
  getDashboardPath,
  getStoredUser,
  getToken,
  setAuthSession,
} from "../utils/auth";

const Register = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialType =
    location.state?.accountType === "doctor" ||
    searchParams.get("type") === "doctor"
      ? "doctor"
      : "patient";

  const [accountType, setAccountType] = useState(initialType);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    specialty: "",
    qualification: "",
    experience: "",
    fee: "",
    location: "",
    about: "",
  });

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const existingToken = getToken();
  const existingUser = getStoredUser();
  const existingDashboard = getDashboardPath(existingUser?.role);

  if (existingToken && existingDashboard) {
    return <Navigate to={existingDashboard} replace />;
  }

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
    setMessage("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    const trimmedName = form.name.trim();
    const trimmedEmail = form.email.trim();

    if (trimmedName.length < 2 || trimmedName.length > 60) {
      setMessage("Full name must contain between 2 and 60 characters.");
      return;
    }

    if (!trimmedEmail) {
      setMessage("Please enter a valid email address.");
      return;
    }

    if (!form.password.trim() || form.password.length < 8) {
      setMessage("Password must contain at least 8 non-empty characters.");
      return;
    }

    const payload = {
      name: trimmedName,
      email: trimmedEmail,
      password: form.password,
      role: accountType,
    };

    if (accountType === "doctor") {
      if (
        !form.specialty.trim() ||
        !form.qualification.trim() ||
        !form.location.trim()
      ) {
        setMessage(
          "Please fill in your specialty, qualification, and clinic location."
        );
        return;
      }

      const expNum = Number(form.experience);
      const feeNum = Number(form.fee);

      if (
        form.experience === "" ||
        !Number.isFinite(expNum) ||
        expNum < 0 ||
        form.fee === "" ||
        !Number.isFinite(feeNum) ||
        feeNum < 0
      ) {
        setMessage("Please enter valid non-negative experience and fee values.");
        return;
      }

      payload.specialty = form.specialty.trim();
      payload.qualification = form.qualification.trim();
      payload.experience = expNum;
      payload.fee = feeNum;
      payload.location = form.location.trim();
      payload.about = form.about.trim();
    }

    try {
      setLoading(true);

      const data = await apiFetch("/auth/register", {
        method: "POST",
        auth: false,
        handleUnauthorized: false,
        body: payload,
      });

      if (data.token && data.user) {
        setAuthSession(data.token, data.user);
        navigate(getDashboardPath(data.user.role) || "/dashboard", {
          replace: true,
        });
        return;
      }

      navigate("/login", {
        replace: true,
        state: {
          accountType,
          message: "Registration successful! Please log in.",
        },
      });
    } catch (error) {
      setMessage(error.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <div
        className={
          accountType === "doctor"
            ? "auth-shell auth-shell-wide"
            : "auth-shell"
        }
      >
        <AuthShowcase accountType={accountType} mode="register" />

        <section className="auth-card">
          <span className="eyebrow">Get started</span>
          <h1>Create your account</h1>
          <p className="muted">
            Choose whether you're joining as a patient or a doctor.
          </p>

          <div
            className="role-switcher"
            role="tablist"
            aria-label="Registration account type"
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
                setMessage("");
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
                setMessage("");
              }}
            >
              <Stethoscope size={16} />
              Doctor
            </button>
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            <label className="form-label">
              Full name
              <div className="input-wrap">
                <UserRound size={17} className="input-icon" />
                <input
                  name="name"
                  type="text"
                  value={form.name}
                  onChange={handleChange}
                  placeholder={
                    accountType === "doctor"
                      ? "Dr. Priya Sharma"
                      : "Enter your full name"
                  }
                  minLength={2}
                  maxLength={60}
                  autoComplete="name"
                  required
                />
              </div>
            </label>

            <label className="form-label">
              Email address
              <div className="input-wrap">
                <Mail size={17} className="input-icon" />
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={handleChange}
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
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={handleChange}
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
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

            {accountType === "doctor" && (
              <>
                <div className="auth-two-col">
                  <label className="form-label">
                    Specialty
                    <input
                      name="specialty"
                      type="text"
                      list="doctor-specialties"
                      value={form.specialty}
                      onChange={handleChange}
                      placeholder="e.g. Cardiologist"
                      required
                    />
                    <datalist id="doctor-specialties">
                      {specialties
                        .filter((item) => item !== "All Specialties")
                        .map((item) => (
                          <option key={item} value={item} />
                        ))}
                    </datalist>
                  </label>

                  <label className="form-label">
                    Qualification
                    <input
                      name="qualification"
                      type="text"
                      value={form.qualification}
                      onChange={handleChange}
                      placeholder="e.g. MBBS, MD"
                      required
                    />
                  </label>
                </div>

                <div className="auth-two-col">
                  <label className="form-label">
                    Experience (years)
                    <input
                      name="experience"
                      type="number"
                      min="0"
                      step="1"
                      value={form.experience}
                      onChange={handleChange}
                      placeholder="e.g. 5"
                      required
                    />
                  </label>

                  <label className="form-label">
                    Consultation fee (₹)
                    <input
                      name="fee"
                      type="number"
                      min="0"
                      step="1"
                      value={form.fee}
                      onChange={handleChange}
                      placeholder="e.g. 700"
                      required
                    />
                  </label>
                </div>

                <label className="form-label">
                  Clinic / Hospital location
                  <div className="input-wrap">
                    <MapPin size={17} className="input-icon" />
                    <input
                      name="location"
                      type="text"
                      value={form.location}
                      onChange={handleChange}
                      placeholder="e.g. Care Clinic, Hyderabad"
                      required
                    />
                  </div>
                </label>

                <label className="form-label">
                  About (optional)
                  <textarea
                    name="about"
                    value={form.about}
                    onChange={handleChange}
                    rows={2}
                    maxLength={500}
                    placeholder="Briefly describe your specialization and practice"
                  />
                </label>
              </>
            )}

            {message && (
              <p className="error-message" role="alert">
                {message}
              </p>
            )}

            <button
              type="submit"
              className="button button-primary button-full"
              disabled={loading}
            >
              {loading
                ? "Creating account..."
                : `Create ${accountType === "doctor" ? "Doctor" : "Patient"} account`}
            </button>
          </form>

          <p className="auth-switch">
            Already registered?{" "}
            <Link to="/login" state={{ accountType }}>
              Log in
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
};

export default Register;
