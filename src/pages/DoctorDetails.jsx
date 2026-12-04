import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  Heart,
  MapPin,
  Star,
} from "lucide-react";
import { apiFetch } from "../services/api";
import { getDashboardPath, getStoredUser, getToken } from "../utils/auth";
import { getAvatarPalette, getInitials } from "../utils/avatar";
import {
  formatAppointmentDate,
  formatTimeLabel,
  generateTimeSlots,
  getLocalTodayString,
  isSlotPastOrInvalid,
} from "../utils/date";
import {
  getFavoriteDoctorIds,
  subscribeFavoritesChange,
  toggleFavoriteDoctorId,
} from "../utils/favorites";

const getUpcomingDays = (count = 7) => {
  const days = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);

  for (let i = 0; i < count; i += 1) {
    const dt = new Date(base);
    dt.setDate(base.getDate() + i);
    const yyyy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const dd = String(dt.getDate()).padStart(2, "0");
    const iso = `${yyyy}-${mm}-${dd}`;
    const weekday =
      i === 0
        ? "Today"
        : i === 1
          ? "Tmrw"
          : dt.toLocaleDateString("en-US", { weekday: "short" });

    days.push({
      iso,
      weekday,
      dayNum: dt.getDate(),
      month: dt.toLocaleDateString("en-US", { month: "short" }),
    });
  }

  return days;
};

const getSlotPeriod = (slot) => {
  const hour = Number(String(slot).split(":")[0]);
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
};

const DoctorDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const localToday = getLocalTodayString();
  const upcomingDays = useMemo(() => getUpcomingDays(7), []);

  const [doctor, setDoctor] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [reviewFilter, setReviewFilter] = useState("all");
  const [slotsState, setSlotsState] = useState({ date: "", slots: [] });
  const [favoriteIds, setFavoriteIds] = useState(() => getFavoriteDoctorIds());
  const [imageError, setImageError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({
    appointmentDate: localToday,
    appointmentTime: "",
    reason: "",
  });

  const user = getStoredUser();
  const isNonPatient = Boolean(getToken() && user && user.role !== "patient");

  useEffect(() => {
    return subscribeFavoritesChange(setFavoriteIds);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const fetchDoctorAndReviews = async () => {
      try {
        setLoading(true);
        setError("");
        setImageError(false);

        const [doctorData, reviewData] = await Promise.all([
          apiFetch(`/doctors/${id}`, {
            auth: false,
            handleUnauthorized: false,
            signal: controller.signal,
          }),
          apiFetch(`/reviews/doctor/${id}`, {
            auth: false,
            handleUnauthorized: false,
            signal: controller.signal,
          }).catch(() => ({ reviews: [] })),
        ]);

        if (!controller.signal.aborted) {
          setDoctor(doctorData.doctor || doctorData.data || doctorData);
          setReviews(reviewData.reviews || []);
        }
      } catch (err) {
        if (err.name !== "AbortError" && !controller.signal.aborted) {
          setError(err.message || "Failed to load doctor.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchDoctorAndReviews();

    return () => {
      controller.abort();
    };
  }, [id]);

  const refreshBookedSlots = useCallback(
    (dateStr, signal) => {
      if (!dateStr) return Promise.resolve();
      return apiFetch(`/doctors/${id}/booked-slots?date=${dateStr}`, {
        auth: false,
        handleUnauthorized: false,
        signal,
      })
        .then((data) => {
          if (!signal?.aborted) {
            setSlotsState({
              date: dateStr,
              slots: data.bookedSlots || [],
            });
          }
        })
        .catch(() => {
          if (!signal?.aborted) {
            setSlotsState({
              date: dateStr,
              slots: [],
            });
          }
        });
    },
    [id]
  );

  useEffect(() => {
    if (!form.appointmentDate) {
      return undefined;
    }

    const controller = new AbortController();

    apiFetch(`/doctors/${id}/booked-slots?date=${form.appointmentDate}`, {
      auth: false,
      handleUnauthorized: false,
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setSlotsState({
            date: form.appointmentDate,
            slots: data.bookedSlots || [],
          });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setSlotsState({
            date: form.appointmentDate,
            slots: [],
          });
        }
      });

    return () => {
      controller.abort();
    };
  }, [id, form.appointmentDate]);

  const bookedSlots = useMemo(
    () =>
      form.appointmentDate && slotsState.date === form.appointmentDate
        ? slotsState.slots
        : [],
    [form.appointmentDate, slotsState]
  );
  const loadingSlots = Boolean(
    form.appointmentDate && slotsState.date !== form.appointmentDate
  );

  const availableSlots = useMemo(
    () =>
      generateTimeSlots(
        doctor?.workingHours || { start: "09:00", end: "17:00" },
        doctor?.slotDuration || 30
      ),
    [doctor]
  );

  const groupedSlots = useMemo(() => {
    const groups = { Morning: [], Afternoon: [], Evening: [] };
    availableSlots.forEach((slot) => {
      const period = getSlotPeriod(slot);
      groups[period].push(slot);
    });
    return Object.entries(groups).filter(([, list]) => list.length > 0);
  }, [availableSlots]);

  const openSlotCount = useMemo(() => {
    if (!form.appointmentDate) return 0;
    return availableSlots.filter(
      (slot) =>
        !bookedSlots.includes(slot) &&
        !isSlotPastOrInvalid(form.appointmentDate, slot)
    ).length;
  }, [availableSlots, bookedSlots, form.appointmentDate]);

  const filteredReviews = useMemo(() => {
    if (reviewFilter === "all") return reviews;
    if (reviewFilter === "5") return reviews.filter((r) => Number(r.rating) === 5);
    if (reviewFilter === "4") return reviews.filter((r) => Number(r.rating) === 4);
    return reviews.filter((r) => Number(r.rating) <= 3);
  }, [reviews, reviewFilter]);

  const selectDate = (dateStr) => {
    setForm((current) => ({
      ...current,
      appointmentDate: dateStr,
      appointmentTime: "",
    }));
    setError("");
    setMessage("");
  };

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === "appointmentDate" ? { appointmentTime: "" } : {}),
    }));

    setError("");
    setMessage("");
  };

  const handleBooking = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    const token = getToken();

    if (!token) {
      navigate("/login", {
        state: {
          from: { pathname: `/doctors/${id}` },
          message: "Please log in before booking an appointment.",
        },
      });
      return;
    }

    if (isNonPatient) {
      setError("Only patient accounts can book appointments.");
      return;
    }

    if (!form.appointmentDate || !form.appointmentTime) {
      setError("Please select a date and time.");
      return;
    }

    if (isSlotPastOrInvalid(form.appointmentDate, form.appointmentTime)) {
      setError("Please select a valid future date and time.");
      return;
    }

    try {
      setBooking(true);

      await apiFetch("/appointments", {
        method: "POST",
        body: {
          doctor: id,
          appointmentDate: form.appointmentDate,
          appointmentTime: form.appointmentTime,
          reason: form.reason.trim(),
        },
      });

      const bookedDate = form.appointmentDate;
      const bookedTime = form.appointmentTime;
      setMessage(
        `Appointment booked for ${formatAppointmentDate(`${bookedDate}T00:00:00.000Z`)} at ${formatTimeLabel(bookedTime)}!`
      );

      setForm((current) => ({
        ...current,
        appointmentTime: "",
        reason: "",
      }));
      await refreshBookedSlots(bookedDate);
    } catch (err) {
      if (err.status === 401) {
        navigate("/login", {
          state: {
            from: { pathname: `/doctors/${id}` },
            message: "Please log in again.",
          },
        });
        return;
      }

      setError(err.message || "Appointment booking failed.");
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <main className="section container">
        <div className="profile-layout">
          <div className="profile-main">
            <div className="skeleton-card">
              <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
                <div className="skeleton-circle" style={{ width: 96, height: 96 }} />
                <div style={{ flex: 1 }}>
                  <div className="skeleton-line" style={{ width: "45%", height: 22, marginBottom: 12 }} />
                  <div className="skeleton-line" style={{ width: "65%", marginBottom: 10 }} />
                  <div className="skeleton-line" style={{ width: "35%" }} />
                </div>
              </div>
            </div>
          </div>
          <div className="skeleton-card">
            <div className="skeleton-line" style={{ width: "60%", height: 20, marginBottom: 18 }} />
            <div className="skeleton-line" style={{ width: "100%", height: 42, marginBottom: 16 }} />
            <div className="skeleton-line" style={{ width: "100%", height: 96 }} />
          </div>
        </div>
      </main>
    );
  }

  if (error && !doctor) {
    return (
      <main className="section container">
        <p className="error-message">{error}</p>
        <Link to="/doctors" className="button button-primary">
          Back to doctors
        </Link>
      </main>
    );
  }

  if (!doctor) {
    return (
      <main className="section container">
        <h1>Doctor not found</h1>
        <Link to="/doctors">Browse doctors</Link>
      </main>
    );
  }

  const hasReviews = Number(doctor.reviews) > 0;
  const doctorId = doctor._id || doctor.id || id;
  const isFavorite = favoriteIds.includes(String(doctorId));
  const initials = doctor.initials || getInitials(doctor.name, "DR");
  const palette = getAvatarPalette(doctor.name);
  const avatarBg = doctor.color || palette.bg;
  const avatarText = doctor.color ? "#132a3e" : palette.text;

  return (
    <main className="section container">
      <Link to="/doctors" className="back-link">
        <ArrowLeft size={16} /> Back to doctors
      </Link>

      <div className="profile-layout">
        <div className="profile-main">
          <section className="profile-card">
            {doctor.profileImage && !imageError ? (
              <img
                src={doctor.profileImage}
                alt={doctor.name}
                className="profile-avatar"
                style={{ objectFit: "cover" }}
                onError={() => setImageError(true)}
              />
            ) : (
              <div
                className="profile-avatar"
                style={{ backgroundColor: avatarBg, color: avatarText }}
              >
                {initials}
              </div>
            )}

            <div className="profile-info" style={{ flex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <span className="eyebrow">{doctor.specialty}</span>
                <button
                  type="button"
                  className={`fav-btn ${isFavorite ? "is-fav" : ""}`}
                  onClick={() => toggleFavoriteDoctorId(doctorId)}
                  aria-label={isFavorite ? "Remove from saved doctors" : "Save doctor"}
                  aria-pressed={isFavorite}
                  title={isFavorite ? "Saved to favorites" : "Save doctor"}
                >
                  <Heart size={16} fill={isFavorite ? "currentColor" : "none"} />
                </button>
              </div>

              <h1>{doctor.name}</h1>

              <p>
                {doctor.qualification || "Qualified medical professional"}
              </p>

              <div className="profile-stats">
                <span>
                  <Star size={16} fill="currentColor" />
                  {hasReviews
                    ? `${doctor.rating} (${doctor.reviews} reviews)`
                    : "New specialist"}
                </span>

                <span>{doctor.experience ?? 0} years of experience</span>
              </div>

              <p className="profile-location">
                <MapPin size={16} />
                {doctor.location || "Location not provided"}
              </p>
            </div>
          </section>

          <section className="content-card">
            <h2>About the doctor</h2>
            <p>{doctor.about || "No biography available yet."}</p>

            <div className="detail-row">
              <span>Consultation fee</span>
              <strong>₹{doctor.fee ?? "Not available"}</strong>
            </div>
            <div className="detail-row">
              <span>Clinic hours</span>
              <strong>
                {formatTimeLabel(doctor.workingHours?.start || "09:00")} –{" "}
                {formatTimeLabel(doctor.workingHours?.end || "17:00")}
              </strong>
            </div>
            <div className="detail-row">
              <span>Slot duration</span>
              <strong>{doctor.slotDuration || 30} minutes</strong>
            </div>
          </section>

          <section className="content-card">
            <div className="review-filter-bar">
              <h2 style={{ margin: 0 }}>Patient reviews ({reviews.length})</h2>
              {reviews.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {[
                    { id: "all", label: "All" },
                    { id: "5", label: "5 ★" },
                    { id: "4", label: "4 ★" },
                    { id: "low", label: "≤ 3 ★" },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      className={`chip-btn ${reviewFilter === pill.id ? "active" : ""}`}
                      onClick={() => setReviewFilter(pill.id)}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {reviews.length === 0 ? (
              <p className="muted" style={{ marginTop: 10 }}>
                No patient reviews yet. Reviews appear after completed visits.
              </p>
            ) : filteredReviews.length === 0 ? (
              <p className="muted" style={{ marginTop: 10 }}>
                No reviews match this rating filter.
              </p>
            ) : (
              <div className="review-list">
                {filteredReviews.map((review) => (
                  <article key={review._id} className="review-item">
                    <div className="review-header">
                      <strong>{review.patient?.name || "Patient"}</strong>
                      <span className="review-stars">
                        <Star size={13} fill="currentColor" />
                        {review.rating}/5
                      </span>
                    </div>
                    {review.comment && (
                      <p className="review-comment">{review.comment}</p>
                    )}
                    <span className="small muted">
                      {formatAppointmentDate(review.createdAt)}
                    </span>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <section className="booking-card">
          <span className="eyebrow">Book a visit</span>

          <h2>Schedule an appointment</h2>

          <p className="muted">
            Tap a quick date below or pick any day from the calendar.
          </p>

          {isNonPatient ? (
            <div className="info-message">
              <p>
                Appointment booking is available for patient accounts only.
              </p>
              <Link
                to={getDashboardPath(user.role) || "/"}
                className="button button-primary"
              >
                Go to your dashboard
              </Link>
            </div>
          ) : (
            <form onSubmit={handleBooking} className="auth-form">
              <div className="form-label">
                <span>
                  <CalendarDays size={16} style={{ verticalAlign: "middle", marginRight: 6 }} />
                  Quick date select
                </span>
                <div className="date-strip" role="group" aria-label="Upcoming 7 days">
                  {upcomingDays.map((day) => (
                    <button
                      key={day.iso}
                      type="button"
                      className={`date-pill ${form.appointmentDate === day.iso ? "active" : ""}`}
                      onClick={() => selectDate(day.iso)}
                    >
                      <span>{day.weekday}</span>
                      <strong>{day.dayNum}</strong>
                    </button>
                  ))}
                </div>
                <input
                  type="date"
                  name="appointmentDate"
                  value={form.appointmentDate}
                  onChange={handleChange}
                  min={localToday}
                  aria-label="Appointment date"
                  required
                />
              </div>

              {form.appointmentDate && (
                <div className="form-label">
                  <span>
                    <Clock size={16} style={{ verticalAlign: "middle", marginRight: 6 }} />
                    Available time slots ({loadingSlots ? "..." : `${openSlotCount} open`})
                  </span>

                  {loadingSlots ? (
                    <div className="slot-grid">
                      {[0, 1, 2, 3, 4, 5].map((idx) => (
                        <div key={idx} className="skeleton-line" style={{ height: 36 }} />
                      ))}
                    </div>
                  ) : availableSlots.length > 0 ? (
                    <>
                      {openSlotCount === 0 && upcomingDays[1] && form.appointmentDate === localToday && (
                        <div className="info-message" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                          <span>No open slots left today.</span>
                          <button
                            type="button"
                            className="text-link"
                            style={{ border: 0, background: "transparent", fontSize: "0.8rem" }}
                            onClick={() => selectDate(upcomingDays[1].iso)}
                          >
                            Try Tomorrow
                          </button>
                        </div>
                      )}

                      {groupedSlots.map(([period, slots]) => {
                        const periodOpen = slots.filter(
                          (slot) =>
                            !bookedSlots.includes(slot) &&
                            !isSlotPastOrInvalid(form.appointmentDate, slot)
                        ).length;

                        return (
                          <div key={period} className="slot-period-group">
                            <div className="slot-period-label">
                              <span>{period}</span>
                              <span>{periodOpen} available</span>
                            </div>
                            <div className="slot-grid">
                              {slots.map((slot) => {
                                const isBooked = bookedSlots.includes(slot);
                                const isPast = isSlotPastOrInvalid(form.appointmentDate, slot);
                                const disabled = isBooked || isPast;
                                const selected = form.appointmentTime === slot;

                                return (
                                  <button
                                    key={slot}
                                    type="button"
                                    disabled={disabled}
                                    onClick={() => {
                                      setForm((current) => ({
                                        ...current,
                                        appointmentTime: slot,
                                      }));
                                      setError("");
                                      setMessage("");
                                    }}
                                    className={`slot-button ${selected ? "slot-selected" : ""} ${isBooked ? "slot-booked" : ""}`}
                                    title={
                                      isBooked
                                        ? "Already booked"
                                        : isPast
                                          ? "Time has passed"
                                          : `Select ${formatTimeLabel(slot)}`
                                    }
                                  >
                                    {formatTimeLabel(slot)}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}

                      <div className="slot-legend">
                        <span><i className="slot-dot" /> Open</span>
                        <span><i className="slot-dot selected" /> Selected</span>
                        <span><i className="slot-dot booked" /> Unavailable</span>
                      </div>
                    </>
                  ) : null}
                </div>
              )}

              <label className="form-label">
                <Clock size={16} />
                Selected time (HH:mm)

                <input
                  type="time"
                  name="appointmentTime"
                  value={form.appointmentTime}
                  onChange={handleChange}
                  required
                />
              </label>

              <label className="form-label">
                Reason for visit

                <textarea
                  name="reason"
                  value={form.reason}
                  onChange={handleChange}
                  placeholder="Describe your concern (optional)"
                  maxLength={500}
                  rows={3}
                />
              </label>

              {form.appointmentDate && form.appointmentTime && (
                <div className="booking-summary-box">
                  <strong>Selected Appointment</strong>
                  <span className="muted">
                    {formatAppointmentDate(`${form.appointmentDate}T00:00:00.000Z`, {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}{" "}
                    at {formatTimeLabel(form.appointmentTime)}
                  </span>
                </div>
              )}

              {error && (
                <p className="error-message" role="alert">
                  {error}
                </p>
              )}

              {message && (
                <div className="info-message" role="status">
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 700, marginBottom: 4 }}>
                    <CheckCircle2 size={16} /> Booking Confirmed
                  </div>
                  <div>{message}</div>
                  <Link
                    to="/dashboard"
                    className="text-link"
                    style={{ marginTop: 8, fontSize: "0.82rem" }}
                  >
                    Manage in My Appointments →
                  </Link>
                </div>
              )}

              <div className="booking-total">
                <span>Consultation fee</span>
                <strong>₹{doctor.fee ?? 0}</strong>
              </div>

              <button
                type="submit"
                className="button button-primary button-full"
                disabled={booking}
              >
                {booking ? "Booking..." : "Book appointment"}
              </button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
};

export default DoctorDetails;
