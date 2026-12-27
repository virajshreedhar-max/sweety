import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { apiRequest } from './api.js';
import AppLayout from './components/AppLayout.jsx';
import AuthLayout from './components/AuthLayout.jsx';
import ActivityPage from './pages/ActivityPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ReadingsPage from './pages/ReadingsPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';

export default function App() {
  const [session, setSession] = useState({ status: 'loading', user: null, today: null });

  useEffect(() => {
    let cancelled = false;

    apiRequest('/api/auth/me')
      .then((data) => {
        if (!cancelled) {
          setSession({ status: 'ready', user: data.user, today: data.today });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSession({ status: 'ready', user: null, today: null });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleAuthenticated = useCallback((data) => {
    setSession({ status: 'ready', user: data.user, today: data.today });
  }, []);

  const handleLoggedOut = useCallback(() => {
    setSession({ status: 'ready', user: null, today: null });
  }, []);

  if (session.status === 'loading') {
    return (
      <main className="loading-screen">
        <span className="loading-orb" aria-hidden="true" />
        <p className="muted">Loading Sweety...</p>
      </main>
    );
  }

  const isLoggedIn = Boolean(session.user);
  const isAdmin = Boolean(session.user?.isAdmin);

  return (
    <BrowserRouter>
      <Routes>
        <Route element={isLoggedIn ? <Navigate to="/readings" replace /> : <AuthLayout />}>
          <Route path="/login" element={<LoginPage onAuthenticated={handleAuthenticated} />} />
          <Route
            path="/register"
            element={<RegisterPage onAuthenticated={handleAuthenticated} />}
          />
        </Route>

        <Route
          element={
            isLoggedIn ? (
              <AppLayout user={session.user} onLoggedOut={handleLoggedOut} />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        >
          <Route path="/readings" element={<ReadingsPage today={session.today} />} />
          <Route path="/reports" element={<ReportsPage today={session.today} />} />
          <Route
            path="/activity"
            element={isAdmin ? <ActivityPage /> : <Navigate to="/readings" replace />}
          />
        </Route>

        <Route path="*" element={<Navigate to={isLoggedIn ? '/readings' : '/login'} replace />} />
      </Routes>
    </BrowserRouter>
  );
}
