import { useEffect, useState } from 'react';
import { apiRequest } from '../api.js';
import { formatLongDate } from '../dates.js';
import { buildReportPeriods, downloadReportCsv } from '../reports.js';

export default function ReportsPage({ today }) {
  const [selectedDate, setSelectedDate] = useState(today);
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({
    date: null,
    status: 'loading',
    report: null,
    message: '',
  });

  useEffect(() => {
    let cancelled = false;

    apiRequest(`/api/reports?date=${encodeURIComponent(selectedDate)}`)
      .then((data) => {
        if (!cancelled) {
          setState({ date: selectedDate, status: 'ready', report: data.report, message: '' });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setState({ date: selectedDate, status: 'error', report: null, message: err.message });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDate, reloadKey]);

  const isLoading = state.date !== selectedDate;
  const report = state.status === 'ready' ? state.report : null;
  const monthToDate = report ? report.monthToDate : null;

  return (
    <section className="stack">
      <header className="page-head">
        <div>
          <p className="eyebrow">Insights</p>
          <h1>Reports</h1>
          <p className="muted">Highest, lowest, average and count for each period.</p>
        </div>

        <div className="head-actions">
          <div className="date-control">
            <label htmlFor="reports-date">Report date</label>
            <input
              id="reports-date"
              type="date"
              value={selectedDate}
              max={today}
              onChange={(event) => setSelectedDate(event.target.value)}
            />
          </div>

          {report && !isLoading && (
            <div className="button-row">
              <button type="button" className="button" onClick={() => downloadReportCsv(report)}>
                Download CSV
              </button>
              <button
                type="button"
                className="button button-secondary"
                onClick={() => window.print()}
              >
                Print / Save PDF
              </button>
            </div>
          )}
        </div>
      </header>

      {isLoading && <p className="muted">Loading report...</p>}

      {!isLoading && state.status === 'error' && (
        <div className="card">
          <p className="form-error" role="alert">
            {state.message}
          </p>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Try again
          </button>
        </div>
      )}

      {!isLoading && report && (
        <>
          <section className="card hero-card">
            <div className="orb">
              <span className="orb-value">
                {monthToDate.count === 0 ? '--' : monthToDate.average.toFixed(1)}
              </span>
              <span className="orb-label">mg/dl</span>
            </div>
            <div className="hero-copy">
              <p className="eyebrow">Month to date average</p>
              <h2>
                {formatLongDate(monthToDate.start)} to {formatLongDate(monthToDate.end)}
              </h2>
              <p className="muted">
                {monthToDate.count === 0
                  ? 'No readings in this period yet.'
                  : `Based on ${monthToDate.count} reading${monthToDate.count === 1 ? '' : 's'}.`}
              </p>
            </div>
          </section>

          <div className="report-grid">
            {buildReportPeriods(report).map((period) => (
              <section className="card card-lift" key={period.key}>
                <div>
                  <h2>{period.title}</h2>
                  <p className="muted">{period.subtitle}</p>
                </div>

                {period.stats.count === 0 ? (
                  <p className="empty-state">No readings for this period yet.</p>
                ) : (
                  <dl className="stats">
                    <div className="stat">
                      <dt>Highest</dt>
                      <dd>
                        {period.stats.highest} <span className="unit">mg/dl</span>
                      </dd>
                    </div>
                    <div className="stat">
                      <dt>Lowest</dt>
                      <dd>
                        {period.stats.lowest} <span className="unit">mg/dl</span>
                      </dd>
                    </div>
                    <div className="stat">
                      <dt>Average</dt>
                      <dd>
                        {period.stats.average.toFixed(1)} <span className="unit">mg/dl</span>
                      </dd>
                    </div>
                    <div className="stat">
                      <dt>Count</dt>
                      <dd>{period.stats.count}</dd>
                    </div>
                  </dl>
                )}
              </section>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
