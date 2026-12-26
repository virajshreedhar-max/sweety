import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { apiRequest } from '../api.js';

export default function RegisterPage({ onAuthenticated }) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState({ message: '', fields: {} });
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setSaving(true);
    setError({ message: '', fields: {} });

    try {
      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: { name, email, password },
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
      <h2>Register</h2>
      <form className="form" onSubmit={handleSubmit} noValidate>
        {error.message && (
          <p className="form-error" role="alert">
            {error.message}
          </p>
        )}

        <div className="field">
          <label htmlFor="register-name">Name</label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={error.fields.name ? 'true' : undefined}
            aria-describedby={error.fields.name ? 'register-name-error' : undefined}
          />
          {error.fields.name && (
            <p className="field-error" id="register-name-error">
              {error.fields.name}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="register-email">Email</label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={error.fields.email ? 'true' : undefined}
            aria-describedby={error.fields.email ? 'register-email-error' : undefined}
          />
          {error.fields.email && (
            <p className="field-error" id="register-email-error">
              {error.fields.email}
            </p>
          )}
        </div>

        <div className="field">
          <label htmlFor="register-password">Password</label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={error.fields.password ? 'true' : undefined}
            aria-describedby={
              error.fields.password
                ? 'register-password-error register-password-hint'
                : 'register-password-hint'
            }
          />
          <p className="hint" id="register-password-hint">
            Use 8 to 72 characters.
          </p>
          {error.fields.password && (
            <p className="field-error" id="register-password-error">
              {error.fields.password}
            </p>
          )}
        </div>

        <button type="submit" className="button" disabled={saving}>
          {saving ? 'Creating account...' : 'Create account'}
        </button>
      </form>

      <p className="form-switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </>
  );
}
