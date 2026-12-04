import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Clock,
  MapPin,
  ClipboardList,
  UserRound,
  Mail,
  ShieldCheck,
  Pencil,
  X,
  Save,
  KeyRound,
  Star,
  CalendarClock,
  CheckCircle2,
} from "lucide-react";
import { apiFetch } from "../services/api";
import { getStoredUser, getToken, setAuthSession } from "../utils/auth";
import { getAvatarPalette, getInitials } from "../utils/avatar";
import {
  formatAppointmentDate,
  formatTimeLabel,
  generateTimeSlots,
  getLocalTodayString,
  isAppointmentPast,
  isSlotPastOrInvalid,
} from "../utils/date";
import "./Dashboard.css";

const Dashboard = () => {
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [user, setUser] = useState(() => getStoredUser());

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [cancellingId, setCancellingId] = useState("");
  const [activeTab, setActiveTab] = useState("upcoming");

  // Profile edit state
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [profileError, setProfileError] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  // Change password state
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordError, setPasswordError] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // Reschedule modal state
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTime, setRescheduleTime] = useState("");
  const [bookedSlots, setBookedSlots] = useState([]);
  const [rescheduling, setRescheduling] = useState(false);

  // Cancel modal state
  const [cancelTarget, setCancelTarget] = useState(null);

  // Review modal state
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewHover, setReviewHover] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const localToday = getLocalTodayString();

  const redirectToLogin = useCallback(
    (notice = "Your session expired. Please log in again.") => {
      navigate("/login", {
        replace: true,
        state: { message: notice },
      });
    },
    [navigate]
  );

  const fetchDashboardData = useCallback(
    async (signal) => {
      const token = getToken();

      if (!token) {
        redirectToLogin("Please log in to view your appointments.");
        return null;
      }

      const [appointmentResult, profileResult] = await Promise.allSettled([
        apiFetch("/appointments/my", { signal }),
        apiFetch("/auth/me", { signal }),
      ]);

      if (signal?.aborted) return null;

      if (
        (appointmentResult.status === "rejected" &&
          appointmentResult.reason?.status === 401) ||
        (profileResult.status === "rejected" &&
          profileResult.reason?.status === 401)
      ) {
        redirectToLogin();
        return null;
      }

      if (appointmentResult.status !== "fulfilled") {
        throw appointmentResult.reason;
      }

      let updatedUser = null;
      if (profileResult.status === "fulfilled" && profileResult.value.user) {
        updatedUser = profileResult.value.user;
        setAuthSession(token, updatedUser);
      }

      return {
        appointments: appointmentResult.value.appointments || [],
        user: updatedUser,
      };
    },
    [redirectToLogin]
  );

  const refreshAppointments = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const result = await fetchDashboardData();
      if (!result) return;
      setAppointments(result.appointments);
      if (result.user) {
        setUser(result.user);
        setProfileName(result.user.name || "");
      }
    } catch (err) {
      setError(err.message || "Unable to load your dashboard.");
    } finally {
      setLoading(false);
    }
  }, [fetchDashboardData]);

  useEffect(() => {
    const controller = new AbortController();

    fetchDashboardData(controller.signal)
      .then((result) => {
        if (!result || controller.signal.aborted) return;
        setAppointments(result.appointments);
        setError("");
        if (result.user) {
          setUser(result.user);
          setProfileName(result.user.name || "");
        }
      })
      .catch((err) => {
        if (err.name !== "AbortError" && !controller.signal.aborted) {
          setError(err.message || "Unable to load your dashboard.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [fetchDashboardData]);

  useEffect(() => {
    if (!cancelTarget && !rescheduleTarget && !reviewTarget) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (cancelTarget && !cancellingId) setCancelTarget(null);
      if (rescheduleTarget && !rescheduling) setRescheduleTarget(null);
      if (reviewTarget && !submittingReview) setReviewTarget(null);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [
    cancelTarget,
    cancellingId,
    rescheduleTarget,
    rescheduling,
    reviewTarget,
    submittingReview,
  ]);

  useEffect(() => {
    const doctorId = rescheduleTarget?.doctor?._id || rescheduleTarget?.doctor;
    if (!doctorId || !rescheduleDate) {
      return undefined;
    }

    const controller = new AbortController();

    apiFetch(`/doctors/${doctorId}/booked-slots?date=${rescheduleDate}`, {
      auth: false,
      handleUnauthorized: false,
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setBookedSlots(data.bookedSlots || []);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setBookedSlots([]);
        }
      });

    return () => {
      controller.abort();
    };
  }, [rescheduleTarget, rescheduleDate]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();

    const name = profileName.trim();

    if (name.length < 2 || name.length > 60) {
      setProfileError("Your name must contain between 2 and 60 characters.");
      return;
    }

    const token = getToken();

    if (!token) {
      redirectToLogin("Please log in again to update your profile.");
      return;
    }

    try {
      setSavingProfile(true);
      setProfileError("");
      setError("");
      setMessage("");

      const data = await apiFetch("/auth/me", {
        method: "PUT",
        body: { name },
      });

      setUser(data.user);
      setProfileName(data.user.name);
      setAuthSession(token, data.user);
      setEditingProfile(false);
      setMessage("Your profile was updated successfully.");
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setProfileError(err.message || "Unable to update your profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError("");
    setMessage("");

    if (
      !passwordForm.newPassword.trim() ||
      passwordForm.newPassword.length < 8
    ) {
      setPasswordError("New password must contain at least 8 characters.");
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    try {
      setSavingPassword(true);
      await apiFetch("/auth/change-password", {
        method: "PUT",
        body: {
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        },
      });

      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setChangingPassword(false);
      setMessage("Password updated successfully.");
    } catch (err) {
      if (err.status === 401 && !err.message?.toLowerCase().includes("current password")) {
        redirectToLogin();
        return;
      }
      setPasswordError(err.message || "Unable to update password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleCancel = async (appointmentId) => {
    if (!appointmentId) return;

    try {
      setCancellingId(appointmentId);
      setError("");
      setMessage("");

      await apiFetch(`/appointments/${appointmentId}/cancel`, {
        method: "PATCH",
      });

      setCancelTarget(null);
      setMessage("Appointment cancelled successfully.");
      await refreshAppointments();
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setError(err.message || "Cancellation failed.");
    } finally {
      setCancellingId("");
    }
  };

  const openReschedule = (appointment) => {
    const initialDate = appointment.appointmentDate
      ? String(appointment.appointmentDate).slice(0, 10)
      : "";
    setRescheduleTarget(appointment);
    setRescheduleDate(initialDate);
    setRescheduleTime(appointment.appointmentTime || "");
    setBookedSlots([]);
    setError("");
    setMessage("");
  };

  const handleRescheduleSubmit = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget) return;

    if (isSlotPastOrInvalid(rescheduleDate, rescheduleTime)) {
      setError("Please select a valid future date and time to reschedule.");
      return;
    }

    try {
      setRescheduling(true);
      setError("");
      setMessage("");

      await apiFetch(`/appointments/${rescheduleTarget._id}/reschedule`, {
        method: "PATCH",
        body: {
          appointmentDate: rescheduleDate,
          appointmentTime: rescheduleTime,
        },
      });

      setRescheduleTarget(null);
      setMessage("Appointment rescheduled successfully.");
      await refreshAppointments();
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setError(err.message || "Unable to reschedule appointment.");
    } finally {
      setRescheduling(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;

    try {
      setSubmittingReview(true);
      setError("");
      setMessage("");

      await apiFetch("/reviews", {
        method: "POST",
        body: {
          appointmentId: reviewTarget._id,
          rating: Number(reviewRating),
          comment: reviewComment.trim(),
        },
      });

      setReviewTarget(null);
      setReviewRating(5);
      setReviewComment("");
      setMessage("Thank you! Your review has been submitted.");
      await refreshAppointments();
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setError(err.message || "Unable to submit review.");
    } finally {
      setSubmittingReview(false);
    }
  };

  const getAppointmentGroup = (appointment) => {
    if (appointment.status === "cancelled") return "cancelled";
    if (appointment.status === "completed") return "completed";

    return isAppointmentPast(
      appointment.appointmentDate,
      appointment.appointmentTime
    )
      ? "past"
      : "upcoming";
  };

  const groups = {
    upcoming: appointments.filter(
      (appointment) =>
        getAppointmentGroup(appointment) === "upcoming"
    ),
    cancelled: appointments.filter(
      (appointment) =>
        getAppointmentGroup(appointment) === "cancelled"
    ),
    completed: appointments.filter((appointment) =>
      ["completed", "past"].includes(
        getAppointmentGroup(appointment)
      )
    ),
  };

  const tabs = [
    { id: "upcoming", label: "Upcoming", count: groups.upcoming.length },
    { id: "cancelled", label: "Cancelled", count: groups.cancelled.length },
    {
      id: "completed",
      label: "Completed / Past",
      count: groups.completed.length,
    },
  ];

  const userPalette = getAvatarPalette(user?.name || "Patient");
  const userInitials = getInitials(user?.name, "PT");

  if (loading) {
    return (
      <main className="section container dashboard-page" aria-label="Loading patient dashboard">
        <div className="skeleton-line" style={{ width: 140, height: 26, marginBottom: 14 }} />
        <div className="skeleton-line" style={{ width: 320, height: 34, marginBottom: 28 }} />
        <div className="skeleton-card" style={{ marginBottom: 26 }}>
          <div style={{ display: "flex", gap: 16, alignItems: "center", marginBottom: 20 }}>
            <div className="skeleton-circle" style={{ width: 58, height: 58 }} />
            <div style={{ flex: 1 }}>
              <div className="skeleton-line" style={{ width: "35%", height: 18, marginBottom: 8 }} />
              <div className="skeleton-line" style={{ width: "50%" }} />
            </div>
          </div>
          <div className="skeleton-line" style={{ width: "100%", height: 54 }} />
        </div>
        <div className="dashboard-stats">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton-card" style={{ height: 120 }} />
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="section container dashboard-page">
      <div className="dashboard-header">
        <div>
          <span className="eyebrow">Patient dashboard</span>
          <h1>Welcome back, {user?.name?.split(" ")[0] || "Patient"}</h1>
          <p className="muted">
            Manage your appointments, reschedule visits, and keep your profile updated.
          </p>
        </div>

        <Link to="/doctors" className="button button-primary">
          Book New Appointment
        </Link>
      </div>

      <section className="auth-card patient-profile">
        <div className="patient-profile-heading">
          <div
            className="patient-avatar"
            style={{ backgroundColor: userPalette.bg, color: userPalette.text }}
          >
            {userInitials}
          </div>

          <div className="patient-profile-title">
            <h2>Patient profile</h2>
            <p className="muted">Your MediBook account information</p>
          </div>

          {!editingProfile && !changingPassword && (
            <div className="patient-profile-actions">
              <button
                type="button"
                className="button button-secondary button-sm"
                onClick={() => {
                  setProfileName(user?.name || "");
                  setProfileError("");
                  setEditingProfile(true);
                  setError("");
                  setMessage("");
                }}
              >
                <Pencil size={15} />
                Edit profile
              </button>

              <button
                type="button"
                className="button button-secondary button-sm"
                onClick={() => {
                  setPasswordError("");
                  setChangingPassword(true);
                  setError("");
                  setMessage("");
                }}
              >
                <KeyRound size={15} />
                Change password
              </button>
            </div>
          )}
        </div>

        {editingProfile ? (
          <form className="profile-edit-form" onSubmit={handleSaveProfile}>
            <label className="form-label">
              Full name
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                minLength={2}
                maxLength={60}
                autoComplete="name"
                required
              />
            </label>

            {profileError && (
              <p className="error-message" role="alert">
                {profileError}
              </p>
            )}

            <div className="profile-edit-actions">
              <button
                type="submit"
                className="button button-primary"
                disabled={savingProfile}
              >
                <Save size={16} />
                {savingProfile ? "Saving..." : "Save changes"}
              </button>

              <button
                type="button"
                className="button button-secondary"
                disabled={savingProfile}
                onClick={() => {
                  setProfileName(user?.name || "");
                  setProfileError("");
                  setEditingProfile(false);
                }}
              >
                <X size={16} />
                Cancel
              </button>
            </div>
          </form>
        ) : changingPassword ? (
          <form className="profile-edit-form" onSubmit={handleChangePassword}>
            <label className="form-label">
              Current password
              <input
                type="password"
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm((prev) => ({
                    ...prev,
                    currentPassword: e.target.value,
                  }))
                }
                autoComplete="current-password"
                required
              />
            </label>

            <div className="auth-two-col">
              <label className="form-label">
                New password
                <input
                  type="password"
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({
                      ...prev,
                      newPassword: e.target.value,
                    }))
                  }
                  minLength={8}
                  autoComplete="new-password"
                  required
                />
              </label>

              <label className="form-label">
                Confirm new password
                <input
                  type="password"
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm((prev) => ({
                      ...prev,
                      confirmPassword: e.target.value,
                    }))
                  }
                  minLength={8}
                  autoComplete="new-password"
                  required
                />
              </label>
            </div>

            {passwordError && (
              <p className="error-message" role="alert">
                {passwordError}
              </p>
            )}

            <div className="profile-edit-actions">
              <button
                type="submit"
                className="button button-primary"
                disabled={savingPassword}
              >
                <Save size={16} />
                {savingPassword ? "Updating..." : "Update password"}
              </button>

              <button
                type="button"
                className="button button-secondary"
                disabled={savingPassword}
                onClick={() => {
                  setPasswordError("");
                  setChangingPassword(false);
                }}
              >
                <X size={16} />
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <div className="patient-profile-details">
            <div className="profile-detail">
              <UserRound size={18} />
              <div>
                <span className="muted">Full name</span>
                <strong>{user?.name || "Name unavailable"}</strong>
              </div>
            </div>

            <div className="profile-detail">
              <Mail size={18} />
              <div>
                <span className="muted">Email address</span>
                <strong>{user?.email || "Email unavailable"}</strong>
              </div>
            </div>

            <div className="profile-detail">
              <ShieldCheck size={18} />
              <div>
                <span className="muted">Account type</span>
                <strong>
                  {(user?.role || "patient").charAt(0).toUpperCase() +
                    (user?.role || "patient").slice(1)}
                </strong>
              </div>
            </div>
          </div>
        )}
      </section>

      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}

      {message && (
        <p className="info-message" role="status">
          {message}
        </p>
      )}

      <div className="dashboard-stats">
        <button
          type="button"
          className={`dashboard-stat-card ${activeTab === "upcoming" ? "active-stat" : ""}`}
          onClick={() => setActiveTab("upcoming")}
        >
          <span className="stat-icon-badge stat-icon-upcoming">
            <CalendarDays size={20} />
          </span>
          <p className="muted">Upcoming</p>
          <h2>{groups.upcoming.length}</h2>
        </button>

        <button
          type="button"
          className={`dashboard-stat-card ${activeTab === "cancelled" ? "active-stat" : ""}`}
          onClick={() => setActiveTab("cancelled")}
        >
          <span className="stat-icon-badge stat-icon-cancelled">
            <ClipboardList size={20} />
          </span>
          <p className="muted">Cancelled</p>
          <h2>{groups.cancelled.length}</h2>
        </button>

        <button
          type="button"
          className={`dashboard-stat-card ${activeTab === "completed" ? "active-stat" : ""}`}
          onClick={() => setActiveTab("completed")}
        >
          <span className="stat-icon-badge stat-icon-completed">
            <CheckCircle2 size={20} />
          </span>
          <p className="muted">Completed / Past</p>
          <h2>{groups.completed.length}</h2>
        </button>
      </div>

      <div className="dashboard-heading">
        <h2>My appointments</h2>
      </div>

      <div className="appointment-tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={
              activeTab === tab.id
                ? "appointment-tab active"
                : "appointment-tab"
            }
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {groups[activeTab].length === 0 ? (
        <section className="auth-card appointment-empty">
          <CalendarDays size={36} />
          <h2>No appointments in this section</h2>
          <p className="muted">
            Appointments matching this category will appear here.
          </p>

          {activeTab === "upcoming" && (
            <Link to="/doctors" className="button button-primary">
              Browse doctors
            </Link>
          )}
        </section>
      ) : (
        <div className="appointment-list">
          {groups[activeTab].map((appointment) => {
            const docName = appointment.doctor?.name || "Doctor unavailable";
            const docPalette = getAvatarPalette(docName);

            return (
              <article
                key={appointment._id}
                className="auth-card appointment-card"
              >
                <div className="appointment-card-header">
                  <div className="appointment-doc-meta">
                    <div
                      className="appointment-doc-avatar"
                      style={{
                        backgroundColor: docPalette.bg,
                        color: docPalette.text,
                      }}
                    >
                      {getInitials(docName, "DR")}
                    </div>
                    <div>
                      <h3>{docName}</h3>
                      <p className="muted">
                        {appointment.doctor?.specialty ||
                          "Specialty unavailable"}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`appointment-status status-${appointment.status}`}
                  >
                    {appointment.status}
                  </span>
                </div>

                <div className="appointment-meta-list">
                  <div className="appointment-meta-row">
                    <CalendarDays size={16} />
                    <span>
                      {formatAppointmentDate(appointment.appointmentDate, {
                        weekday: "short",
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                  </div>

                  <div className="appointment-meta-row">
                    <Clock size={16} />
                    <span>
                      {appointment.appointmentTime
                        ? formatTimeLabel(appointment.appointmentTime)
                        : "—"}
                    </span>
                  </div>

                  {appointment.doctor?.location && (
                    <div className="appointment-meta-row">
                      <MapPin size={16} />
                      <span>{appointment.doctor.location}</span>
                    </div>
                  )}
                </div>

                {appointment.reason && (
                  <div className="appointment-reason-box">
                    <strong>Reason:</strong> {appointment.reason}
                  </div>
                )}

                {["pending", "confirmed"].includes(appointment.status) &&
                  getAppointmentGroup(appointment) === "upcoming" && (
                    <div className="appointment-actions">
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        onClick={() => openReschedule(appointment)}
                      >
                        <CalendarClock size={15} />
                        Reschedule
                      </button>

                      <button
                        type="button"
                        className="button button-danger-outline button-sm"
                        onClick={() => setCancelTarget(appointment)}
                        disabled={cancellingId === appointment._id}
                      >
                        {cancellingId === appointment._id
                          ? "Cancelling..."
                          : "Cancel"}
                      </button>
                    </div>
                  )}

                {appointment.status === "completed" && (
                  <div className="appointment-actions">
                    {appointment.hasReview ? (
                      <span className="review-stars">
                        <Star size={14} fill="currentColor" />
                        Reviewed ({appointment.reviewRating}/5)
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        onClick={() => {
                          setReviewTarget(appointment);
                          setReviewRating(5);
                          setReviewComment("");
                          setError("");
                        }}
                      >
                        <Star size={15} />
                        Leave a review
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {rescheduleTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-dialog-title"
          onClick={(event) => {
            if (event.target === event.currentTarget && !rescheduling) {
              setRescheduleTarget(null);
            }
          }}
        >
          <div className="modal-panel">
            <div className="modal-header">
              <div>
                <span className="eyebrow" style={{ marginBottom: 8 }}>
                  Reschedule visit
                </span>
                <h2 id="reschedule-dialog-title" style={{ margin: "0 0 4px" }}>
                  {rescheduleTarget.doctor?.name || "Doctor"}
                </h2>
                <p className="muted small" style={{ margin: 0 }}>
                  Choose a new date and an available clinic slot.
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                disabled={rescheduling}
                onClick={() => setRescheduleTarget(null)}
                aria-label="Close reschedule dialog"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleRescheduleSubmit}>
              <div className="auth-two-col">
                <label className="form-label">
                  New date
                  <input
                    type="date"
                    value={rescheduleDate}
                    min={localToday}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    required
                  />
                </label>

                <label className="form-label">
                  New time
                  <input
                    type="time"
                    value={rescheduleTime}
                    onChange={(e) => setRescheduleTime(e.target.value)}
                    required
                  />
                </label>
              </div>

              {rescheduleDate && (
                <div className="form-label">
                  <span>Available slots</span>
                  <div className="slot-grid">
                    {generateTimeSlots(
                      rescheduleTarget.doctor?.workingHours || {
                        start: "09:00",
                        end: "17:00",
                      },
                      rescheduleTarget.doctor?.slotDuration || 30
                    ).map((slot) => {
                      const isBooked = bookedSlots.includes(slot);
                      const isPast = isSlotPastOrInvalid(rescheduleDate, slot);
                      const disabled = isBooked || isPast;
                      const selected = rescheduleTime === slot;

                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={disabled}
                          onClick={() => setRescheduleTime(slot)}
                          className={`slot-button ${selected ? "slot-selected" : ""} ${isBooked ? "slot-booked" : ""}`}
                        >
                          {formatTimeLabel(slot)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="profile-edit-actions" style={{ justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setRescheduleTarget(null)}
                  disabled={rescheduling}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={rescheduling}
                >
                  {rescheduling ? "Rescheduling..." : "Confirm new slot"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {reviewTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-dialog-title"
          onClick={(event) => {
            if (event.target === event.currentTarget && !submittingReview) {
              setReviewTarget(null);
            }
          }}
        >
          <div className="modal-panel" style={{ maxWidth: 480 }}>
            <div className="modal-header">
              <div>
                <span className="eyebrow" style={{ marginBottom: 8 }}>
                  Patient feedback
                </span>
                <h2 id="review-dialog-title" style={{ margin: "0 0 4px" }}>
                  Rate {reviewTarget.doctor?.name || "Doctor"}
                </h2>
                <p className="muted small" style={{ margin: 0 }}>
                  Your review helps other patients choose the right specialist.
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                disabled={submittingReview}
                onClick={() => setReviewTarget(null)}
                aria-label="Close review dialog"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleReviewSubmit}>
              <div className="form-label">
                <span>Rating ({reviewHover || reviewRating}/5)</span>
                <div
                  className="star-picker"
                  role="radiogroup"
                  aria-label="Star rating"
                  onMouseLeave={() => setReviewHover(0)}
                >
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const active = starValue <= (reviewHover || reviewRating);
                    return (
                      <button
                        key={starValue}
                        type="button"
                        role="radio"
                        aria-checked={reviewRating === starValue}
                        aria-label={`${starValue} star${starValue === 1 ? "" : "s"}`}
                        className={`star-picker-btn ${active ? "active" : ""}`}
                        onMouseEnter={() => setReviewHover(starValue)}
                        onClick={() => setReviewRating(starValue)}
                      >
                        <Star size={18} fill={active ? "currentColor" : "none"} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="form-label">
                Comment (optional)
                <textarea
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Share your consultation experience"
                />
              </label>

              <div className="profile-edit-actions" style={{ justifyContent: "flex-end" }}>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => setReviewTarget(null)}
                  disabled={submittingReview}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={submittingReview}
                >
                  {submittingReview ? "Submitting..." : "Submit review"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {cancelTarget && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-dialog-title"
          onClick={(event) => {
            if (event.target === event.currentTarget && !cancellingId) {
              setCancelTarget(null);
            }
          }}
        >
          <div className="modal-panel" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <div>
                <h2 id="cancel-dialog-title" style={{ margin: "0 0 6px" }}>
                  Cancel appointment?
                </h2>
                <p className="muted small" style={{ margin: 0 }}>
                  {cancelTarget.doctor?.name || "Doctor"} ·{" "}
                  {formatAppointmentDate(cancelTarget.appointmentDate)} at{" "}
                  {cancelTarget.appointmentTime
                    ? formatTimeLabel(cancelTarget.appointmentTime)
                    : "—"}
                </p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                disabled={Boolean(cancellingId)}
                onClick={() => setCancelTarget(null)}
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ fontSize: "0.92rem", color: "#4f6478", marginBottom: 20 }}>
              This will release your time slot so other patients can book it. This action cannot be undone.
            </p>

            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", flexWrap: "wrap" }}>
              <button
                type="button"
                className="button button-secondary"
                disabled={Boolean(cancellingId)}
                onClick={() => setCancelTarget(null)}
              >
                Keep appointment
              </button>
              <button
                type="button"
                className="button button-danger"
                disabled={Boolean(cancellingId)}
                onClick={() => handleCancel(cancelTarget._id)}
              >
                {cancellingId === cancelTarget._id
                  ? "Cancelling..."
                  : "Yes, cancel appointment"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

export default Dashboard;
