import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  CalendarDays,
  Stethoscope,
  RefreshCw,
  Plus,
  Pencil,
  UserX,
  UserCheck,
  KeyRound,
  Check,
  X,
  Search,
  History,
  ArrowLeft,
} from "lucide-react";
import { apiFetch } from "../services/api";
import { getStoredUser, getToken } from "../utils/auth";
import { getAvatarPalette, getInitials } from "../utils/avatar";
import {
  formatAppointmentDate,
  formatTimeLabel,
  isAppointmentPast,
} from "../utils/date";
import "./AdminDashboard.css";

const emptyDoctor = {
  name: "",
  specialty: "",
  qualification: "",
  experience: "",
  fee: "",
  location: "",
  about: "",
  profileImage: "",
  startTime: "09:00",
  endTime: "17:00",
  slotDuration: "30",
};

const AdminDashboard = () => {
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [patients, setPatients] = useState([]);
  const [activeSection, setActiveSection] = useState("all");
  const [appointmentFilter, setAppointmentFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [historyPatient, setHistoryPatient] = useState(null);
  const [patientHistory, setPatientHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyDoctor);

  // Doctor login provisioning modal state
  const [accountDoctor, setAccountDoctor] = useState(null);
  const [accountForm, setAccountForm] = useState({ email: "", password: "" });
  const [accountError, setAccountError] = useState("");
  const [creatingAccount, setCreatingAccount] = useState(false);

  const [updatingAppointmentId, setUpdatingAppointmentId] = useState("");

  const historyAbortRef = useRef(null);

  const redirectToLogin = useCallback(
    (notice = "Your session expired. Please log in again.") => {
      navigate("/login", {
        replace: true,
        state: { message: notice },
      });
    },
    [navigate]
  );

  const fetchAdminData = useCallback(
    async (signal) => {
      const token = getToken();
      const user = getStoredUser();

      if (!token || user?.role !== "admin") {
        redirectToLogin("Please log in with an administrator account.");
        return null;
      }

      const [doctorData, appointmentData, patientData] = await Promise.all([
        apiFetch("/admin/doctors", { signal }),
        apiFetch("/admin/appointments", { signal }),
        apiFetch("/admin/patients", { signal }),
      ]);

      return {
        doctors: Array.isArray(doctorData)
          ? doctorData
          : doctorData.doctors || doctorData.data || [],
        appointments:
          appointmentData.appointments ||
          (Array.isArray(appointmentData) ? appointmentData : []),
        patients:
          patientData.patients ||
          (Array.isArray(patientData) ? patientData : []),
      };
    },
    [redirectToLogin]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const result = await fetchAdminData();
      if (!result) return;
      setDoctors(result.doctors);
      setAppointments(result.appointments);
      setPatients(result.patients);
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setError(err.message || "Unable to load dashboard.");
    } finally {
      setLoading(false);
    }
  }, [fetchAdminData, redirectToLogin]);

  useEffect(() => {
    const controller = new AbortController();

    fetchAdminData(controller.signal)
      .then((result) => {
        if (!result || controller.signal.aborted) return;
        setDoctors(result.doctors);
        setAppointments(result.appointments);
        setPatients(result.patients);
        setError("");
      })
      .catch((err) => {
        if (err.name === "AbortError" || controller.signal.aborted) return;
        if (err.status === 401) {
          redirectToLogin();
          return;
        }
        setError(err.message || "Unable to load dashboard.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
      historyAbortRef.current?.abort();
    };
  }, [fetchAdminData, redirectToLogin]);

  const closeHistoryModal = useCallback(() => {
    historyAbortRef.current?.abort();
    setHistoryPatient(null);
    setPatientHistory([]);
    setHistoryError("");
  }, []);

  const closeForm = useCallback(() => {
    if (saving) return;
    setShowForm(false);
    setEditingId(null);
    setForm({ ...emptyDoctor });
    setFormError("");
  }, [saving]);

  const closeAccountModal = useCallback(() => {
    if (creatingAccount) return;
    setAccountDoctor(null);
    setAccountForm({ email: "", password: "" });
    setAccountError("");
  }, [creatingAccount]);

  useEffect(() => {
    if (!showForm && !historyPatient && !accountDoctor) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        if (showForm) {
          closeForm();
        } else if (accountDoctor) {
          closeAccountModal();
        } else if (historyPatient) {
          closeHistoryModal();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    showForm,
    historyPatient,
    accountDoctor,
    closeForm,
    closeAccountModal,
    closeHistoryModal,
  ]);

  const openAddForm = () => {
    setEditingId(null);
    setForm({ ...emptyDoctor });
    setFormError("");
    setShowForm(true);
  };

  const openEditForm = (doctor) => {
    setEditingId(doctor._id || doctor.id);
    setForm({
      name: doctor.name || "",
      specialty: doctor.specialty || "",
      qualification: doctor.qualification || "",
      experience: doctor.experience ?? "",
      fee: doctor.fee ?? "",
      location: doctor.location || "",
      about: doctor.about || "",
      profileImage: doctor.profileImage || "",
      startTime: doctor.workingHours?.start || "09:00",
      endTime: doctor.workingHours?.end || "17:00",
      slotDuration: String(doctor.slotDuration || 30),
    });
    setFormError("");
    setShowForm(true);
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const saveDoctor = async (event) => {
    event.preventDefault();
    setFormError("");

    if (
      !form.name.trim() ||
      !form.specialty.trim() ||
      !form.qualification.trim() ||
      !form.location.trim() ||
      !form.about.trim()
    ) {
      setFormError("Please complete all required fields.");
      return;
    }

    const experienceNum = Number(form.experience);
    const feeNum = Number(form.fee);

    if (
      form.experience === "" ||
      !Number.isFinite(experienceNum) ||
      experienceNum < 0 ||
      !Number.isInteger(experienceNum) ||
      form.fee === "" ||
      !Number.isFinite(feeNum) ||
      feeNum < 0
    ) {
      setFormError("Enter valid non-negative experience and fee values.");
      return;
    }

    if (form.startTime >= form.endTime) {
      setFormError("Clinic end time must be after start time.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      specialty: form.specialty.trim(),
      qualification: form.qualification.trim(),
      experience: experienceNum,
      fee: feeNum,
      location: form.location.trim(),
      about: form.about.trim(),
      profileImage: form.profileImage.trim(),
      workingHours: {
        start: form.startTime,
        end: form.endTime,
      },
      slotDuration: Number(form.slotDuration) || 30,
    };

    setSaving(true);

    try {
      await apiFetch(
        editingId ? `/doctors/${editingId}` : "/doctors",
        {
          method: editingId ? "PUT" : "POST",
          body: payload,
        }
      );

      setShowForm(false);
      setEditingId(null);
      setForm({ ...emptyDoctor });
      await loadData();
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setFormError(err.message || "Unable to save doctor.");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateAccount = async (event) => {
    event.preventDefault();
    if (!accountDoctor) return;
    setAccountError("");

    const trimmedEmail = accountForm.email.trim();
    if (!trimmedEmail) {
      setAccountError("Email is required.");
      return;
    }

    if (!accountForm.password.trim() || accountForm.password.length < 8) {
      setAccountError("Password must contain at least 8 characters.");
      return;
    }

    try {
      setCreatingAccount(true);
      await apiFetch(
        `/admin/doctors/${accountDoctor._id || accountDoctor.id}/account`,
        {
          method: "POST",
          body: {
            email: trimmedEmail,
            password: accountForm.password,
          },
        }
      );

      setAccountDoctor(null);
      setAccountForm({ email: "", password: "" });
      await loadData();
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setAccountError(err.message || "Unable to create doctor login.");
    } finally {
      setCreatingAccount(false);
    }
  };

  const deactivateDoctor = async (doctor) => {
    const doctorId = doctor._id || doctor.id;

    if (
      !window.confirm(
        `Deactivate ${doctor.name}? Confirm only if you want to remove this doctor from active listings.`
      )
    ) {
      return;
    }

    try {
      await apiFetch(`/doctors/${doctorId}`, {
        method: "DELETE",
      });

      await loadData();
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setError(err.message || "Unable to deactivate doctor.");
    }
  };

  const reactivateDoctor = async (doctor) => {
    const doctorId = doctor._id || doctor.id;

    try {
      await apiFetch(`/doctors/${doctorId}`, {
        method: "PUT",
        body: { isActive: true },
      });

      await loadData();
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setError(err.message || "Unable to reactivate doctor.");
    }
  };

  const updateAppointmentStatus = async (appointmentId, status) => {
    if (
      status === "cancelled" &&
      !window.confirm("Are you sure you want to cancel this appointment?")
    ) {
      return;
    }

    try {
      setUpdatingAppointmentId(appointmentId);
      setError("");
      await apiFetch(`/admin/appointments/${appointmentId}/status`, {
        method: "PATCH",
        body: { status },
      });
      await loadData();
    } catch (err) {
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setError(err.message || "Unable to update appointment status.");
    } finally {
      setUpdatingAppointmentId("");
    }
  };

  const viewHistory = async (patient) => {
    historyAbortRef.current?.abort();
    const controller = new AbortController();
    historyAbortRef.current = controller;

    setHistoryPatient(patient);
    setPatientHistory([]);
    setHistoryError("");
    setHistoryLoading(true);

    try {
      const data = await apiFetch(
        `/admin/patients/${patient._id}/appointments`,
        { signal: controller.signal }
      );

      if (!controller.signal.aborted) {
        setHistoryPatient(data.patient || patient);
        setPatientHistory(data.appointments || []);
      }
    } catch (err) {
      if (err.name === "AbortError") return;
      if (err.status === 401) {
        redirectToLogin();
        return;
      }
      setHistoryError(err.message || "Unable to load patient history.");
    } finally {
      if (!controller.signal.aborted) {
        setHistoryLoading(false);
      }
    }
  };

  const filteredPatients = patients.filter((patient) => {
    const term = search.trim().toLowerCase();
    return (
      patient.name?.toLowerCase().includes(term) ||
      patient.email?.toLowerCase().includes(term)
    );
  });

  const pendingAppointmentsCount = useMemo(
    () => appointments.filter((item) => item.status === "pending").length,
    [appointments]
  );

  const visibleAppointments = useMemo(() => {
    if (appointmentFilter === "all") return appointments;
    return appointments.filter((item) => item.status === appointmentFilter);
  }, [appointments, appointmentFilter]);

  const showDoctors = activeSection === "all" || activeSection === "doctors";
  const showPatients = activeSection === "all" || activeSection === "patients";
  const showAppointments =
    activeSection === "all" || activeSection === "appointments";

  return (
    <main className="admin-page">
      <header className="admin-header">
        <div>
          <span className="eyebrow">MediBook Administration</span>
          <h1>Admin Dashboard</h1>
          <p>Manage doctors, login accounts, patients, and appointments.</p>
        </div>
        <div className="admin-header-actions">
          <button
            type="button"
            className="button button-secondary button-sm"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw size={15} />
            {loading ? "Refreshing..." : "Refresh"}
          </button>
          <button
            type="button"
            className="button button-primary button-sm"
            onClick={openAddForm}
          >
            <Plus size={15} /> Add Doctor
          </button>
        </div>
      </header>

      <section className="admin-stats">
        <button
          type="button"
          className={`admin-stat ${activeSection === "doctors" ? "active-stat" : ""}`}
          onClick={() =>
            setActiveSection((prev) => (prev === "doctors" ? "all" : "doctors"))
          }
        >
          <div className="admin-stat-icon"><Stethoscope size={21} /></div>
          <p>Total doctors</p>
          <h2>{doctors.length}</h2>
        </button>

        <button
          type="button"
          className={`admin-stat ${activeSection === "appointments" ? "active-stat" : ""}`}
          onClick={() =>
            setActiveSection((prev) =>
              prev === "appointments" ? "all" : "appointments"
            )
          }
        >
          <div className="admin-stat-icon"><CalendarDays size={21} /></div>
          <p>Total appointments</p>
          <h2>{appointments.length}</h2>
        </button>

        <button
          type="button"
          className={`admin-stat ${activeSection === "patients" ? "active-stat" : ""}`}
          onClick={() =>
            setActiveSection((prev) =>
              prev === "patients" ? "all" : "patients"
            )
          }
        >
          <div className="admin-stat-icon"><Users size={21} /></div>
          <p>Patients · {pendingAppointmentsCount} pending</p>
          <h2>{patients.length}</h2>
        </button>
      </section>

      <div className="appointment-tabs" role="tablist" aria-label="Admin sections">
        {[
          { id: "all", label: "All Sections" },
          { id: "doctors", label: `Doctors (${doctors.length})` },
          { id: "patients", label: `Patients (${patients.length})` },
          { id: "appointments", label: `Appointments (${appointments.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeSection === tab.id}
            className={
              activeSection === tab.id
                ? "appointment-tab active"
                : "appointment-tab"
            }
            onClick={() => setActiveSection(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="skeleton-card" aria-label="Loading admin dashboard">
          <div className="skeleton-line" style={{ width: "30%", height: 20, marginBottom: 18 }} />
          <div className="skeleton-line" style={{ width: "100%", height: 42, marginBottom: 12 }} />
          <div className="skeleton-line" style={{ width: "100%", height: 42, marginBottom: 12 }} />
          <div className="skeleton-line" style={{ width: "100%", height: 42 }} />
        </div>
      ) : error ? (
        <div className="admin-error">
          <p style={{ marginBottom: 12 }}>{error}</p>
          <button type="button" className="button button-secondary button-sm" onClick={loadData}>
            Try again
          </button>
        </div>
      ) : (
        <>
          {showDoctors && (
            <section className="admin-section">
              <div className="admin-section-heading">
                <h2>Doctors ({doctors.length})</h2>
                <button
                  type="button"
                  className="button button-primary button-sm"
                  onClick={openAddForm}
                >
                  <Plus size={15} /> Add Doctor
                </button>
              </div>

              {doctors.length === 0 ? (
                <p className="admin-message">No doctors found.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Name</th><th>Specialty</th><th>Location</th>
                        <th>Fee</th><th>Login Account</th><th>Status</th><th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {doctors.map((doctor) => {
                        const palette = getAvatarPalette(doctor.name);
                        return (
                          <tr key={doctor._id || doctor.id}>
                            <td>
                              <div className="admin-cell-person">
                                <span
                                  className="admin-cell-avatar"
                                  style={{ backgroundColor: palette.bg, color: palette.text }}
                                >
                                  {getInitials(doctor.name, "DR")}
                                </span>
                                <strong>{doctor.name}</strong>
                              </div>
                            </td>
                            <td>{doctor.specialty}</td>
                            <td>{doctor.location}</td>
                            <td>₹{doctor.fee}</td>
                            <td>
                              {doctor.user?.email ? (
                                <span className="admin-status active">
                                  {doctor.user.email}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  className="button button-secondary button-sm"
                                  onClick={() => {
                                    setAccountDoctor(doctor);
                                    setAccountForm({ email: "", password: "" });
                                    setAccountError("");
                                  }}
                                >
                                  <KeyRound size={13} /> Create Login
                                </button>
                              )}
                            </td>
                            <td>
                              <span className={
                                doctor.isActive !== false
                                  ? "admin-status active"
                                  : "admin-status inactive"
                              }>
                                {doctor.isActive !== false ? "Active" : "Inactive"}
                              </span>
                            </td>
                            <td>
                              <div className="admin-row-actions">
                                <button
                                  type="button"
                                  className="admin-icon-button"
                                  title="Edit doctor"
                                  onClick={() => openEditForm(doctor)}
                                >
                                  <Pencil size={15} />
                                </button>
                                {doctor.isActive !== false ? (
                                  <button
                                    type="button"
                                    className="admin-icon-button admin-danger-button"
                                    title="Deactivate doctor"
                                    onClick={() => deactivateDoctor(doctor)}
                                  >
                                    <UserX size={15} />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="admin-icon-button"
                                    title="Reactivate doctor"
                                    onClick={() => reactivateDoctor(doctor)}
                                  >
                                    <UserCheck size={15} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {showPatients && (
            <section className="admin-section">
              <div className="admin-section-heading">
                <h2>Patients ({patients.length})</h2>
                <div className="admin-search">
                  <Search size={17} />
                  <input
                    type="search"
                    placeholder="Search name or email..."
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    aria-label="Search patients by name or email"
                  />
                </div>
              </div>

              {filteredPatients.length === 0 ? (
                <p className="admin-message">
                  {patients.length === 0
                    ? "No registered patients found."
                    : "No patients match your search."}
                </p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Patient</th>
                        <th>Email</th>
                        <th>Registered</th>
                        <th>Appointments</th>
                        <th>History</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPatients.map((patient) => {
                        const palette = getAvatarPalette(patient.name);
                        return (
                          <tr key={patient._id}>
                            <td>
                              <div className="admin-cell-person">
                                <span
                                  className="admin-cell-avatar"
                                  style={{ backgroundColor: palette.bg, color: palette.text }}
                                >
                                  {getInitials(patient.name, "PT")}
                                </span>
                                <strong>{patient.name}</strong>
                              </div>
                            </td>
                            <td>{patient.email}</td>
                            <td>
                              {patient.createdAt
                                ? formatAppointmentDate(patient.createdAt)
                                : "—"}
                            </td>
                            <td>{patient.appointmentCount ?? 0}</td>
                            <td>
                              <button
                                type="button"
                                className="button button-secondary button-sm"
                                onClick={() => viewHistory(patient)}
                              >
                                <History size={14} /> View History
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {showAppointments && (
            <section className="admin-section">
              <div className="admin-section-heading">
                <h2>Appointments ({visibleAppointments.length})</h2>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {["all", "pending", "confirmed", "completed", "cancelled"].map(
                    (status) => (
                      <button
                        key={status}
                        type="button"
                        className={`chip-btn ${appointmentFilter === status ? "active" : ""}`}
                        onClick={() => setAppointmentFilter(status)}
                        style={{ textTransform: "capitalize" }}
                      >
                        {status}
                      </button>
                    )
                  )}
                </div>
              </div>

              {visibleAppointments.length === 0 ? (
                <p className="admin-message">No appointments found.</p>
              ) : (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Patient</th><th>Doctor</th><th>Date</th>
                        <th>Time</th><th>Status</th><th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleAppointments.map((appointment) => {
                        const canUpdate = ["pending", "confirmed"].includes(
                          appointment.status
                        );
                        const canComplete = isAppointmentPast(
                          appointment.appointmentDate,
                          appointment.appointmentTime
                        );
                        const busy = updatingAppointmentId === appointment._id;

                        return (
                          <tr key={appointment._id || appointment.id}>
                            <td>{appointment.patient?.name || "Unknown patient"}</td>
                            <td>{appointment.doctor?.name || "Unknown doctor"}</td>
                            <td>
                              {appointment.appointmentDate
                                ? formatAppointmentDate(appointment.appointmentDate)
                                : "—"}
                            </td>
                            <td>
                              {appointment.appointmentTime
                                ? formatTimeLabel(appointment.appointmentTime)
                                : "—"}
                            </td>
                            <td>
                              <span
                                className={`admin-status status-${appointment.status}`}
                              >
                                {appointment.status}
                              </span>
                            </td>
                            <td>
                              {canUpdate ? (
                                <div className="admin-row-actions">
                                  {appointment.status === "pending" && (
                                    <button
                                      type="button"
                                      className="admin-icon-button"
                                      title="Confirm appointment"
                                      disabled={busy}
                                      onClick={() =>
                                        updateAppointmentStatus(
                                          appointment._id,
                                          "confirmed"
                                        )
                                      }
                                    >
                                      <Check size={15} />
                                    </button>
                                  )}
                                  {canComplete && (
                                    <button
                                      type="button"
                                      className="admin-icon-button"
                                      title="Mark completed"
                                      disabled={busy}
                                      onClick={() =>
                                        updateAppointmentStatus(
                                          appointment._id,
                                          "completed"
                                        )
                                      }
                                    >
                                      <UserCheck size={15} />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="admin-icon-button admin-danger-button"
                                    title="Cancel appointment"
                                    disabled={busy}
                                    onClick={() =>
                                      updateAppointmentStatus(
                                        appointment._id,
                                        "cancelled"
                                      )
                                    }
                                  >
                                    <X size={15} />
                                  </button>
                                </div>
                              ) : (
                                <span className="muted small">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}

      {historyPatient && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeHistoryModal();
          }}
        >
          <section className="modal-panel modal-panel-wide" role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <span className="eyebrow" style={{ marginBottom: 8 }}>Patient record</span>
                <h2 style={{ margin: "0 0 4px" }}>{historyPatient.name}'s Appointment History</h2>
                <p className="muted small" style={{ margin: 0 }}>{historyPatient.email}</p>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Close history"
                onClick={closeHistoryModal}
              >
                <X size={18} />
              </button>
            </div>

            {historyLoading ? (
              <p className="admin-message">Loading appointment history...</p>
            ) : historyError ? (
              <div className="admin-error">{historyError}</div>
            ) : patientHistory.length === 0 ? (
              <p className="admin-message">This patient has no appointments.</p>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Doctor</th><th>Date</th><th>Time</th><th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {patientHistory.map((appointment) => (
                      <tr key={appointment._id}>
                        <td>{appointment.doctor?.name || "Unknown doctor"}</td>
                        <td>
                          {appointment.appointmentDate
                            ? formatAppointmentDate(appointment.appointmentDate)
                            : "—"}
                        </td>
                        <td>
                          {appointment.appointmentTime
                            ? formatTimeLabel(appointment.appointmentTime)
                            : "—"}
                        </td>
                        <td>
                          <span
                            className={`admin-status status-${appointment.status}`}
                          >
                            {appointment.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="admin-modal-actions">
              <button
                type="button"
                className="button button-secondary"
                onClick={closeHistoryModal}
              >
                <ArrowLeft size={15} /> Back to Patients
              </button>
            </div>
          </section>
        </div>
      )}

      {accountDoctor && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeAccountModal();
          }}
        >
          <section className="modal-panel" role="dialog" aria-modal="true">
            <div className="modal-header">
              <div>
                <span className="eyebrow" style={{ marginBottom: 8 }}>Doctor account provisioning</span>
                <h2 style={{ margin: 0 }}>Create Login for {accountDoctor.name}</h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closeAccountModal}
                aria-label="Close modal"
                disabled={creatingAccount}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateAccount}>
              <label className="form-label">
                Doctor login email *
                <input
                  type="email"
                  value={accountForm.email}
                  onChange={(e) =>
                    setAccountForm((p) => ({ ...p, email: e.target.value }))
                  }
                  placeholder="doctor@clinic.com"
                  required
                />
              </label>
              <label className="form-label">
                Temporary password (min 8 chars) *
                <input
                  type="password"
                  minLength={8}
                  value={accountForm.password}
                  onChange={(e) =>
                    setAccountForm((p) => ({ ...p, password: e.target.value }))
                  }
                  required
                />
              </label>

              {accountError && (
                <p className="error-message" role="alert">
                  {accountError}
                </p>
              )}

              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={closeAccountModal}
                  disabled={creatingAccount}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="button button-primary"
                  disabled={creatingAccount}
                >
                  {creatingAccount ? "Creating..." : "Create & Link Login"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showForm && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <section
            className="modal-panel modal-panel-wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="doctor-form-title"
          >
            <div className="modal-header">
              <div>
                <span className="eyebrow" style={{ marginBottom: 8 }}>Doctor management</span>
                <h2 id="doctor-form-title" style={{ margin: 0 }}>
                  {editingId ? "Edit Doctor" : "Add Doctor"}
                </h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={closeForm}
                aria-label="Close form"
                disabled={saving}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={saveDoctor}>
              <div className="admin-form-grid">
                <label className="form-label">Doctor name *
                  <input name="name" value={form.name} onChange={handleFormChange} required maxLength={100} />
                </label>
                <label className="form-label">Specialty *
                  <input name="specialty" value={form.specialty} onChange={handleFormChange} required />
                </label>
                <label className="form-label">Qualification *
                  <input name="qualification" value={form.qualification} onChange={handleFormChange} required />
                </label>
                <label className="form-label">Experience (years) *
                  <input name="experience" type="number" min="0" step="1" value={form.experience} onChange={handleFormChange} required />
                </label>
                <label className="form-label">Consultation fee (₹) *
                  <input name="fee" type="number" min="0" step="1" value={form.fee} onChange={handleFormChange} required />
                </label>
                <label className="form-label">Location *
                  <input name="location" value={form.location} onChange={handleFormChange} required />
                </label>
                <label className="form-label">Clinic start time
                  <input name="startTime" type="time" value={form.startTime} onChange={handleFormChange} required />
                </label>
                <label className="form-label">Clinic end time
                  <input name="endTime" type="time" value={form.endTime} onChange={handleFormChange} required />
                </label>
                <label className="form-label">Slot duration (mins)
                  <input name="slotDuration" type="number" min="10" max="120" step="5" value={form.slotDuration} onChange={handleFormChange} required />
                </label>
                <label className="form-label">Profile image URL
                  <input name="profileImage" type="url" value={form.profileImage} onChange={handleFormChange} placeholder="https://example.com/doctor.jpg" />
                </label>
                <label className="form-label admin-form-full">About doctor *
                  <textarea name="about" value={form.about} onChange={handleFormChange} rows="3" required />
                </label>
              </div>

              {formError && <p className="error-message" role="alert">{formError}</p>}

              <div className="admin-modal-actions">
                <button type="button" className="button button-secondary" onClick={closeForm} disabled={saving}>Cancel</button>
                <button type="submit" className="button button-primary" disabled={saving}>
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Create Doctor"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
};

export default AdminDashboard;
