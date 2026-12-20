
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { AuthProvider } from './context/AuthContext.jsx';
import ProtectedRoute from './components/auth/ProtectedRoute.jsx';

// Authentication pages
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';

// Workspace pages
import DashboardPage from './pages/DashboardPage.jsx';
import ApplicationsPage from './pages/ApplicationsPage.jsx';
import DocumentsPage from './pages/DocumentsPage.jsx';
import SopManagerPage from './pages/SopManagerPage.jsx';
import RecommendersPage from './pages/RecommendersPage.jsx';
import ComparisonPage from './pages/ComparisonPage.jsx';
import ScholarshipsPage from './pages/ScholarshipsPage.jsx';
import WorkspaceStatusPage from './pages/WorkspaceStatusPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>

          {/* Authentication */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Dashboard */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />

          {/* Applications */}
          <Route
            path="/applications"
            element={
              <ProtectedRoute>
                <ApplicationsPage />
              </ProtectedRoute>
            }
          />

          {/* Documents */}
          <Route
            path="/documents"
            element={
              <ProtectedRoute>
                <DocumentsPage />
              </ProtectedRoute>
            }
          />

          {/* SOP Manager */}
          <Route
            path="/sops"
            element={
              <ProtectedRoute>
                <SopManagerPage />
              </ProtectedRoute>
            }
          />

          {/* Recommenders */}
          <Route
            path="/recommenders"
            element={
              <ProtectedRoute>
                <RecommendersPage />
              </ProtectedRoute>
            }
          />

          {/* Compare Universities */}
          <Route
            path="/compare"
            element={
              <ProtectedRoute>
                <ComparisonPage />
              </ProtectedRoute>
            }
          />

          {/* Scholarships */}
          <Route
            path="/scholarships"
            element={
              <ProtectedRoute>
                <ScholarshipsPage />
              </ProtectedRoute>
            }
          />

          {/* System Status */}
          <Route
            path="/status"
            element={
              <ProtectedRoute>
                <WorkspaceStatusPage />
              </ProtectedRoute>
            }
          />

          {/* Unknown routes */}
          <Route path="*" element={<Navigate to="/" replace />} />

        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
