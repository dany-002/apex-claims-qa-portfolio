import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { AdjusterReviewPage } from './pages/AdjusterReviewPage';
import { ClaimSubmissionPage } from './pages/ClaimSubmissionPage';
import { LoginPage } from './pages/LoginPage';
import { PolicyholderDashboardPage } from './pages/PolicyholderDashboardPage';

function HomeRedirect() {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={user.role === 'ADJUSTER' ? '/adjuster' : '/dashboard'} replace />;
}

function LoginGuard() {
  const { isAuthenticated, user } = useAuth();
  if (isAuthenticated && user) {
    return <Navigate to={user.role === 'ADJUSTER' ? '/adjuster' : '/dashboard'} replace />;
  }
  return <LoginPage />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/login" element={<LoginGuard />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute allowedRole="POLICYHOLDER">
                  <PolicyholderDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/claims/new"
              element={
                <ProtectedRoute allowedRole="POLICYHOLDER">
                  <ClaimSubmissionPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/adjuster"
              element={
                <ProtectedRoute allowedRole="ADJUSTER">
                  <AdjusterReviewPage />
                </ProtectedRoute>
              }
            />
            <Route path="/workbench" element={<Navigate to="/adjuster" replace />} />
            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
