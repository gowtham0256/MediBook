export const AUTH_CHANGE_EVENT = "medibook-auth-change";

const ROLE_DESTINATIONS = {
  patient: "/dashboard",
  doctor: "/doctor-dashboard",
  admin: "/admin-dashboard",
};

/**
 * Return the default dashboard path for a user role, or null if unsupported.
 */
export const getDashboardPath = (role) => ROLE_DESTINATIONS[role] || null;

/**
 * Read the stored auth token safely.
 */
export const getToken = () => localStorage.getItem("token");

/**
 * Safely parse the stored user object from localStorage.
 */
export const getStoredUser = () => {
  try {
    const raw = localStorage.getItem("user");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
};

/**
 * Persist token and user in localStorage and notify listeners.
 */
export const setAuthSession = (token, user) => {
  if (token) {
    localStorage.setItem("token", token);
  }
  if (user) {
    localStorage.setItem("user", JSON.stringify(user));
  }
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
};

/**
 * Clear stored session credentials and notify listeners.
 */
export const clearAuthSession = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
};

/**
 * Subscribe to auth session changes across components and browser tabs.
 */
export const subscribeAuthChange = (listener) => {
  window.addEventListener(AUTH_CHANGE_EVENT, listener);
  window.addEventListener("storage", listener);

  return () => {
    window.removeEventListener(AUTH_CHANGE_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
};
