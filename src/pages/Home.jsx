import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  ShieldCheck,
  CalendarCheck,
  Clock,
  ArrowRight,
  Heart,
  Stethoscope,
  HeartPulse,
  Sparkles,
  Baby,
  Bone,
  Brain,
  CheckCircle2,
  MapPin,
  Star,
} from "lucide-react";
import DoctorCard from "../components/DoctorCard";
import { specialties } from "../data/doctors";
import { getDoctors } from "../services/api";

const SPECIALTY_ICONS = {
  Cardiologist: HeartPulse,
  Dermatologist: Sparkles,
  Pediatrician: Baby,
  Orthopedic: Bone,
  "General Physician": Stethoscope,
  Neurologist: Brain,
};

const QUICK_CONCERNS = [
  { label: "Heart & BP", specialty: "Cardiologist" },
  { label: "Skin & Hair", specialty: "Dermatologist" },
  { label: "Child Care", specialty: "Pediatrician" },
  { label: "Joint & Bone", specialty: "Orthopedic" },
  { label: "Fever & Checkup", specialty: "General Physician" },
  { label: "Headache & Nerve", specialty: "Neurologist" },
];

const WORKFLOW_STEPS = [
  {
    id: "search",
    title: "1. Find your specialist",
    description: "Filter by name, location, fee range, or medical specialty.",
    icon: Search,
  },
  {
    id: "slot",
    title: "2. Pick a live time slot",
    description: "Choose a convenient date and tap an open clinic slot.",
    icon: CalendarCheck,
  },
  {
    id: "manage",
    title: "3. Manage your visits",
    description: "Reschedule, track status, or leave a review in your dashboard.",
    icon: ShieldCheck,
  },
];

const DEMO_SLOTS = ["09:30 AM", "10:30 AM", "02:00 PM", "04:30 PM"];
const HERO_PREVIEW_SLOTS = ["09:30 AM", "11:00 AM", "04:00 PM"];

