import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { ONLINE_WINDOW_SECONDS } from '../src/services/activity.service.js';

const DEMO_PASSWORD = 'password123';

async function registerAgent(name, email) {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/auth/register')
    .send({ name, email, password: DEMO_PASSWORD });

  expect(response.status).toBe(201);
  return agent;
}

async function makeAdmin(email) {
  await pool.query('UPDATE users SET is_admin = true WHERE email = $1', [email]);
}

async function getSessionId(email) {
  const result = await pool.query(
    `SELECT s.id
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE u.email = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
    [email],
  );

  return result.rows[0]?.id;
}

async function registerAdmin() {
  const admin = await registerAgent('Admin', 'admin@example.com');
  await makeAdmin('admin@example.com');
  return admin;
}

beforeEach(async () => {
  await pool.query('TRUNCATE TABLE users RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await pool.end();
});

describe('admin access', () => {
  it('requires a login', async () => {
    const activity = await request(app).get('/api/admin/activity');
    const endSession = await request(app).delete('/api/admin/sessions/1');

    for (const response of [activity, endSession]) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: { message: 'Please log in to continue.' } });
    }
  });

  it('rejects a user who is not an admin', async () => {
    const agent = await registerAgent('Asha', 'asha@example.com');

    const activity = await agent.get('/api/admin/activity');
    const endSession = await agent.delete('/api/admin/sessions/1');

    for (const response of [activity, endSession]) {
      expect(response.status).toBe(403);
      expect(response.body).toEqual({ error: { message: 'Only an admin can open this page.' } });
    }
  });
});

describe('GET /api/admin/activity', () => {
  it('lists active sessions with emails and marks who is online', async () => {
    const admin = await registerAdmin();
    await registerAgent('Asha', 'asha@example.com');

    const response = await admin.get('/api/admin/activity');

    expect(response.status).toBe(200);
    expect(response.body.onlineCount).toBe(2);
    expect(response.body.onlineWindowSeconds).toBe(ONLINE_WINDOW_SECONDS);
    expect(response.body.sessions).toHaveLength(2);
    expect(response.body.sessions.map((session) => session.email).sort()).toEqual([
      'admin@example.com',
      'asha@example.com',
    ]);

    for (const session of response.body.sessions) {
      expect(session.online).toBe(true);
      expect(typeof session.loginAt).toBe('string');
      expect(typeof session.lastSeenAt).toBe('string');
      expect(Number.isInteger(session.id)).toBe(true);
    }

    const adminSession = response.body.sessions.find(
      (session) => session.email === 'admin@example.com',
    );
    const ashaSession = response.body.sessions.find(
      (session) => session.email === 'asha@example.com',
    );
    expect(adminSession.current).toBe(true);
    expect(ashaSession.current).toBe(false);
  });

  it('shows a session as away after the online window passes', async () => {
    const admin = await registerAdmin();
    await registerAgent('Asha', 'asha@example.com');
    await pool.query(
      `UPDATE sessions
       SET last_seen_at = now() - interval '5 minutes'
       WHERE user_id = (SELECT id FROM users WHERE email = 'asha@example.com')`,
    );

    const response = await admin.get('/api/admin/activity');

    expect(response.status).toBe(200);
    expect(response.body.onlineCount).toBe(1);
    expect(response.body.sessions).toHaveLength(2);

    const ashaSession = response.body.sessions.find(
      (session) => session.email === 'asha@example.com',
    );
    expect(ashaSession.online).toBe(false);
  });

  it('keeps a user online after a fresh request', async () => {
    const admin = await registerAdmin();
    const asha = await registerAgent('Asha', 'asha@example.com');
    await pool.query(
      `UPDATE sessions
       SET last_seen_at = now() - interval '5 minutes'
       WHERE user_id = (SELECT id FROM users WHERE email = 'asha@example.com')`,
    );

    await asha.get('/api/readings');
    const response = await admin.get('/api/admin/activity');

    expect(response.body.onlineCount).toBe(2);
    expect(
      response.body.sessions.find((session) => session.email === 'asha@example.com').online,
    ).toBe(true);
  });

  it('hides logged-out and expired sessions', async () => {
    const admin = await registerAdmin();
    const asha = await registerAgent('Asha', 'asha@example.com');
    await registerAgent('Ravi', 'ravi@example.com');

    await asha.post('/api/auth/logout');
    await pool.query(
      `UPDATE sessions
       SET expires_at = now() - interval '1 minute'
       WHERE user_id = (SELECT id FROM users WHERE email = 'ravi@example.com')`,
    );

    const response = await admin.get('/api/admin/activity');

    expect(response.status).toBe(200);
    expect(response.body.onlineCount).toBe(1);
    expect(response.body.sessions.map((session) => session.email)).toEqual(['admin@example.com']);
  });
});

describe('DELETE /api/admin/sessions/:id', () => {
  it('ends another user session and blocks its cookie', async () => {
    const admin = await registerAdmin();
    const asha = await registerAgent('Asha', 'asha@example.com');
    const sessionId = await getSessionId('asha@example.com');

    const response = await admin.delete(`/api/admin/sessions/${sessionId}`);

    expect(response.status).toBe(204);

    const readings = await asha.get('/api/readings');
    expect(readings.status).toBe(401);
    expect(readings.body).toEqual({ error: { message: 'Please log in to continue.' } });

    const activity = await admin.get('/api/admin/activity');
    expect(activity.body.sessions.map((session) => session.email)).toEqual(['admin@example.com']);
    expect(activity.body.onlineCount).toBe(1);
  });

  it('rejects ending the admin own session', async () => {
    const admin = await registerAdmin();
    const sessionId = await getSessionId('admin@example.com');

    const response = await admin.delete(`/api/admin/sessions/${sessionId}`);

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: { message: 'Use Log out to end your own session.' } });

    const me = await admin.get('/api/auth/me');
    expect(me.status).toBe(200);
  });

  it('returns 404 for a missing session and 400 for a bad id', async () => {
    const admin = await registerAdmin();

    const missing = await admin.delete('/api/admin/sessions/999999');
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: { message: 'Session not found.' } });

    for (const id of ['abc', '1.5', '0']) {
      const badId = await admin.delete(`/api/admin/sessions/${id}`);
      expect(badId.status).toBe(400);
      expect(badId.body).toEqual({
        error: { message: 'Session id must be a positive whole number.' },
      });
    }
  });
});
