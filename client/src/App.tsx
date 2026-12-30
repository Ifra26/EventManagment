import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Layout } from './components/Layout';
import { XegvaLogo } from './components/XegvaLogo';
import { ForgotPasswordPage, LoginPage, ResetPasswordPage, SignupPage } from './pages/AuthPages';
import { DashboardPage } from './pages/DashboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { EventsPage } from './pages/EventsPage';
import { EventWorkspacePage } from './pages/EventWorkspacePage';
import { BrandKitPage } from './pages/BrandKitPage';
import { DesignStudioPage } from './pages/DesignStudioPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { ParticipantsPage } from './pages/ParticipantsPage';
import { EmailCenterPage } from './pages/EmailCenterPage';
import { IdCardsPage } from './pages/IdCardsPage';
import { CertificatesPage } from './pages/CertificatesPage';
import { DesignStudioPage } from './pages/DesignStudioPage';
import { VerifyCertificatePage } from './pages/VerifyCertificatePage';
import { AttendancePage } from './pages/AttendancePage';
import { AnnouncementsPage } from './pages/AnnouncementsPage';
import { TeamPage } from './pages/TeamPage';
import { EventAnalyticsPage } from './pages/EventAnalyticsPage';
import { SettingsPage } from './pages/SettingsPage';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#F8F8FC] text-sm text-slate-500">
        <XegvaLogo variant="dark" size="lg" showTagline />
        <p className="text-xs font-medium text-slate-400">Loading your XEGVA workspace...</p>
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
          <Route path="/signup" element={<PublicOnlyRoute><SignupPage /></PublicOnlyRoute>} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify" element={<VerifyCertificatePage />} />
          <Route path="/verify/:code" element={<VerifyCertificatePage />} />

          {/* Authenticated Organizer Routes */}
          <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/events" element={<ProtectedRoute><EventsPage /></ProtectedRoute>} />
          <Route path="/design-studio" element={<ProtectedRoute><DesignStudioPage /></ProtectedRoute>} />
          <Route path="/events/:eventId" element={<ProtectedRoute><EventWorkspacePage /></ProtectedRoute>} />
          <Route path="/events/:eventId/brand-kit" element={<ProtectedRoute><BrandKitPage /></ProtectedRoute>} />
          <Route path="/events/:eventId/design-studio" element={<ProtectedRoute><DesignStudioPage /></ProtectedRoute>} />
          <Route path="/events/:eventId/categories" element={<ProtectedRoute><CategoriesPage /></ProtectedRoute>} />
          <Route path="/events/:eventId/participants" element={<ProtectedRoute><ParticipantsPage /></ProtectedRoute>} />
          <Route path="/events/:eventId/emails" element={<ProtectedRoute><EmailCenterPage /></ProtectedRoute>} />
          <Route path="/events/:eventId/id-cards" element={<ProtectedRoute><IdCardsPage /></ProtectedRoute>} />
          <Route path="/events/:eventId/certificates" element={<ProtectedRoute><CertificatesPage /></ProtectedRoute>} />
          <Route path="/events/:eventId/design-studio" element={<ProtectedRoute><DesignStudioPage /></ProtectedRoute>} />
          <Route path="/events/:eventId/attendance" element={<ProtectedRoute><AttendancePage /></ProtectedRoute>} />
          <Route path="/events/:eventId/announcements" element={<ProtectedRoute><AnnouncementsPage /></ProtectedRoute>} />
          <Route path="/events/:eventId/team" element={<ProtectedRoute><TeamPage /></ProtectedRoute>} />
          <Route path="/events/:eventId/analytics" element={<ProtectedRoute><EventAnalyticsPage /></ProtectedRoute>} />
          <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
