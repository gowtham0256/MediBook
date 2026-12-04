import { Navigate, Outlet, useLocation } from "react-router-dom";
import { getDashboardPath, getStoredUser, getToken } from "../utils/auth";

const ProtectedRoute = ({ allowedRoles }) => {
  const location = useLocation();
  const token = getToken();
  const user = getStoredUser();

  if (!token || !user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
          message: "Please log in to access your dashboard.",
        }}
      />
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallbackPath = getDashboardPath(user.role) || "/login";
    return <Navigate to={fallbackPath} replace />;
  }

  return <Outlet />;
};

export default ProtectedRoute;
