import { useState } from 'react';
import { NavLink, Outlet } from 'react-router';
import { apiRequest } from '../api.js';

export default function AppLayout({ user, onLoggedOut }) {
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState('');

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
      <header className="app-header">
        <div className="app-header-inner">
          <span className="brand">
            <img src="/logo.svg" alt="" width="28" height="28" />
            Sweety
          </span>
          <nav className="nav" aria-label="Main">
            <NavLink to="/readings">Readings</NavLink>
            <NavLink to="/reports">Reports</NavLink>
          </nav>
          <div className="account">
            <span className="account-name">{user.name}</span>
            <button
              type="button"
              className="button button-secondary"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? 'Logging out...' : 'Log out'}
            </button>
          </div>
        </div>
        {error && (
          <p className="form-error header-error" role="alert">
            {error}
          </p>
        )}
      </header>
      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
