import { useAuth } from '../context/AuthContext';
import DashboardLayout from './DashboardLayout';
import PublicLayout from './PublicLayout';

export default function AdaptiveLayout() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <DashboardLayout /> : <PublicLayout />;
}
