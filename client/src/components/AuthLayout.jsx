import { Outlet } from 'react-router';

export default function AuthLayout() {
  return (
    <main className="auth-page">
      <section className="auth-showcase">
        <span className="orb orb-one" aria-hidden="true" />
        <span className="orb orb-two" aria-hidden="true" />

        <div className="auth-brand">
          <img src="/logo.svg" alt="" width="64" height="64" />
          <div>
            <h1>Sweety</h1>
            <p className="auth-kicker">Blood glucose tracker</p>
          </div>
        </div>

        <p className="auth-tagline">Track your blood glucose, one reading at a time.</p>

        <ul className="auth-points">
          <li>Four readings a day, in day order</li>
          <li>Daily, month-to-date and previous-month reports</li>
          <li>Download reports as CSV or PDF</li>
        </ul>
      </section>

      <section className="auth-panel">
        <div className="auth-card card">
          <Outlet />
        </div>
      </section>
    </main>
  );
}
