import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { apiRequest } from '../api.js';
import { getInitials } from '../dates.js';
import { ChartIcon, PulseIcon, UsersIcon } from './icons.jsx';

// Sends a small request while the app is open, so admins can see who is online.
const HEARTBEAT_MS = 30 * 1000;

export default function AppLayout({ user, onLoggedOut }) {
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      apiRequest('/api/auth/me').catch((err) => {
        if (err.status === 401) {
          onLoggedOut();
        }
      });
    }, HEARTBEAT_MS);

    return () => clearInterval(timer);
  }, [onLoggedOut]);

  async function handleLogout() {
    setLoggingOut(true);
    setError('');

    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
      onLoggedOut();
    } catch (err) {
      setError(err.message);
      setLoggingOut(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <img src="/logo.svg" alt="" width="40" height="40" />
          <span>Sweety</span>
        </div>

        <nav className="nav" aria-label="Main">
          <NavLink to="/readings">
            <PulseIcon />
            Readings
          </NavLink>
          <NavLink to="/reports">
            <ChartIcon />
            Reports
          </NavLink>
          {user.isAdmin && (
            <NavLink to="/activity">
              <UsersIcon />
              Activity
            </NavLink>
          )}
        </nav>

        <div className="sidebar-footer">
          {error && (
            <p className="sidebar-error" role="alert">
              {error}
            </p>
          )}
          <div className="account-card">
            <span className="avatar" aria-hidden="true">
              {getInitials(user.name)}
            </span>
            <span className="account-text">
              <span className="account-name">{user.name}</span>
              <span className="account-email">{user.email}</span>
            </span>
          </div>
          <button
            type="button"
            className="button button-sidebar"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut ? 'Logging out...' : 'Log out'}
          </button>
        </div>
      </aside>

      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
