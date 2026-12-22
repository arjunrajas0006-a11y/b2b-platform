import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { canSee, homePath } from '../config/navigation.js';
import ErrorNotice from './ErrorNotice.jsx';
import Spinner from './Spinner.jsx';

/** Hides pages the user cannot use. The backend enforces the same rules on every request. */
export default function ProtectedRoute({ role, permission }) {
  const { user, loading, loadFailed, refreshMe } = useAuth();
  const location = useLocation();
  if (loading) return <Spinner fullPage label="Checking your session…" />;
  if (loadFailed && !user) {
    return <div className="spinner-screen"><ErrorNotice message="The server cannot be reached." onRetry={refreshMe} /></div>;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (!canSee({ role, permission }, user)) return <Navigate to={homePath(user)} replace />;
  return <Outlet />;
}
