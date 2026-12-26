import { pool } from '../db/pool.js';
import { HttpError } from '../utils/http-error.js';
import { duplicateSlotMessage } from '../utils/slots.js';

const DAILY_LIMIT = 4;
const DAILY_LIMIT_MESSAGE = 'You can add only 4 readings per day.';
const NOT_FOUND_MESSAGE = 'Reading not found.';

const SLOT_ORDER_SQL = `
  CASE slot
    WHEN 'morning' THEN 1
    WHEN 'after_breakfast' THEN 2
    WHEN 'after_lunch' THEN 3
    WHEN 'after_dinner' THEN 4
  END
`;

function slotDuplicateError(slot) {
  const message = duplicateSlotMessage(slot);
  return new HttpError(409, message, { slot: message });
}

function dailyLimitError() {
  return new HttpError(409, DAILY_LIMIT_MESSAGE);
}

async function countReadingsOnDate(userId, date, excludeId = 0) {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS count
     FROM readings
     WHERE user_id = $1 AND reading_date = $2 AND id <> $3`,
    [userId, date, excludeId],
  );

  return result.rows[0].count;
}

export async function listReadings(userId, date) {
  const result = await pool.query(
    `SELECT id, reading_date AS date, slot, value
     FROM readings
     WHERE user_id = $1 AND ($2::date IS NULL OR reading_date = $2::date)
     ORDER BY reading_date DESC, ${SLOT_ORDER_SQL}`,
    [userId, date ?? null],
  );

  return result.rows;
}

export async function createReading(userId, { date, slot, value }) {
  const count = await countReadingsOnDate(userId, date);

  if (count >= DAILY_LIMIT) {
    throw dailyLimitError();
  }

  try {
    const result = await pool.query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)
       RETURNING id, reading_date AS date, slot, value`,
      [userId, date, slot, value],
    );

    return result.rows[0];
  } catch (error) {
    if (error.code === '23505' && error.constraint === 'readings_user_date_slot_unique') {
      throw slotDuplicateError(slot);
    }

    throw error;
  }
}

export async function updateReading(userId, readingId, { date, slot, value }) {
  const existing = await pool.query('SELECT id FROM readings WHERE id = $1 AND user_id = $2', [
    readingId,
    userId,
  ]);

  if (existing.rowCount === 0) {
    throw new HttpError(404, NOT_FOUND_MESSAGE);
  }

  const count = await countReadingsOnDate(userId, date, readingId);

  if (count >= DAILY_LIMIT) {
    throw dailyLimitError();
  }

  try {
    const result = await pool.query(
      `UPDATE readings
       SET reading_date = $1, slot = $2, value = $3
       WHERE id = $4 AND user_id = $5
       RETURNING id, reading_date AS date, slot, value`,
      [date, slot, value, readingId, userId],
    );

    if (result.rowCount === 0) {
      throw new HttpError(404, NOT_FOUND_MESSAGE);
    }

    return result.rows[0];
  } catch (error) {
    if (error.code === '23505' && error.constraint === 'readings_user_date_slot_unique') {
      throw slotDuplicateError(slot);
    }

    throw error;
  }
}

export async function deleteReading(userId, readingId) {
  const result = await pool.query('DELETE FROM readings WHERE id = $1 AND user_id = $2', [
    readingId,
    userId,
  ]);

  if (result.rowCount === 0) {
    throw new HttpError(404, NOT_FOUND_MESSAGE);
  }
}
