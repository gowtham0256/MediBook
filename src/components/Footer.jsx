import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { HeartPulse } from "lucide-react";
import {
  getDashboardPath,
  getStoredUser,
  getToken,
  subscribeAuthChange,
} from "../utils/auth";

const Footer = () => {
  const [auth, setAuth] = useState(() => ({
    token: getToken(),
    user: getStoredUser(),
  }));

  useEffect(() => {
    const syncAuth = () => {
      setAuth({
        token: getToken(),
        user: getStoredUser(),
      });
    };

    return subscribeAuthChange(syncAuth);
  }, []);

  const isLoggedIn = Boolean(auth.token && auth.user);
  const dashboardPath = getDashboardPath(auth.user?.role);

  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <Link to="/home" className="brand footer-brand">
            <span className="brand-icon">
              <HeartPulse size={20} />
            </span>
            MediBook
          </Link>
          <p className="footer-desc">
            Making healthcare appointments simpler with live clinic availability,
            verified specialist profiles, and seamless visit management.
          </p>
        </div>

        <div className="footer-col">
          <h4>Explore</h4>
          <div className="footer-links">
            <Link to="/home">Home</Link>
            <Link to="/doctors">Find Doctors</Link>
            <Link to="/doctors?specialty=Cardiologist">Cardiology</Link>
            <Link to="/doctors?specialty=Dermatologist">Dermatology</Link>
          </div>
        </div>

        <div className="footer-col">
          <h4>Portals</h4>
          <div className="footer-links">
            {isLoggedIn && dashboardPath ? (
              <Link to={dashboardPath}>My Dashboard</Link>
            ) : (
              <>
                <Link to="/login">Patient &amp; Doctor Login</Link>
                <Link to="/register">Create Patient Account</Link>
                <Link to="/register?type=doctor">Join as a Doctor</Link>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} MediBook. All rights reserved.</span>
        <span>Built for modern clinic scheduling</span>
      </div>
    </footer>
  );
};

export default Footer;
