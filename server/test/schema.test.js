import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createPool } from '../src/db/pool.js';

let pool;

async function insertUser({ name = 'Asha', email = 'asha@example.com' } = {}) {
  const result = await pool.query(
    `INSERT INTO users (name, email, password_hash)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [name, email, 'test-password-hash'],
  );

  return result.rows[0].id;
}

function insertReading(userId, overrides = {}) {
  const reading = {
    user_id: userId,
    reading_date: '2026-10-15',
    slot: 'morning',
    value: 110,
    ...overrides,
  };

  return pool.query(
    `INSERT INTO readings (user_id, reading_date, slot, value)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [reading.user_id, reading.reading_date, reading.slot, reading.value],
  );
}

beforeAll(() => {
  pool = createPool(process.env.TEST_DATABASE_URL);
});

beforeEach(async () => {
  await pool.query('TRUNCATE TABLE users RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await pool.end();
});

describe('users table', () => {
  it('stores a user', async () => {
    const userId = await insertUser();

    expect(Number.isInteger(userId)).toBe(true);
  });

  it('rejects a missing or blank name', async () => {
    await expect(
      pool.query('INSERT INTO users (email, password_hash) VALUES ($1, $2)', [
        'a@example.com',
        'hash',
      ]),
    ).rejects.toMatchObject({ code: '23502' });

    await expect(insertUser({ name: '   ' })).rejects.toMatchObject({ code: '23514' });
  });

  it('rejects an email that is not trimmed and lowercase', async () => {
    await expect(insertUser({ email: 'Asha@Example.com' })).rejects.toMatchObject({
      code: '23514',
    });
    await expect(insertUser({ email: ' asha@example.com ' })).rejects.toMatchObject({
      code: '23514',
    });
    await expect(insertUser({ email: '   ' })).rejects.toMatchObject({ code: '23514' });
  });

  it('rejects a duplicate email', async () => {
    await insertUser();

    await expect(insertUser({ name: 'Second', email: 'asha@example.com' })).rejects.toMatchObject({
      code: '23505',
      constraint: 'users_email_unique',
    });
  });

  it('rejects a missing password hash', async () => {
    await expect(
      pool.query('INSERT INTO users (name, email) VALUES ($1, $2)', ['Asha', 'a@example.com']),
    ).rejects.toMatchObject({ code: '23502' });
  });

  it('makes a new user a non-admin by default', async () => {
    const userId = await insertUser();
    const result = await pool.query('SELECT is_admin FROM users WHERE id = $1', [userId]);

    expect(result.rows[0].is_admin).toBe(false);
  });
});

describe('readings table', () => {
  it('stores a reading and returns the date as a YYYY-MM-DD string', async () => {
    const userId = await insertUser();
    const result = await insertReading(userId);

    expect(result.rows[0].reading_date).toBe('2026-10-15');
    expect(result.rows[0].reading_date).not.toBeInstanceOf(Date);
    expect(result.rows[0].value).toBe(110);
  });

  it('accepts the boundary values 40 and 600', async () => {
    const userId = await insertUser();

    await expect(insertReading(userId, { slot: 'morning', value: 40 })).resolves.toBeDefined();
    await expect(
      insertReading(userId, { slot: 'after_dinner', value: 600 }),
    ).resolves.toBeDefined();
  });

  it.each([39, 601, -100])('rejects value %d', async (value) => {
    const userId = await insertUser();

    await expect(insertReading(userId, { value })).rejects.toMatchObject({ code: '23514' });
  });

  it.each([40.5, 'abc', '', null])('rejects value %o', async (value) => {
    const userId = await insertUser();

    await expect(insertReading(userId, { value })).rejects.toThrow();
  });

  it('rejects a missing value, date, slot or user', async () => {
    const userId = await insertUser();

    await expect(
      pool.query('INSERT INTO readings (user_id, reading_date, slot) VALUES ($1, $2, $3)', [
        userId,
        '2026-10-15',
        'morning',
      ]),
    ).rejects.toMatchObject({ code: '23502' });

    await expect(
      pool.query('INSERT INTO readings (user_id, slot, value) VALUES ($1, $2, $3)', [
        userId,
        'morning',
        110,
      ]),
    ).rejects.toMatchObject({ code: '23502' });

    await expect(
      pool.query('INSERT INTO readings (user_id, reading_date, value) VALUES ($1, $2, $3)', [
        userId,
        '2026-10-15',
        110,
      ]),
    ).rejects.toMatchObject({ code: '23502' });

    await expect(
      pool.query('INSERT INTO readings (reading_date, slot, value) VALUES ($1, $2, $3)', [
        '2026-10-15',
        'morning',
        110,
      ]),
    ).rejects.toMatchObject({ code: '23502' });
  });

  it('rejects a slot that is not one of the four slots', async () => {
    const userId = await insertUser();

    await expect(insertReading(userId, { slot: 'bedtime' })).rejects.toMatchObject({
      code: '23514',
    });
  });

  it('rejects a duplicate slot for the same user and date', async () => {
    const userId = await insertUser();
    await insertReading(userId, { slot: 'after_lunch' });

    await expect(insertReading(userId, { slot: 'after_lunch', value: 140 })).rejects.toMatchObject({
      code: '23505',
      constraint: 'readings_user_date_slot_unique',
    });
  });

  it('allows another slot on the same date and the same slot on another date', async () => {
    const userId = await insertUser();
    await insertReading(userId, { slot: 'morning' });

    await expect(insertReading(userId, { slot: 'after_lunch', value: 140 })).resolves.toBeDefined();
    await expect(
      insertReading(userId, { reading_date: '2026-10-16', slot: 'morning', value: 105 }),
    ).resolves.toBeDefined();
  });

  it('allows the same date and slot for another user', async () => {
    const firstUserId = await insertUser({ email: 'first@example.com' });
    const secondUserId = await insertUser({ email: 'second@example.com' });
    await insertReading(firstUserId, { slot: 'morning' });

    await expect(insertReading(secondUserId, { slot: 'morning' })).resolves.toBeDefined();
  });

  it('rejects a reading for a user that does not exist', async () => {
    await expect(insertReading(999999)).rejects.toMatchObject({ code: '23503' });
  });

  it('deletes readings when the user is deleted', async () => {
    const userId = await insertUser();
    await insertReading(userId);
    await insertReading(userId, { slot: 'after_dinner', value: 150 });

    await pool.query('DELETE FROM users WHERE id = $1', [userId]);

    const result = await pool.query('SELECT COUNT(*)::int AS count FROM readings');
    expect(result.rows[0].count).toBe(0);
  });
});

describe('sessions table', () => {
  function insertSession(userId, overrides = {}) {
    const session = {
      user_id: userId,
      token_id: 'token-1',
      expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      ...overrides,
    };

    return pool.query(
      `INSERT INTO sessions (user_id, token_id, expires_at)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [session.user_id, session.token_id, session.expires_at],
    );
  }

  it('stores a session with default timestamps and no revoke time', async () => {
    const userId = await insertUser();
    const result = await insertSession(userId);
    const session = result.rows[0];

    expect(Number.isInteger(session.id)).toBe(true);
    expect(session.created_at).toBeInstanceOf(Date);
    expect(session.last_seen_at).toBeInstanceOf(Date);
    expect(session.revoked_at).toBeNull();
  });

  it('rejects a duplicate token id', async () => {
    const userId = await insertUser();
    await insertSession(userId);

    await expect(
      insertSession(userId, { user_id: userId, token_id: 'token-1' }),
    ).rejects.toMatchObject({ code: '23505', constraint: 'sessions_token_id_unique' });
  });

  it('rejects a session without a user, token id or expiry', async () => {
    const userId = await insertUser();

    await expect(
      pool.query('INSERT INTO sessions (user_id, expires_at) VALUES ($1, now())', [userId]),
    ).rejects.toMatchObject({ code: '23502' });

    await expect(
      pool.query('INSERT INTO sessions (user_id, token_id) VALUES ($1, $2)', [userId, 'token-2']),
    ).rejects.toMatchObject({ code: '23502' });

    await expect(insertSession(999999)).rejects.toMatchObject({ code: '23503' });
  });

  it('deletes sessions when the user is deleted', async () => {
    const userId = await insertUser();
    await insertSession(userId);

    await pool.query('DELETE FROM users WHERE id = $1', [userId]);

    const result = await pool.query('SELECT COUNT(*)::int AS count FROM sessions');
    expect(result.rows[0].count).toBe(0);
  });
});
