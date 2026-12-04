const FAVORITES_KEY = "medibook_favorite_doctors";
const FAVORITES_EVENT = "medibook-favorites-changed";

export const getFavoriteDoctorIds = () => {
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};

export const toggleFavoriteDoctorId = (doctorId) => {
  const id = String(doctorId || "");
  if (!id) return getFavoriteDoctorIds();

  const current = getFavoriteDoctorIds();
  const next = current.includes(id)
    ? current.filter((item) => item !== id)
    : [...current, id];

  try {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }

  window.dispatchEvent(new CustomEvent(FAVORITES_EVENT, { detail: next }));
  return next;
};

export const subscribeFavoritesChange = (listener) => {
  const handleCustom = () => listener(getFavoriteDoctorIds());
  const handleStorage = (event) => {
    if (event.key === FAVORITES_KEY) {
      listener(getFavoriteDoctorIds());
    }
  };

  window.addEventListener(FAVORITES_EVENT, handleCustom);
  window.addEventListener("storage", handleStorage);

  return () => {
    window.removeEventListener(FAVORITES_EVENT, handleCustom);
    window.removeEventListener("storage", handleStorage);
  };
};
