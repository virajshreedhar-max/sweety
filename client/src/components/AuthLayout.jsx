import { Outlet } from 'react-router';

export default function AuthLayout() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <img src="/logo.svg" alt="" width="44" height="44" />
          <div>
            <h1>Sweety</h1>
            <p className="muted">Blood glucose tracker</p>
          </div>
        </div>
        <Outlet />
      </div>
    </main>
  );
}
