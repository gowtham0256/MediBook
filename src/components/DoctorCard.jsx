import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Star, BriefcaseMedical, Heart, Eye } from "lucide-react";
import { getAvatarPalette, getInitials } from "../utils/avatar";
import {
  getFavoriteDoctorIds,
  subscribeFavoritesChange,
  toggleFavoriteDoctorId,
} from "../utils/favorites";

const DoctorCard = ({ doctor, onQuickView }) => {
  const [imageError, setImageError] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState(() => getFavoriteDoctorIds());

  useEffect(() => {
    return subscribeFavoritesChange(setFavoriteIds);
  }, []);

  const doctorId = doctor._id || doctor.id;
  const isFavorite = Boolean(doctorId && favoriteIds.includes(String(doctorId)));
  const initials = doctor.initials || getInitials(doctor.name, "DR");
  const palette = getAvatarPalette(doctor.name);
  const avatarBg = doctor.color || palette.bg;
  const avatarText = doctor.color ? "#132a3e" : palette.text;
  const isUnavailable = doctor.isActive === false;
  const availability =
    doctor.available || (isUnavailable ? "Unavailable" : "Available");
  const hasReviews = Number(doctor.reviews) > 0;

  return (
    <article className="doctor-card">
      <div className="doctor-card-top">
        {doctor.profileImage && !imageError ? (
          <img
            src={doctor.profileImage}
            alt={doctor.name || "Doctor"}
            className="doctor-avatar"
            style={{ objectFit: "cover" }}
            onError={() => setImageError(true)}
          />
        ) : (
          <div
            className="doctor-avatar"
            style={{ backgroundColor: avatarBg, color: avatarText }}
          >
            {initials}
          </div>
        )}

        <div className="doctor-card-badges">
          {availability && (
            <span
              className={`availability-badge ${isUnavailable ? "unavailable" : ""}`}
            >
              {availability}
            </span>
          )}
          {doctorId && (
            <button
              type="button"
              className={`fav-btn ${isFavorite ? "is-fav" : ""}`}
              onClick={() => toggleFavoriteDoctorId(doctorId)}
              aria-label={isFavorite ? "Remove from saved doctors" : "Save doctor"}
              aria-pressed={isFavorite}
              title={isFavorite ? "Saved" : "Save doctor"}
            >
              <Heart size={15} fill={isFavorite ? "currentColor" : "none"} />
            </button>
          )}
        </div>
      </div>

      <h3>{doctor.name || "Doctor"}</h3>
      <p className="doctor-specialty">
        {doctor.specialty || "General Practice"}
      </p>
      <p className="muted">
        {doctor.qualification || "Qualified medical professional"}
      </p>

      <div className="doctor-meta">
        <span>
          <BriefcaseMedical size={14} />
          {doctor.experience ?? 0} yrs exp
        </span>

        <span>
          <Star size={14} fill="currentColor" />
          {hasReviews ? `${doctor.rating} (${doctor.reviews})` : "New"}
        </span>
      </div>

      <p className="doctor-location">
        <MapPin size={15} />
        {doctor.location || "Location not provided"}
      </p>

      <div className="doctor-card-bottom">
        <div>
          <span className="muted small">Consultation fee</span>
          <strong>₹{doctor.fee ?? 0}</strong>
        </div>

        {doctorId ? (
          <div className="doctor-card-actions">
            {onQuickView && (
              <button
                type="button"
                className="button button-secondary"
                onClick={() => onQuickView(doctor)}
                title="Quick preview"
                aria-label={`Quick view ${doctor.name || "doctor"}`}
              >
                <Eye size={15} />
              </button>
            )}
            <Link
              to={`/doctors/${doctorId}`}
              className="button button-primary"
            >
              View Profile
            </Link>
          </div>
        ) : (
          <span className="muted small">Profile unavailable</span>
        )}
      </div>
    </article>
  );
};

export default DoctorCard;
