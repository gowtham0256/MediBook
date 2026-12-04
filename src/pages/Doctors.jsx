import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowUpDown,
  BriefcaseMedical,
  Clock,
  Heart,
  MapPin,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import DoctorCard from "../components/DoctorCard";
import { specialties } from "../data/doctors";
import { getDoctors } from "../services/api";
import { getAvatarPalette, getInitials } from "../utils/avatar";
import { formatTimeLabel } from "../utils/date";
import {
  getFavoriteDoctorIds,
  subscribeFavoritesChange,
} from "../utils/favorites";

const SORT_OPTIONS = [
  { value: "recommended", label: "Recommended" },
  { value: "rating", label: "Highest Rated" },
  { value: "fee-asc", label: "Fee: Low to High" },
  { value: "fee-desc", label: "Fee: High to Low" },
  { value: "experience", label: "Most Experienced" },
];

const Doctors = () => {
  const [params, setParams] = useSearchParams();

  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [maxFee, setMaxFee] = useState(null);
  const [sortBy, setSortBy] = useState("recommended");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState(() => getFavoriteDoctorIds());
  const [quickViewDoctor, setQuickViewDoctor] = useState(null);
  const abortControllerRef = useRef(null);

  const search = params.get("search") || "";
  const specialty = params.get("specialty") || "All Specialties";

  useEffect(() => {
    return subscribeFavoritesChange(setFavoriteIds);
  }, []);

  useEffect(() => {
    if (!quickViewDoctor) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setQuickViewDoctor(null);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [quickViewDoctor]);

  const updateFilterParam = (key, value, defaultValue = "") => {
    const next = new URLSearchParams(params);
    if (!value || value === defaultValue) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setParams(next, { replace: true });
  };

  const loadDoctors = useCallback(async (signal) => {
    const response = await getDoctors({ signal });

    const doctorList = Array.isArray(response)
      ? response
      : response.data ?? response.doctors ?? [];

    if (!Array.isArray(doctorList)) {
      throw new Error("Invalid doctors response from server");
    }

    return doctorList.map((doctor) => ({
      ...doctor,
      id: doctor._id || doctor.id,
    }));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    abortControllerRef.current = controller;

    loadDoctors(controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) {
          setDoctors(list);
          setError("");
        }
      })
      .catch((err) => {
        if (err.name !== "AbortError" && !controller.signal.aborted) {
          setError(err.message || "Unable to load doctors");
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
  }, [loadDoctors]);

  const handleRetry = async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setError("");

    try {
      const list = await loadDoctors(controller.signal);
      if (!controller.signal.aborted) {
        setDoctors(list);
      }
    } catch (err) {
      if (err.name !== "AbortError" && !controller.signal.aborted) {
        setError(err.message || "Unable to load doctors");
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

  const feeBounds = useMemo(() => {
    const fees = doctors
      .map((doctor) => Number(doctor.fee))
      .filter((fee) => Number.isFinite(fee) && fee >= 0);

    const highest = fees.length ? Math.max(...fees) : 1500;
    const max = Math.max(1500, Math.ceil(highest / 100) * 100);
    return { min: 0, max };
  }, [doctors]);

  const selectedMaxFee =
    maxFee === null ? feeBounds.max : Math.min(maxFee, feeBounds.max);

  const allSpecialtyOptions = useMemo(() => {
    return [
      ...new Set([
        ...specialties.filter((item) => item !== "All Specialties"),
        ...doctors.map((doctor) => doctor.specialty),
      ]),
    ].filter(Boolean);
  }, [doctors]);

  const specialtyCounts = useMemo(() => {
    const counts = {};
    doctors.forEach((doc) => {
      if (doc.specialty) {
        counts[doc.specialty] = (counts[doc.specialty] || 0) + 1;
      }
    });
    return counts;
  }, [doctors]);

  const savedCount = useMemo(() => {
    return doctors.filter((doc) =>
      favoriteIds.includes(String(doc._id || doc.id))
    ).length;
  }, [doctors, favoriteIds]);

  const filteredDoctors = useMemo(() => {
    const filtered = doctors.filter((doctor) => {
      const query = search.trim().toLowerCase();

      const matchesSearch =
        (doctor.name || "").toLowerCase().includes(query) ||
        (doctor.specialty || "").toLowerCase().includes(query) ||
        (doctor.location || "").toLowerCase().includes(query);

      const matchesSpecialty =
        specialty === "All Specialties" ||
        doctor.specialty === specialty;

      const feeValue = Number(doctor.fee ?? 0);
      const matchesFee =
        !Number.isFinite(feeValue) || feeValue <= selectedMaxFee;

      const matchesFavorite =
        !favoritesOnly ||
        favoriteIds.includes(String(doctor._id || doctor.id));

      return matchesSearch && matchesSpecialty && matchesFee && matchesFavorite;
    });

    const sorted = [...filtered];
    if (sortBy === "rating") {
      sorted.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    } else if (sortBy === "fee-asc") {
      sorted.sort((a, b) => Number(a.fee || 0) - Number(b.fee || 0));
    } else if (sortBy === "fee-desc") {
      sorted.sort((a, b) => Number(b.fee || 0) - Number(a.fee || 0));
    } else if (sortBy === "experience") {
      sorted.sort(
        (a, b) => Number(b.experience || 0) - Number(a.experience || 0)
      );
    }

    return sorted;
  }, [
    doctors,
    search,
    specialty,
    selectedMaxFee,
    favoritesOnly,
    favoriteIds,
    sortBy,
  ]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    specialty !== "All Specialties" ||
    maxFee !== null ||
    favoritesOnly ||
    sortBy !== "recommended";

  const clearAllFilters = () => {
    setParams({}, { replace: true });
    setMaxFee(null);
    setFavoritesOnly(false);
    setSortBy("recommended");
  };

  return (
    <main className="section">
      <div className="container">
        <div className="page-heading">
          <span className="eyebrow">Find healthcare professionals</span>
          <h1>Find your doctor</h1>
          <p>Explore doctor profiles, compare fees, and preview clinic availability.</p>
        </div>

        <div className="doctor-filters doctor-filters-extended">
          <label className="filter-search">
            <Search size={19} />
            <input
              value={search}
              onChange={(e) => updateFilterParam("search", e.target.value)}
              placeholder="Search by doctor, specialty, or location"
              aria-label="Search doctors"
            />
            {search && (
              <button
                type="button"
                onClick={() => updateFilterParam("search", "")}
                aria-label="Clear search"
                style={{
                  border: 0,
                  background: "transparent",
                  color: "#6b7f91",
                  padding: 2,
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <X size={15} />
              </button>
            )}
          </label>

          <label className="filter-select">
            <SlidersHorizontal size={18} />
            <select
              value={specialty}
              onChange={(e) =>
                updateFilterParam("specialty", e.target.value, "All Specialties")
              }
              aria-label="Filter by specialty"
            >
              <option value="All Specialties">All Specialties</option>
              {allSpecialtyOptions.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>

          <label className="filter-select fee-filter">
            <span>Max fee: ₹{selectedMaxFee}</span>
            <input
              type="range"
              min={feeBounds.min}
              max={feeBounds.max}
              step="100"
              value={selectedMaxFee}
              onChange={(e) => setMaxFee(Number(e.target.value))}
              aria-label="Maximum consultation fee"
            />
          </label>

          <label className="filter-select">
            <ArrowUpDown size={17} />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              aria-label="Sort doctors"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {!loading && !error && doctors.length > 0 && (
          <div className="specialty-pill-bar" role="group" aria-label="Quick specialty filter">
            <button
              type="button"
              className={`chip-btn ${specialty === "All Specialties" && !favoritesOnly ? "active" : ""}`}
              onClick={() => {
                updateFilterParam("specialty", "All Specialties", "All Specialties");
                setFavoritesOnly(false);
              }}
            >
              All ({doctors.length})
            </button>

            <button
              type="button"
              className={`chip-btn ${favoritesOnly ? "active" : ""}`}
              onClick={() => setFavoritesOnly((prev) => !prev)}
            >
              <Heart size={13} fill={favoritesOnly ? "currentColor" : "none"} />
              Saved ({savedCount})
            </button>

            {allSpecialtyOptions.map((item) => {
              const count = specialtyCounts[item] || 0;
              if (count === 0) return null;
              return (
                <button
                  key={item}
                  type="button"
                  className={`chip-btn ${specialty === item ? "active" : ""}`}
                  onClick={() =>
                    updateFilterParam(
                      "specialty",
                      specialty === item ? "All Specialties" : item,
                      "All Specialties"
                    )
                  }
                >
                  {item} ({count})
                </button>
              );
            })}
          </div>
        )}

        {hasActiveFilters && (
          <div className="active-filters-bar">
            {search.trim() && (
              <button
                type="button"
                className="active-filter-chip"
                onClick={() => updateFilterParam("search", "")}
              >
                Search: "{search.trim()}" <X size={13} />
              </button>
            )}
            {specialty !== "All Specialties" && (
              <button
                type="button"
                className="active-filter-chip"
                onClick={() =>
                  updateFilterParam("specialty", "All Specialties", "All Specialties")
                }
              >
                {specialty} <X size={13} />
              </button>
            )}
            {maxFee !== null && (
              <button
                type="button"
                className="active-filter-chip"
                onClick={() => setMaxFee(null)}
              >
                Max fee: ₹{selectedMaxFee} <X size={13} />
              </button>
            )}
            {favoritesOnly && (
              <button
                type="button"
                className="active-filter-chip"
                onClick={() => setFavoritesOnly(false)}
              >
                Saved only <X size={13} />
              </button>
            )}
            <button
              type="button"
              className="text-link"
              style={{ border: 0, background: "transparent", fontSize: "0.8rem" }}
              onClick={clearAllFilters}
            >
              Clear all
            </button>
          </div>
        )}

        {loading ? (
          <div className="doctor-grid" aria-label="Loading doctors">
            {[0, 1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="skeleton-card">
                <div className="doctor-card-top">
                  <div className="skeleton-circle" />
                  <div className="skeleton-line" style={{ width: 72, height: 24 }} />
                </div>
                <div className="skeleton-line" style={{ width: "68%", height: 18, marginBottom: 10 }} />
                <div className="skeleton-line" style={{ width: "45%", marginBottom: 18 }} />
                <div className="skeleton-line" style={{ width: "90%", marginBottom: 22 }} />
                <div className="skeleton-line" style={{ width: "100%", height: 38 }} />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="empty-state">
            <h2>Unable to load doctors</h2>
            <p>{error}</p>
            <button
              type="button"
              className="button button-primary"
              onClick={handleRetry}
            >
              Try again
            </button>
          </div>
        ) : (
          <>
            <div className="results-heading">
              <strong>
                {filteredDoctors.length} doctor{filteredDoctors.length === 1 ? "" : "s"} found
              </strong>
              <span className="muted">Click the eye icon for a quick preview</span>
            </div>

            {filteredDoctors.length > 0 ? (
              <div className="doctor-grid">
                {filteredDoctors.map((doctor) => (
                  <DoctorCard
                    key={doctor.id}
                    doctor={doctor}
                    onQuickView={setQuickViewDoctor}
                  />
                ))}
              </div>
            ) : (
              <div className="empty-state">
                <Search size={32} />
                <h2>No doctors found</h2>
                <p>
                  {doctors.length === 0
                    ? "No doctors have been added to the database yet."
                    : favoritesOnly && savedCount === 0
                      ? "You haven't saved any doctors yet. Click the heart icon on any card to save one."
                      : "Try another name, specialty, or consultation fee."}
                </p>
                {doctors.length > 0 && (
                  <button
                    type="button"
                    className="button button-primary"
                    onClick={clearAllFilters}
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {quickViewDoctor && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-view-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setQuickViewDoctor(null);
            }
          }}
        >
          <div className="modal-panel">
            <div className="modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
                <div
                  className="doctor-avatar"
                  style={{
                    width: 60,
                    height: 60,
                    fontSize: "1.1rem",
                    backgroundColor:
                      quickViewDoctor.color ||
                      getAvatarPalette(quickViewDoctor.name).bg,
                    color: quickViewDoctor.color
                      ? "#132a3e"
                      : getAvatarPalette(quickViewDoctor.name).text,
                  }}
                >
                  {quickViewDoctor.initials ||
                    getInitials(quickViewDoctor.name, "DR")}
                </div>
                <div style={{ minWidth: 0 }}>
                  <span className="eyebrow" style={{ marginBottom: 6 }}>
                    {quickViewDoctor.specialty || "Specialist"}
                  </span>
                  <h2 id="quick-view-title" style={{ margin: "0 0 3px", fontSize: "1.35rem" }}>
                    {quickViewDoctor.name}
                  </h2>
                  <p className="muted small" style={{ margin: 0 }}>
                    {quickViewDoctor.qualification || "Qualified medical professional"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setQuickViewDoctor(null)}
                aria-label="Close quick view"
              >
                <X size={18} />
              </button>
            </div>

            <div className="doctor-meta" style={{ marginTop: 0 }}>
              <span>
                <BriefcaseMedical size={15} />
                {quickViewDoctor.experience ?? 0} years experience
              </span>
              <span>
                <Star size={15} fill="currentColor" />
                {Number(quickViewDoctor.reviews) > 0
                  ? `${quickViewDoctor.rating} (${quickViewDoctor.reviews} reviews)`
                  : "New specialist"}
              </span>
            </div>

            <p style={{ fontSize: "0.92rem", color: "#334c63", marginBottom: 16 }}>
              {quickViewDoctor.about || "Experienced specialist dedicated to personalized patient care and evidence-based consultations."}
            </p>

            <div className="detail-row">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <MapPin size={15} /> Clinic location
              </span>
              <strong>{quickViewDoctor.location || "Location not provided"}</strong>
            </div>

            <div className="detail-row">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Clock size={15} /> Clinic hours
              </span>
              <strong>
                {formatTimeLabel(quickViewDoctor.workingHours?.start || "09:00")} –{" "}
                {formatTimeLabel(quickViewDoctor.workingHours?.end || "17:00")}
              </strong>
            </div>

            <div className="detail-row" style={{ borderBottom: 0 }}>
              <span>Consultation fee</span>
              <strong>₹{quickViewDoctor.fee ?? 0}</strong>
            </div>

            <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
              <Link
                to={`/doctors/${quickViewDoctor._id || quickViewDoctor.id}`}
                className="button button-primary button-full"
              >
                Book Appointment
              </Link>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => setQuickViewDoctor(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

export default Doctors;
