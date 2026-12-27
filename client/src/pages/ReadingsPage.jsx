import { useEffect, useState } from 'react';
import { apiRequest } from '../api.js';
import { formatLongDate } from '../dates.js';
import { SLOT_LABELS, SLOT_OPTIONS } from '../slots.js';

function toValuePayload(text) {
  const trimmed = text.trim();

  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return null;
  }

  return Number(trimmed);
}

export default function ReadingsPage({ today }) {
  const [selectedDate, setSelectedDate] = useState(today);
  const [reloadKey, setReloadKey] = useState(0);
  const [listState, setListState] = useState({
    date: null,
    status: 'loading',
    readings: [],
    message: '',
  });

  const [slot, setSlot] = useState(SLOT_OPTIONS[0].value);
  const [valueText, setValueText] = useState('');
  const [addError, setAddError] = useState({ message: '', fields: {} });
  const [adding, setAdding] = useState(false);
  const [actionError, setActionError] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editValueText, setEditValueText] = useState('');
  const [editError, setEditError] = useState({ message: '', fields: {} });
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let cancelled = false;

    apiRequest(`/api/readings?date=${encodeURIComponent(selectedDate)}`)
      .then((data) => {
        if (!cancelled) {
          setListState({
            date: selectedDate,
            status: 'ready',
            readings: data.readings,
            message: '',
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setListState({
            date: selectedDate,
            status: 'error',
            readings: [],
            message: err.message,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedDate, reloadKey]);

  const isLoading = listState.date !== selectedDate;
  const readingCount = isLoading || listState.status !== 'ready' ? null : listState.readings.length;

  function handleDateChange(date) {
    setSelectedDate(date);
    setEditingId(null);
    setEditError({ message: '', fields: {} });
    setActionError('');
  }

  async function handleAdd(event) {
    event.preventDefault();
    setAdding(true);
    setAddError({ message: '', fields: {} });
    setActionError('');

    try {
      await apiRequest('/api/readings', {
        method: 'POST',
        body: { date: selectedDate, slot, value: toValuePayload(valueText) },
      });
      setValueText('');
      setReloadKey((key) => key + 1);
    } catch (err) {
      setAddError({ message: err.message, fields: err.fields || {} });
    } finally {
      setAdding(false);
    }
  }

  function startEdit(reading) {
    setEditingId(reading.id);
    setEditValueText(String(reading.value));
    setEditError({ message: '', fields: {} });
    setActionError('');
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError({ message: '', fields: {} });
  }

  async function handleSaveEdit(event, reading) {
    event.preventDefault();
    setSavingEdit(true);
    setEditError({ message: '', fields: {} });

    try {
      await apiRequest(`/api/readings/${reading.id}`, {
        method: 'PUT',
        body: {
          date: reading.date,
          slot: reading.slot,
          value: toValuePayload(editValueText),
        },
      });
      setEditingId(null);
      setReloadKey((key) => key + 1);
    } catch (err) {
      setEditError({ message: err.message, fields: err.fields || {} });
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleDelete(reading) {
    if (!window.confirm('Delete this reading?')) {
      return;
    }

    setDeletingId(reading.id);
    setActionError('');

    try {
      await apiRequest(`/api/readings/${reading.id}`, { method: 'DELETE' });

      if (editingId === reading.id) {
        setEditingId(null);
      }

      setReloadKey((key) => key + 1);
    } catch (err) {
      setActionError(err.message);
      setReloadKey((key) => key + 1);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="stack">
      <header className="page-head">
        <div>
          <p className="eyebrow">Daily log</p>
          <h1>Readings</h1>
          <p className="muted">
            Add up to four glucose readings for the day and keep them up to date.
          </p>
        </div>

        <div className="date-control">
          <label htmlFor="readings-date">Date</label>
          <input
            id="readings-date"
            type="date"
            value={selectedDate}
            max={today}
            onChange={(event) => handleDateChange(event.target.value)}
          />
        </div>
      </header>

      <div className="readings-grid">
        <section className="card card-lift">
          <h2>Add a reading</h2>
          <form className="form" onSubmit={handleAdd} noValidate>
            {addError.message && (
              <p className="form-error" role="alert">
                {addError.message}
              </p>
            )}

            <div className="field">
              <label htmlFor="reading-slot">Time of day</label>
              <select
                id="reading-slot"
                value={slot}
                onChange={(event) => setSlot(event.target.value)}
                aria-invalid={addError.fields.slot ? 'true' : undefined}
                aria-describedby={addError.fields.slot ? 'reading-slot-error' : undefined}
              >
                {SLOT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {addError.fields.slot && (
                <p className="field-error" id="reading-slot-error">
                  {addError.fields.slot}
                </p>
              )}
            </div>

            <div className="field">
              <label htmlFor="reading-value">Glucose value (mg/dl)</label>
              <input
                id="reading-value"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={valueText}
                onChange={(event) => setValueText(event.target.value)}
                aria-invalid={addError.fields.value ? 'true' : undefined}
                aria-describedby={addError.fields.value ? 'reading-value-error' : undefined}
              />
              {addError.fields.value && (
                <p className="field-error" id="reading-value-error">
                  {addError.fields.value}
                </p>
              )}
            </div>

            <button type="submit" className="button" disabled={adding}>
              {adding ? 'Saving...' : 'Add reading'}
            </button>
          </form>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Readings for {formatLongDate(selectedDate)}</h2>
            {readingCount !== null && <span className="count-chip">{readingCount} / 4</span>}
          </div>

          {actionError && (
            <p className="form-error" role="alert">
              {actionError}
            </p>
          )}

          {isLoading && <p className="muted">Loading readings...</p>}

          {!isLoading && listState.status === 'error' && (
            <div className="inline-error">
              <p className="form-error" role="alert">
                {listState.message}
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

          {!isLoading && listState.status === 'ready' && listState.readings.length === 0 && (
            <p className="empty-state">No readings for this date yet.</p>
          )}

          {!isLoading && listState.status === 'ready' && listState.readings.length > 0 && (
            <ul className="reading-list">
              {listState.readings.map((reading) => (
                <li key={reading.id} className="reading-item">
                  {editingId === reading.id ? (
                    <form
                      className="edit-form"
                      onSubmit={(event) => handleSaveEdit(event, reading)}
                      noValidate
                    >
                      <span className="reading-slot">{SLOT_LABELS[reading.slot]}</span>
                      <div className="field field-inline">
                        <label htmlFor={`edit-value-${reading.id}`} className="sr-only">
                          Glucose value (mg/dl)
                        </label>
                        <input
                          id={`edit-value-${reading.id}`}
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          value={editValueText}
                          onChange={(event) => setEditValueText(event.target.value)}
                          aria-invalid={editError.fields.value ? 'true' : undefined}
                          aria-describedby={
                            editError.fields.value ? `edit-value-error-${reading.id}` : undefined
                          }
                        />
                      </div>
                      <div className="reading-actions">
                        <button type="submit" className="button button-small" disabled={savingEdit}>
                          {savingEdit ? 'Saving...' : 'Save'}
                        </button>
                        <button
                          type="button"
                          className="button button-secondary button-small"
                          onClick={cancelEdit}
                          disabled={savingEdit}
                        >
                          Cancel
                        </button>
                      </div>
                      {editError.message && (
                        <p
                          className="form-error edit-error"
                          id={`edit-value-error-${reading.id}`}
                          role="alert"
                        >
                          {editError.message}
                        </p>
                      )}
                    </form>
                  ) : (
                    <>
                      <span className="reading-slot">{SLOT_LABELS[reading.slot]}</span>
                      <span className="reading-value">
                        {reading.value} <span className="unit">mg/dl</span>
                      </span>
                      <div className="reading-actions">
                        <button
                          type="button"
                          className="button button-secondary button-small"
                          onClick={() => startEdit(reading)}
                          disabled={deletingId === reading.id}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="button button-danger button-small"
                          onClick={() => handleDelete(reading)}
                          disabled={deletingId === reading.id}
                        >
                          {deletingId === reading.id ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}
