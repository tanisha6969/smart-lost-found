import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import PublicLayout from './layouts/PublicLayout';
import DashboardLayout from './layouts/DashboardLayout';
import AdaptiveLayout from './layouts/AdaptiveLayout';
import { ProtectedRoute, GuestOnlyRoute } from './components/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import UserDashboardPage from './pages/UserDashboardPage';
import ReportLostPage from './pages/ReportLostPage';
import ReportFoundPage from './pages/ReportFoundPage';
import BrowseItemsPage from './pages/BrowseItemsPage';
import AIMatchingPage from './pages/AIMatchingPage';
import ItemDetailsPage from './pages/ItemDetailsPage';
import MyReportsPage from './pages/MyReportsPage';
import MyClaimsPage from './pages/MyClaimsPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminItemsPage from './pages/AdminItemsPage';
import AdminClaimsPage from './pages/AdminClaimsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route element={<GuestOnlyRoute />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
            </Route>
          </Route>

          {/* Adaptive Routes (Sidebar when signed in, Public header when guest) */}
          <Route element={<AdaptiveLayout />}>
            <Route path="/browse" element={<BrowseItemsPage />} />
            <Route path="/items/:type/:id" element={<ItemDetailsPage />} />
          </Route>

          {/* Authenticated User Routes */}
          <Route element={<ProtectedRoute />}>
            <Route element={<DashboardLayout />}>
              <Route path="/dashboard" element={<UserDashboardPage />} />
              <Route path="/report-lost" element={<ReportLostPage />} />
              <Route path="/report-lost/:id" element={<ReportLostPage />} />
              <Route path="/report-found" element={<ReportFoundPage />} />
              <Route path="/report-found/:id" element={<ReportFoundPage />} />
              <Route path="/matches" element={<AIMatchingPage />} />
              <Route path="/my-reports" element={<MyReportsPage />} />
              <Route path="/my-claims" element={<MyClaimsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </Route>
          </Route>

          {/* Admin Routes */}
          <Route element={<ProtectedRoute adminOnly />}>
            <Route element={<DashboardLayout />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/users" element={<AdminUsersPage />} />
              <Route path="/admin/items" element={<AdminItemsPage />} />
              <Route path="/admin/claims" element={<AdminClaimsPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
