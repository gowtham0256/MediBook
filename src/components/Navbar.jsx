import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { HeartPulse, Menu, LogOut, X } from "lucide-react";
import {
  clearAuthSession,
  getDashboardPath,
  getStoredUser,
  getToken,
  subscribeAuthChange,
} from "../utils/auth";
import { getInitials } from "../utils/avatar";

const ROLE_LABELS = {
  patient: "My Appointments",
  doctor: "Doctor Dashboard",
  admin: "Admin Dashboard",
};

const Navbar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [auth, setAuth] = useState(() => ({
    token: getToken(),
    user: getStoredUser(),
  }));
  const headerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const syncAuth = () => {
      setAuth({
        token: getToken(),
        user: getStoredUser(),
      });
    };

    return subscribeAuthChange(syncAuth);
  }, []);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    const handlePointerDown = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [menuOpen]);

  const isLoggedIn = Boolean(auth.token && auth.user);
  const dashboardPath = getDashboardPath(auth.user?.role) || "/dashboard";
  const dashboardLabel = ROLE_LABELS[auth.user?.role] || "My Appointments";
  const userInitials = getInitials(auth.user?.name, "MB");

  const closeMenu = () => {
    setMenuOpen(false);
  };

  const handleLogout = () => {
    clearAuthSession();
    closeMenu();
    navigate("/", { replace: true });
  };

  const navLinkClass = ({ isActive }) => (isActive ? "active" : "");

  return (
    <header className="navbar" ref={headerRef}>
      <div className="container nav-content">
        <Link to="/home" className="brand" onClick={closeMenu}>
          <span className="brand-icon">
            <HeartPulse size={21} />
          </span>
          MediBook
        </Link>

        <nav className={`nav-links ${menuOpen ? "nav-open" : ""}`}>
          {isLoggedIn && (
            <div className="nav-mobile-user">
              <span>{auth.user?.name || "Account"}</span>
              <span className="nav-user-role">{auth.user?.role}</span>
            </div>
          )}

          <NavLink
            to="/home"
            className={navLinkClass}
            onClick={closeMenu}
          >
            Home
          </NavLink>

          <NavLink
            to="/doctors"
            className={navLinkClass}
            onClick={closeMenu}
          >
            Find Doctors
          </NavLink>

          <NavLink
            to={isLoggedIn ? dashboardPath : "/login"}
            className={navLinkClass}
            onClick={closeMenu}
          >
            {dashboardLabel}
          </NavLink>
        </nav>

        <div className="nav-actions">
          {isLoggedIn ? (
            <>
              <span className="nav-user-pill" title={auth.user?.email || ""}>
                <span className="nav-user-avatar" aria-hidden="true">
                  {userInitials}
                </span>
                <span>{auth.user?.name || "Account"}</span>
                <span className="nav-user-role">{auth.user?.role}</span>
              </span>
              <button
                type="button"
                className="button button-primary button-sm"
                onClick={handleLogout}
              >
                <LogOut size={15} />
                Logout
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="login-link" onClick={closeMenu}>
                Log in
              </Link>

              <Link
                to="/register"
                className="button button-primary button-sm"
                onClick={closeMenu}
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="mobile-menu"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((previous) => !previous)}
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
    </header>
  );
};

export default Navbar;
