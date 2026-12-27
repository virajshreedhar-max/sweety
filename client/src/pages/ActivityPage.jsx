import { useEffect, useState } from 'react';
import { apiRequest } from '../api.js';
import { formatDateTime } from '../dates.js';

const REFRESH_MS = 15 * 1000;

export default function ActivityPage() {
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({ status: 'loading', data: null, message: '' });
  const [endingId, setEndingId] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadActivity() {
      try {
        const data = await apiRequest('/api/admin/activity');

        if (!cancelled) {
          setState({ status: 'ready', data, message: '' });
        }
      } catch (err) {
        if (!cancelled) {
          setState((previous) => ({
            status: previous.data ? 'ready' : 'error',
            data: previous.data,
            message: err.message,
          }));
        }
      }
    }

    loadActivity();
    const timer = setInterval(loadActivity, REFRESH_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [reloadKey]);

  async function handleEndSession(session) {
    if (!window.confirm(`Log out ${session.email} from this session?`)) {
      return;
    }

    setEndingId(session.id);
    setActionError('');

    try {
      await apiRequest(`/api/admin/sessions/${session.id}`, { method: 'DELETE' });
      setReloadKey((key) => key + 1);
    } catch (err) {
      setActionError(err.message);
      setReloadKey((key) => key + 1);
    } finally {
      setEndingId(null);
    }
  }

  const data = state.data;

  return (
    <section className="stack">
      <header className="page-head">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>Activity</h1>
          <p className="muted">
            See how many users are online and which emails are logged in. This page refreshes every
            15 seconds.
          </p>
        </div>
      </header>

      {state.status === 'loading' && <p className="muted">Loading activity...</p>}

      {state.status === 'error' && (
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

      {data && (
        <>
          {state.message && (
            <p className="form-error" role="alert">
              {state.message}
            </p>
          )}
          {actionError && (
            <p className="form-error" role="alert">
              {actionError}
            </p>
          )}

          <div className="activity-stats">
            <section className="card stat-card card-lift">
              <p className="eyebrow">Online now</p>
              <p className="big-number">{data.onlineCount}</p>
              <p className="muted">
                user{data.onlineCount === 1 ? '' : 's'} active in the last{' '}
                {data.onlineWindowSeconds} seconds
              </p>
            </section>

            <section className="card stat-card card-lift">
              <p className="eyebrow">Active logins</p>
              <p className="big-number">{data.sessions.length}</p>
              <p className="muted">open session{data.sessions.length === 1 ? '' : 's'} right now</p>
            </section>
          </div>

          <section className="card">
            <div className="card-head">
              <h2>Logged-in users</h2>
              <span className="live-pill">Live</span>
            </div>

            {data.sessions.length === 0 ? (
              <p className="empty-state">No active sessions right now.</p>
            ) : (
              <div className="table-wrap">
                <table className="activity-table">
                  <thead>
                    <tr>
                      <th scope="col">Email</th>
                      <th scope="col">Status</th>
                      <th scope="col">Logged in</th>
                      <th scope="col">Last active</th>
                      <th scope="col">
                        <span className="sr-only">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.sessions.map((session) => (
                      <tr key={session.id}>
                        <td className="session-email">{session.email}</td>
                        <td>
                          <span
                            className={
                              session.online ? 'status status-online' : 'status status-away'
                            }
                          >
                            {session.online ? 'Online' : 'Away'}
                          </span>
                        </td>
                        <td>{formatDateTime(session.loginAt)}</td>
                        <td>{formatDateTime(session.lastSeenAt)}</td>
                        <td className="session-action">
                          {session.current ? (
                            <span className="muted">This device</span>
                          ) : (
                            <button
                              type="button"
                              className="button button-danger button-small"
                              onClick={() => handleEndSession(session)}
                              disabled={endingId === session.id}
                            >
                              {endingId === session.id ? 'Ending...' : 'Log out'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}
