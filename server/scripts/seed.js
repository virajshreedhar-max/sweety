import bcrypt from 'bcrypt';
import { config } from '../src/config.js';
import { pool } from '../src/db/pool.js';
import { getToday } from '../src/utils/dates.js';

const DEMO_USER = {
  name: 'Demo User',
  email: 'demo@sweety.dev',
  password: 'demo12345',
};

const BCRYPT_ROUNDS = 10;

function toUtcDate(dateString) {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatDate(date) {
  const year = String(date.getUTCFullYear()).padStart(4, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(dateString, days) {
  const date = toUtcDate(dateString);
  date.setUTCDate(date.getUTCDate() + days);
  return formatDate(date);
}

function buildDemoReadings(today) {
  const [year, month] = today.split('-').map(Number);
  const previousYear = month === 1 ? year - 1 : year;
  const previousMonth = month === 1 ? 12 : month - 1;
  const previousDate = (day) =>
    `${previousYear}-${String(previousMonth).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return [
    // Today: all four slots, so the daily report has data.
    { date: today, slot: 'morning', value: 108 },
    { date: today, slot: 'after_breakfast', value: 142 },
    { date: today, slot: 'after_lunch', value: 126 },
    { date: today, slot: 'after_dinner', value: 118 },

    // The last few days, for the month-to-date report.
    { date: addDays(today, -1), slot: 'morning', value: 102 },
    { date: addDays(today, -1), slot: 'after_dinner', value: 134 },
    { date: addDays(today, -2), slot: 'morning', value: 96 },
    { date: addDays(today, -2), slot: 'after_lunch', value: 151 },
    { date: addDays(today, -3), slot: 'morning', value: 112 },
    { date: addDays(today, -3), slot: 'after_dinner', value: 129 },

    // A few days in the previous month.
    { date: previousDate(2), slot: 'morning', value: 99 },
    { date: previousDate(2), slot: 'after_dinner', value: 147 },
    { date: previousDate(9), slot: 'morning', value: 104 },
    { date: previousDate(9), slot: 'after_lunch', value: 165 },
    { date: previousDate(16), slot: 'morning', value: 94 },
    { date: previousDate(16), slot: 'after_dinner', value: 138 },
    { date: previousDate(23), slot: 'morning', value: 110 },
    { date: previousDate(23), slot: 'after_breakfast', value: 158 },
  ];
}

async function seed() {
  const today = getToday(config.appTimezone);
  const readings = buildDemoReadings(today);
  const passwordHash = await bcrypt.hash(DEMO_USER.password, BCRYPT_ROUNDS);
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // The demo user is an admin, so it can open the Activity page.
    const userResult = await client.query(
      `INSERT INTO users (name, email, password_hash, is_admin)
       VALUES ($1, $2, $3, true)
       ON CONFLICT (email)
       DO UPDATE SET
         name = EXCLUDED.name,
         password_hash = EXCLUDED.password_hash,
         is_admin = true
       RETURNING id`,
      [DEMO_USER.name, DEMO_USER.email, passwordHash],
    );
    const userId = userResult.rows[0].id;

    for (const reading of readings) {
      await client.query(
        `INSERT INTO readings (user_id, reading_date, slot, value)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, reading_date, slot)
         DO UPDATE SET value = EXCLUDED.value`,
        [userId, reading.date, reading.slot, reading.value],
      );
    }

    await client.query('COMMIT');

    console.log(`Seed complete. Demo login: ${DEMO_USER.email} / ${DEMO_USER.password}`);
    console.log(`User ${userId} has ${readings.length} demo readings up to ${today}.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

try {
  await seed();
} catch (error) {
  console.error(`Seed failed: ${error.message}`);
  console.error(
    'Check that PostgreSQL is running and that server/.env has the correct DATABASE_URL.',
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
