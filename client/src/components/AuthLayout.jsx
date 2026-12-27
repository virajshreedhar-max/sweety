import { Outlet } from 'react-router';

export default function AuthLayout() {
  return (
    <main className="auth-page">
      <section className="auth-showcase">
        <div className="auth-brand">
          <img src="/logo.svg" alt="" width="64" height="64" />
          <div>
            <h1>Sweety</h1>
            <p className="auth-kicker">Blood glucose tracker</p>
          </div>
        </div>

        <p className="auth-tagline">Log your readings. See your patterns.</p>
      </section>

      <section className="auth-panel">
        <div className="auth-card card">
          <Outlet />
        </div>
      </section>
    </main>
  );
}
