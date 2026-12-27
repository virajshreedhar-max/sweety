import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { apiRequest } from '../api.js';
import { EyeIcon, EyeOffIcon } from '../components/icons.jsx';

export default function LoginPage({ onAuthenticated }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState({ message: '', fields: {} });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError({ message: '', fields: {} });

    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });

      onAuthenticated(data);
      navigate('/readings', { replace: true });
    } catch (err) {
      setError({ message: err.message, fields: err.fields || {} });
      setSaving(false);
    }
  }

  return (
    <>
      <h2>Log in</h2>
      <form className="form" onSubmit={handleSubmit} noValidate>
        {error.message && (
          <p className="form-error" role="alert">
            {error.message}
          </p>
        )}

        <div className="field">
          <label htmlFor="login-email">Email</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={error.fields.email ? 'true' : undefined}
            aria-describedby={error.fields.email ? 'login-email-error' : undefined}
          />
          {error.fields.email && (
            <p className="field-error" id="login-email-error">
              {error.fields.email}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="login-password">Password</label>
          <div className="password-field">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={error.fields.password ? 'true' : undefined}
              aria-describedby={error.fields.password ? 'login-password-error' : undefined}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              title={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
          {error.fields.password && (
            <p className="field-error" id="login-password-error">
              {error.fields.password}
            </p>
          )}
        </div>

        <button type="submit" className="button" disabled={saving}>
          {saving ? 'Logging in...' : 'Log in'}
        </button>
      </form>

      <p className="form-switch">
        Need an account? <Link to="/register">Register</Link>
      </p>
    </>
  );
}