const Home = () => {
  const [search, setSearch] = useState("");
  const [specialty, setSpecialty] = useState("All Specialties");
  const [selectedConcern, setSelectedConcern] = useState("");
  const [heroSlot, setHeroSlot] = useState("11:00 AM");
  const [activeStep, setActiveStep] = useState("search");
  const [demoSlot, setDemoSlot] = useState("10:30 AM");
  const [featuredDoctors, setFeaturedDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorsError, setDoctorsError] = useState("");
  const searchInputRef = useRef(null);
  const workflowRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();

    const loadFeaturedDoctors = async () => {
      try {
        setLoadingDoctors(true);
        setDoctorsError("");

        const response = await getDoctors({ signal: controller.signal });
        const list = Array.isArray(response)
          ? response
          : response.data ?? response.doctors ?? [];

        setFeaturedDoctors(Array.isArray(list) ? list.slice(0, 3) : []);
      } catch (err) {
        if (err.name !== "AbortError") {
          setDoctorsError(err.message || "Unable to load featured doctors.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingDoctors(false);
        }
      }
    };

    loadFeaturedDoctors();

    return () => {
      controller.abort();
    };
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();

    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (specialty !== "All Specialties") {
      params.set("specialty", specialty);
    }

    const queryString = params.toString();
    navigate(queryString ? `/doctors?${queryString}` : "/doctors");
  };

  const handleConcernClick = (concern) => {
    if (selectedConcern === concern.label) {
      setSelectedConcern("");
      setSpecialty("All Specialties");
      return;
    }
    setSelectedConcern(concern.label);
    setSpecialty(concern.specialty);
  };

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">
              <Heart size={14} /> Healthcare made simpler
            </span>

            <h1>
              Your health deserves
              <span> the right doctor.</span>
            </h1>

            <p>
              Find trusted specialists, explore verified clinic profiles,
              and book your next appointment in just a few clicks.
            </p>

            <form className="search-box" onSubmit={handleSearch}>
              <label className="search-field">
                <Search size={19} />
                <input
                  ref={searchInputRef}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Doctor name, specialty, or city"
                  aria-label="Search doctors"
                />
              </label>

              <select
                value={specialty}
                onChange={(e) => {
                  setSpecialty(e.target.value);
                  setSelectedConcern("");
                }}
                aria-label="Choose specialty"
              >
                {specialties.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <button className="button button-primary" type="submit">
                Search
              </button>
            </form>

            <div className="quick-care-row" aria-label="Quick symptom finder">
              <span className="quick-care-label">Quick match:</span>
              {QUICK_CONCERNS.map((concern) => (
                <button
                  key={concern.label}
                  type="button"
                  className={`chip-btn ${selectedConcern === concern.label ? "active" : ""}`}
                  onClick={() => handleConcernClick(concern)}
                >
                  {concern.label}
                </button>
              ))}
            </div>

            {selectedConcern && (
              <div className="booking-summary-box" style={{ marginTop: 14, maxWidth: 540 }}>
                <strong>Recommended: {specialty}</strong>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <span className="muted">
                    Ready to browse {specialty} specialists for {selectedConcern.toLowerCase()}.
                  </span>
                  <Link
                    to={`/doctors?specialty=${encodeURIComponent(specialty)}`}
                    className="text-link"
                  >
                    View {specialty}s <ArrowRight size={15} />
                  </Link>
                </div>
              </div>
            )}

            <div className="hero-trust">
              <span><ShieldCheck size={16} /> Verified profiles</span>
              <span><CalendarCheck size={16} /> Live slot booking</span>
              <span><Clock size={16} /> Zero waiting room hassle</span>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-showcase-card">
              <button
                type="button"
                className="floating-card floating-card-one"
                onClick={() => {
                  setActiveStep("slot");
                  workflowRef.current?.scrollIntoView({ behavior: "smooth" });
                }}
                style={{ textAlign: "left" }}
              >
                <span className="floating-icon"><CalendarCheck size={19} /></span>
                <div>
                  <strong>Easy appointments</strong>
                  <p>Preview booking steps</p>
                </div>
              </button>

              <div className="hero-showcase-top">
                <div className="hero-showcase-doc">
                  <div className="hero-showcase-avatar">
                    <Stethoscope size={24} />
                  </div>
                  <div>
                    <strong>Instant Clinic Booking</strong>
                    <span>Real-time open schedule</span>
                  </div>
                </div>
                <span className="availability-badge">Open Today</span>
              </div>

              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "0.8rem", color: "#556b7f" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <Clock size={14} /> Select a convenient slot
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "#9a630c", fontWeight: 700 }}>
                  <Star size={14} fill="currentColor" /> Top Rated
                </span>
              </div>

              <div className="hero-showcase-slots">
                {HERO_PREVIEW_SLOTS.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    className={`hero-showcase-slot ${heroSlot === slot ? "active" : ""}`}
                    onClick={() => setHeroSlot(slot)}
                  >
                    {slot}
                  </button>
                ))}
              </div>

              <div className="hero-showcase-footer">
                <span className="muted">
                  Selected: <strong style={{ color: "#132a3e" }}>{heroSlot}</strong>
                </span>
                <Link to="/doctors" className="button button-primary button-sm">
                  Book Now <ArrowRight size={14} />
                </Link>
              </div>

              <button
                type="button"
                className="floating-card floating-card-two"
                onClick={() => searchInputRef.current?.focus()}
                style={{ textAlign: "left" }}
              >
                <span className="online-dot" />
                <div>
                  <strong>Find your specialist</strong>
                  <p>Start searching now</p>
                </div>
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Browse by category</span>
              <h2>Find the right specialist</h2>
              <p>Start with the type of care you need.</p>
            </div>
            <Link to="/doctors" className="text-link">
              All doctors <ArrowRight size={17} />
            </Link>
          </div>

          <div className="specialty-grid">
            {specialties.slice(1).map((item, index) => {
              const IconComponent = SPECIALTY_ICONS[item] || Stethoscope;
              return (
                <Link
                  key={item}
                  to={`/doctors?specialty=${encodeURIComponent(item)}`}
                  className={`specialty-card specialty-${index % 6}`}
                >
                  <span className="specialty-icon">
                    <IconComponent size={24} />
                  </span>
                  <strong>{item}</strong>
                  <span className="specialty-caption">
                    Explore specialists <ArrowRight size={14} />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section section-tinted">
        <div className="container">
          <div className="section-heading">
            <div>
              <span className="eyebrow">Meet our specialists</span>
              <h2>Doctors patients love</h2>
              <p>Explore verified doctor profiles and availability.</p>
            </div>
            <Link to="/doctors" className="text-link">
              View all <ArrowRight size={17} />
            </Link>
          </div>

          {loadingDoctors ? (
            <div className="doctor-grid" aria-label="Loading featured doctors">
              {[0, 1, 2].map((item) => (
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
          ) : doctorsError ? (
            <div className="empty-state">
              <p>{doctorsError}</p>
              <Link to="/doctors" className="button button-primary">
                Browse doctors
              </Link>
            </div>
          ) : featuredDoctors.length > 0 ? (
            <div className="doctor-grid">
              {featuredDoctors.map((doctor) => (
                <DoctorCard key={doctor._id || doctor.id} doctor={doctor} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <p>No doctors have been added yet.</p>
              <Link to="/doctors" className="button button-primary">
                Browse doctors
              </Link>
            </div>
          )}
        </div>
      </section>

      <section className="section" ref={workflowRef}>
        <div className="container benefits-grid">
          <div>
            <span className="eyebrow">Interactive walkthrough</span>
            <h2>Healthcare booking without the hassle.</h2>
            <p className="muted">
              Click each step below to preview how MediBook takes you from search to confirmed visit.
            </p>

            <div className="workflow-switcher" role="tablist" aria-label="Booking workflow steps">
              {WORKFLOW_STEPS.map((step) => {
                const StepIcon = step.icon;
                const isActive = activeStep === step.id;
                return (
                  <button
                    key={step.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`workflow-step-btn ${isActive ? "active" : ""}`}
                    onClick={() => setActiveStep(step.id)}
                  >
                    <span className="workflow-step-icon">
                      <StepIcon size={21} />
                    </span>
                    <div>
                      <h3>{step.title}</h3>
                      <p>{step.description}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="workflow-preview-card" key={activeStep}>
            <div className="workflow-preview-header">
              <div className="workflow-preview-dots">
                <span />
                <span />
                <span />
              </div>
              <span className="small muted" style={{ fontWeight: 700 }}>
                {activeStep === "search"
                  ? "Doctor Directory Preview"
                  : activeStep === "slot"
                    ? "Live Slot Picker Preview"
                    : "Patient Workspace Preview"}
              </span>
            </div>

            {activeStep === "search" && (
              <div className="workflow-preview-body">
                <div className="workflow-mock-row">
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 8, color: "#4f6478", fontSize: "0.88rem" }}>
                    <Search size={16} /> Cardiologist · Max ₹900
                  </span>
                  <span className="availability-badge">Instant match</span>
                </div>
                <div className="workflow-mock-row">
                  <div>
                    <strong style={{ display: "block", fontSize: "0.95rem" }}>Cardiology &amp; Heart Care</strong>
                    <span className="small muted" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                      <MapPin size={13} /> Verified clinics near you
                    </span>
                  </div>
                  <Link to="/doctors?specialty=Cardiologist" className="button button-primary button-sm">
                    Explore
                  </Link>
                </div>
              </div>
            )}

            {activeStep === "slot" && (
              <div className="workflow-preview-body">
                <p className="small muted" style={{ margin: 0 }}>
                  Try selecting a sample clinic slot:
                </p>
                <div className="workflow-mock-slots">
                  {DEMO_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      className={`workflow-mock-slot ${demoSlot === slot ? "selected" : ""}`}
                      onClick={() => setDemoSlot(slot)}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
                <div className="workflow-mock-row">
                  <span className="small">
                    Selected: <strong>{demoSlot}</strong>
                  </span>
                  <Link to="/doctors" className="text-link" style={{ fontSize: "0.82rem" }}>
                    Book for real <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            )}

            {activeStep === "manage" && (
              <div className="workflow-preview-body">
                <div className="workflow-mock-row">
                  <div>
                    <strong style={{ display: "block", fontSize: "0.92rem" }}>Upcoming Consultation</strong>
                    <span className="small muted">Confirmed · Reschedule anytime</span>
                  </div>
                  <span className="availability-badge">
                    <CheckCircle2 size={13} /> Confirmed
                  </span>
                </div>
                <div className="workflow-mock-row">
                  <span className="small muted">Rate your doctor after completed visits</span>
                  <Link to="/doctors" className="button button-secondary button-sm">
                    Find a Doctor
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
};

export default Home;
