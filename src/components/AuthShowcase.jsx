import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarCheck,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";

const AuthShowcase = ({ accountType, mode = "login" }) => {
  const isDoctor = accountType === "doctor";

  return (
    <aside className="auth-showcase">
      <div>
        <Link to="/home" className="auth-showcase-brand">
          <HeartPulse size={26} />
          MediBook
        </Link>

        <div className="auth-showcase-pill">
          <ShieldCheck size={14} />
          {isDoctor ? "Doctor Practice Portal" : "Patient Care Portal"}
        </div>

        <h2>
          {isDoctor
            ? "Manage your clinic schedule in one place."
            : "Healthcare appointments, simplified."}
        </h2>

        <p className="auth-showcase-sub">
          {mode === "register"
            ? isDoctor
              ? "Create your specialist profile, set your clinic hours, and start accepting patient bookings right away."
              : "Create your account to browse specialists, check real-time slots, and manage your visits."
            : isDoctor
              ? "Review upcoming consultations, confirm bookings, and keep your clinic availability up to date."
              : "Book trusted specialists, reschedule visits effortlessly, and track your medical consultations."}
        </p>
      </div>

      <div className="auth-feature-list">
        <div className="auth-feature-item">
          <span className="auth-feature-icon">
            <CalendarCheck size={19} />
          </span>
          <div>
            <strong>Real-Time Slot Availability</strong>
            <p>See open clinic times instantly with automatic double-booking prevention.</p>
          </div>
        </div>

        <div className="auth-feature-item">
          <span className="auth-feature-icon">
            <Stethoscope size={19} />
          </span>
          <div>
            <strong>Dedicated Patient &amp; Doctor Portals</strong>
            <p>Tailored dashboards for booking visits, confirming slots, and sharing reviews.</p>
          </div>
        </div>

        <div className="auth-feature-item">
          <span className="auth-feature-icon">
            <ShieldCheck size={19} />
          </span>
          <div>
            <strong>Secure Role-Based Access</strong>
            <p>Protected accounts and private appointment records across every visit.</p>
          </div>
        </div>
      </div>

      <div className="auth-showcase-footer">
        <span style={{ fontSize: "0.82rem", color: "rgba(235, 248, 250, 0.8)" }}>
          Want to see specialists first?
        </span>
        <Link to="/doctors" className="auth-showcase-link">
          Browse Doctors <ArrowRight size={15} />
        </Link>
      </div>
    </aside>
  );
};

export default AuthShowcase;
