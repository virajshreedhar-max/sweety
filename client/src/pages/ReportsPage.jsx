import { useEffect, useState } from 'react';
import { apiRequest } from '../api.js';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseDateParts(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return { year, month, day };
}

function formatDay(dateString) {
  const { year, month, day } = parseDateParts(dateString);
  return `${day} ${MONTH_NAMES[month - 1]} ${year}`;
}

function formatMonth(dateString) {
  const { year, month } = parseDateParts(dateString);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

function buildPeriods(report) {
  return [
    {
      key: 'daily',
      title: 'Daily',
      subtitle: formatDay(report.daily.start),
      stats: report.daily,
    },
    {
      key: 'monthToDate',
      title: 'Month to date',
      subtitle: `${formatDay(report.monthToDate.start)} to ${formatDay(report.monthToDate.end)}`,
      stats: report.monthToDate,
    },
    {
      key: 'previousMonth',
      title: 'Previous month',
      subtitle: formatMonth(report.previousMonth.start),
      stats: report.previousMonth,
    },
  ];
}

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

  return (
    <section>
      <h1>Reports</h1>

      <div className="card">
        <div className="field">
          <label htmlFor="reports-date">Report date</label>
          <input
            id="reports-date"
            type="date"
            value={selectedDate}
            max={today}
            onChange={(event) => setSelectedDate(event.target.value)}
          />
        </div>
      </div>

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

      {!isLoading && state.status === 'ready' && (
        <div className="report-grid">
          {buildPeriods(state.report).map((period) => (
            <section className="card" key={period.key}>
              <h2>{period.title}</h2>
              <p className="muted">{period.subtitle}</p>

              {period.stats.count === 0 ? (
                <p>No readings for this period yet.</p>
              ) : (
                <dl className="stats">
                  <div className="stat">
                    <dt>Highest</dt>
                    <dd>{period.stats.highest} mg/dl</dd>
                  </div>
                  <div className="stat">
                    <dt>Lowest</dt>
                    <dd>{period.stats.lowest} mg/dl</dd>
                  </div>
                  <div className="stat">
                    <dt>Average</dt>
                    <dd>{period.stats.average.toFixed(1)} mg/dl</dd>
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
      )}
    </section>
  );
}
