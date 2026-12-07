import { Navigate, Outlet } from 'react-router-dom';
import { viewHref } from '../constants/navigation';
import { useAuth } from '../context/AuthContext';

// Wrap staff-only routes with this. Example: <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
const ProtectedRoute = ({ allowedRoles }) => {
  const { user, isAuthenticated, checking } = useAuth();

  if (checking) return <p role="status">Checking your sign-in…</p>;

  if (!isAuthenticated) {
    return <Navigate to={viewHref('sign-in', { next: 'appointments' })} replace />;
  }

  if (allowedRoles) {
    const role = user?.role?.toLowerCase() ?? '';
    const isAuthorized = allowedRoles.some((r) => r.toLowerCase() === role);
    if (!isAuthorized) {
      return <Navigate to="/" replace />;
    }
  }

  return <Outlet />;
};

export default ProtectedRoute;
