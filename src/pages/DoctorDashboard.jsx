import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  CalendarDays,
  Clock3,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ClipboardList,
  Pencil,
  KeyRound,
  Save,
  X,
  MapPin,
  IndianRupee,
} from "lucide-react";
import { apiFetch } from "../services/api";
import { getToken } from "../utils/auth";
import { getAvatarPalette, getInitials } from "../utils/avatar";
import {
  formatAppointmentDate,
  formatTimeLabel,
  isAppointmentPast,
} from "../utils/date";
import "./DoctorDashboard.css";

const DoctorDashboard = () => {
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // Doctor profile edit state
  const [editingProfile, setEditingProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({
    specialty: "",
    qualification: "",
    experience: "",
    fee: "",
    location: "",
    about: "",
    startTime: "09:00",
    endTime: "17:00",
    slotDuration: "30",
  });

  // Password change state
  const [changingPassword, setChangingPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const redirectToLogin = useCallback(
    (notice = "Your session expired. Please log in again.") => {
      navigate("/login", {
        replace: true,
        state: { message: notice },
      });
    },
    [navigate]
  );

  const syncProfileForm = (profile) => {
    if (!profile) return;
    setProfileForm({
      specialty: profile.specialty || "",
      qualification: profile.qualification || "",
      experience: String(profile.experience ?? 0),
      fee: String(profile.fee ?? 0),
      location: profile.location || "",
      about: profile.about || "",
      startTime: profile.workingHours?.start || "09:00",
      endTime: profile.workingHours?.end || "17:00",
      slotDuration: String(profile.slotDuration || 30),
    });
  };

  const fetchDoctorData = useCallback(
    async (signal) => {
      if (!getToken()) {
        redirectToLogin("Please log in to view doctor appointments.");
        return null;
      }

      const [appointmentResult, profileResult] = await Promise.allSettled([
        apiFetch("/appointments/doctor/my", { signal }),
        apiFetch("/doctors/me", { signal }),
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

      return {
        appointments: appointmentResult.value.appointments || [],
        profile:
          profileResult.status === "fulfilled"
            ? profileResult.value.data
            : null,
      };
    },
    [redirectToLogin]
  );

  const loadAppointments = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const data = await fetchDoctorData();
      if (!data) return;
      setAppointments(data.appointments);
      if (data.profile) {
        setDoctorProfile(data.profile);
        syncProfileForm(data.profile);
      }
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [fetchDoctorData, redirectToLogin]);

  useEffect(() => {
    const controller = new AbortController();

    fetchDoctorData(controller.signal)
      .then((data) => {
        if (!data || controller.signal.aborted) return;
        setAppointments(data.appointments);
        if (data.profile) {
          setDoctorProfile(data.profile);
          syncProfileForm(data.profile);
        }
        setError("");
      })
      .catch((err) => {
        if (err.name === "AbortError" || controller.signal.aborted) return;
        if (err.status === 401) {
          redirectToLogin();
          return;
        }
        setError(err.message || "Something went wrong.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [fetchDoctorData, redirectToLogin]);

  const updateStatus = async (appointmentId, status) => {
    const actionLabels = {
      confirmed: "confirm this appointment",
      cancelled: "cancel this appointment",
      completed: "mark this appointment as completed",
    };

    if (
      status !== "confirmed" &&
      !window.confirm(`Are you sure you want to ${actionLabels[status]}?`)
    ) {
      return;
    }

    try {
      setUpdatingId(appointmentId);
      setError("");
      setMessage("");

      await apiFetch(`/appointments/${appointmentId}/status`, {
        method: "PATCH",
        body: { status },
      });

      await loadAppointments();
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setError(err.message || "Unable to update appointment.");
    } finally {
      setUpdatingId("");
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    try {
      setSavingProfile(true);
      const data = await apiFetch("/doctors/me", {
        method: "PUT",
        body: {
          specialty: profileForm.specialty.trim(),
          qualification: profileForm.qualification.trim(),
          experience: Number(profileForm.experience),
          fee: Number(profileForm.fee),
          location: profileForm.location.trim(),
          about: profileForm.about.trim(),
          workingHours: {
            start: profileForm.startTime,
            end: profileForm.endTime,
          },
          slotDuration: Number(profileForm.slotDuration),
        },
      });

      setDoctorProfile(data.data);
      syncProfileForm(data.data);
      setEditingProfile(false);
      setMessage("Doctor profile & schedule updated successfully.");
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setError(err.message || "Unable to update doctor profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (
      !passwordForm.newPassword.trim() ||
      passwordForm.newPassword.length < 8
    ) {
      setError("New password must contain at least 8 characters.");
      return;
    }

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setError("New passwords do not match.");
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
      setError(err.message || "Unable to update password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const pendingCount = appointments.filter(
    (item) => item.status === "pending"
  ).length;
  const confirmedCount = appointments.filter(
    (item) => item.status === "confirmed"
  ).length;
  const completedCount = appointments.filter(
    (item) => item.status === "completed"
  ).length;
  const cancelledCount = appointments.filter(
    (item) => item.status === "cancelled"
  ).length;

  const filterTabs = [
    { id: "all", label: "All", count: appointments.length },
    { id: "pending", label: "Pending", count: pendingCount },
    { id: "confirmed", label: "Confirmed", count: confirmedCount },
    { id: "completed", label: "Completed", count: completedCount },
    { id: "cancelled", label: "Cancelled", count: cancelledCount },
  ];

  const visibleAppointments =
    activeFilter === "all"
      ? appointments
      : appointments.filter((item) => item.status === activeFilter);

  const doctorPalette = getAvatarPalette(doctorProfile?.name || "Doctor");

  return (
    <main className="doctor-dashboard">
      <section className="doctor-dashboard-heading">
        <div>
          <span className="eyebrow">Doctor workspace</span>
          <h1>
            {doctorProfile?.name
              ? `Welcome, ${doctorProfile.name}`
              : "Doctor Dashboard"}
          </h1>
          <p className="muted">
            Manage your appointments, clinic schedule, and patient visits.
          </p>
        </div>

        <div className="doctor-header-actions">
          {doctorProfile && (
            <button
              className="button button-secondary button-sm"
              type="button"
              onClick={() => {
                syncProfileForm(doctorProfile);
                setEditingProfile((prev) => !prev);
                setChangingPassword(false);
              }}
            >
              <Pencil size={15} />
              {editingProfile ? "Close Edit" : "Edit Profile"}
            </button>
          )}

          <button
            className="button button-secondary button-sm"
            type="button"
            onClick={() => {
              setChangingPassword((prev) => !prev);
              setEditingProfile(false);
            }}
          >
            <KeyRound size={15} />
            Password
          </button>

          <button
            className="button button-primary button-sm"
            type="button"
            onClick={loadAppointments}
            disabled={loading}
          >
            <RefreshCw size={15} />
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </section>

      {error && (
        <div className="doctor-error" role="alert">
          {error}
        </div>
      )}

      {message && (
        <div className="info-message" role="status">
          {message}
        </div>
      )}

      {doctorProfile && !editingProfile && !changingPassword && (
        <section className="doctor-clinic-banner">
          <div className="doctor-clinic-main">
            <div
              className="doctor-clinic-avatar"
              style={{
                backgroundColor: doctorPalette.bg,
                color: doctorPalette.text,
              }}
            >
              {getInitials(doctorProfile.name, "DR")}
            </div>
            <div>
              <strong style={{ display: "block", fontSize: "1.02rem" }}>
                {doctorProfile.specialty} · {doctorProfile.qualification}
              </strong>
              <span className="muted small">
                {doctorProfile.experience ?? 0} years experience
              </span>
            </div>
          </div>

          <div className="doctor-clinic-chips">
            <span className="doctor-clinic-chip">
              <MapPin size={15} />
              {doctorProfile.location}
            </span>
            <span className="doctor-clinic-chip">
              <IndianRupee size={15} />
              Fee: ₹{doctorProfile.fee}
            </span>
            <span className="doctor-clinic-chip">
              <Clock3 size={15} />
              {formatTimeLabel(doctorProfile.workingHours?.start || "09:00")} –{" "}
              {formatTimeLabel(doctorProfile.workingHours?.end || "17:00")} (
              {doctorProfile.slotDuration || 30}m)
            </span>
          </div>
        </section>
      )}

      {editingProfile && (
        <section className="doctor-form-card">
          <h2>Edit profile &amp; schedule</h2>
          <form onSubmit={handleSaveProfile}>
            <div className="doctor-form-grid">
              <label className="form-label">
                Specialty
                <input
                  value={profileForm.specialty}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, specialty: e.target.value }))
                  }
                  required
                />
              </label>
              <label className="form-label">
                Qualification
                <input
                  value={profileForm.qualification}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, qualification: e.target.value }))
                  }
                  required
                />
              </label>
              <label className="form-label">
                Experience (years)
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={profileForm.experience}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, experience: e.target.value }))
                  }
                  required
                />
              </label>
              <label className="form-label">
                Consultation fee (₹)
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={profileForm.fee}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, fee: e.target.value }))
                  }
                  required
                />
              </label>
              <label className="form-label doctor-form-full">
                Location
                <input
                  value={profileForm.location}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, location: e.target.value }))
                  }
                  required
                />
              </label>
              <label className="form-label">
                Clinic start time
                <input
                  type="time"
                  value={profileForm.startTime}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, startTime: e.target.value }))
                  }
                  required
                />
              </label>
              <label className="form-label">
                Clinic end time
                <input
                  type="time"
                  value={profileForm.endTime}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, endTime: e.target.value }))
                  }
                  required
                />
              </label>
              <label className="form-label">
                Slot duration (minutes)
                <select
                  value={profileForm.slotDuration}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, slotDuration: e.target.value }))
                  }
                >
                  <option value="15">15 minutes</option>
                  <option value="20">20 minutes</option>
                  <option value="30">30 minutes</option>
                  <option value="45">45 minutes</option>
                  <option value="60">60 minutes</option>
                </select>
              </label>
              <label className="form-label doctor-form-full">
                About
                <textarea
                  rows={3}
                  value={profileForm.about}
                  onChange={(e) =>
                    setProfileForm((p) => ({ ...p, about: e.target.value }))
                  }
                />
              </label>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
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
                onClick={() => setEditingProfile(false)}
                disabled={savingProfile}
              >
                <X size={16} /> Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      {changingPassword && (
        <section className="doctor-form-card">
          <h2>Change password</h2>
          <form onSubmit={handleChangePassword} style={{ maxWidth: 520 }}>
            <label className="form-label">
              Current password
              <input
                type="password"
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
                }
                required
              />
            </label>
            <div className="auth-two-col">
              <label className="form-label">
                New password
                <input
                  type="password"
                  minLength={8}
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))
                  }
                  required
                />
              </label>
              <label className="form-label">
                Confirm new password
                <input
                  type="password"
                  minLength={8}
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))
                  }
                  required
                />
              </label>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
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
                onClick={() => setChangingPassword(false)}
                disabled={savingPassword}
              >
                <X size={16} /> Cancel
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="doctor-stat-grid">
        <button
          type="button"
          className={`doctor-stat-card ${activeFilter === "pending" ? "active-stat" : ""}`}
          onClick={() =>
            setActiveFilter((prev) => (prev === "pending" ? "all" : "pending"))
          }
        >
          <span className="doctor-stat-icon pending-icon">
            <CalendarDays size={21} />
          </span>
          <p>Pending</p>
          <h2>{pendingCount}</h2>
        </button>

        <button
          type="button"
          className={`doctor-stat-card ${activeFilter === "confirmed" ? "active-stat" : ""}`}
          onClick={() =>
            setActiveFilter((prev) =>
              prev === "confirmed" ? "all" : "confirmed"
            )
          }
        >
          <span className="doctor-stat-icon confirmed-icon">
            <CheckCircle2 size={21} />
          </span>
          <p>Confirmed</p>
          <h2>{confirmedCount}</h2>
        </button>

        <button
          type="button"
          className={`doctor-stat-card ${activeFilter === "completed" ? "active-stat" : ""}`}
          onClick={() =>
            setActiveFilter((prev) =>
              prev === "completed" ? "all" : "completed"
            )
          }
        >
          <span className="doctor-stat-icon completed-icon">
            <ClipboardList size={21} />
          </span>
          <p>Completed</p>
          <h2>{completedCount}</h2>
        </button>

        <button
          type="button"
          className={`doctor-stat-card ${activeFilter === "cancelled" ? "active-stat" : ""}`}
          onClick={() =>
            setActiveFilter((prev) =>
              prev === "cancelled" ? "all" : "cancelled"
            )
          }
        >
          <span className="doctor-stat-icon cancelled-icon">
            <XCircle size={21} />
          </span>
          <p>Cancelled</p>
          <h2>{cancelledCount}</h2>
        </button>
      </section>

      <section className="doctor-appointments-section">
        <div className="doctor-section-heading">
          <h2>Patient appointments</h2>
          <p className="muted">
            {appointments.length} appointment
            {appointments.length === 1 ? "" : "s"} in total
          </p>
        </div>

        {appointments.length > 0 && (
          <div className="appointment-tabs">
            {filterTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={
                  activeFilter === tab.id
                    ? "appointment-tab active"
                    : "appointment-tab"
                }
                onClick={() => setActiveFilter(tab.id)}
              >
                {tab.label} ({tab.count})
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="doctor-appointment-list" aria-label="Loading appointments">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="skeleton-card">
                <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 16 }}>
                  <div className="skeleton-circle" style={{ width: 46, height: 46 }} />
                  <div style={{ flex: 1 }}>
                    <div className="skeleton-line" style={{ width: "50%", marginBottom: 8 }} />
                    <div className="skeleton-line" style={{ width: "70%" }} />
                  </div>
                </div>
                <div className="skeleton-line" style={{ width: "100%", height: 38 }} />
              </div>
            ))}
          </div>
        ) : visibleAppointments.length === 0 ? (
          <div className="doctor-empty-state">
            <CalendarDays size={38} />
            <h3>
              {appointments.length === 0
                ? "No appointments yet"
                : "No appointments in this filter"}
            </h3>
            <p>
              {appointments.length === 0
                ? "Appointments assigned to your doctor profile will appear here."
                : "Try selecting another status filter."}
            </p>
          </div>
        ) : (
          <div className="doctor-appointment-list">
            {visibleAppointments.map((appointment) => {
              const canComplete = isAppointmentPast(
                appointment.appointmentDate,
                appointment.appointmentTime
              );
              const patientName = appointment.patient?.name || "Patient";
              const patientPalette = getAvatarPalette(patientName);

              return (
                <article
                  className="doctor-appointment-card"
                  key={appointment._id}
                >
                  <div className="doctor-appointment-top">
                    <div className="doctor-patient-info">
                      <span
                        className="doctor-patient-avatar"
                        style={{
                          backgroundColor: patientPalette.bg,
                          color: patientPalette.text,
                        }}
                      >
                        {getInitials(patientName, "PT")}
                      </span>

                      <div>
                        <h3>{patientName}</h3>
                        <p>
                          {appointment.patient?.email || "Email unavailable"}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`doctor-status doctor-status-${appointment.status}`}
                    >
                      {appointment.status}
                    </span>
                  </div>

                  <div className="doctor-appointment-details">
                    <div>
                      <CalendarDays size={16} />
                      <span>
                        {formatAppointmentDate(appointment.appointmentDate)}
                      </span>
                    </div>

                    <div>
                      <Clock3 size={16} />
                      <span>
                        {appointment.appointmentTime
                          ? formatTimeLabel(appointment.appointmentTime)
                          : "—"}
                      </span>
                    </div>
                  </div>

                  <div className="doctor-appointment-reason">
                    <span>Reason for visit</span>
                    <p>{appointment.reason || "Not provided"}</p>
                  </div>

                  {["pending", "confirmed"].includes(appointment.status) && (
                    <div className="doctor-appointment-actions">
                      {appointment.status === "pending" && (
                        <button
                          type="button"
                          className="button button-primary button-sm"
                          disabled={updatingId === appointment._id}
                          onClick={() =>
                            updateStatus(appointment._id, "confirmed")
                          }
                        >
                          Confirm
                        </button>
                      )}

                      <button
                        type="button"
                        className="button button-danger-outline button-sm"
                        disabled={updatingId === appointment._id}
                        onClick={() =>
                          updateStatus(appointment._id, "cancelled")
                        }
                      >
                        Cancel
                      </button>

                      {canComplete && (
                        <button
                          type="button"
                          className="button button-secondary button-sm"
                          disabled={updatingId === appointment._id}
                          onClick={() =>
                            updateStatus(appointment._id, "completed")
                          }
                        >
                          Mark completed
                        </button>
                      )}

                      {updatingId === appointment._id && (
                        <span className="doctor-updating">
                          Updating...
                        </span>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};

export default DoctorDashboard;
