import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db/pool.js';
import { getToday } from '../src/utils/dates.js';

const validUser = {
  name: 'Asha',
  email: 'asha@example.com',
  password: 'password123',
};

function getSetCookie(response) {
  return response.headers['set-cookie']?.[0] ?? '';
}

async function registerUser(overrides = {}) {
  return request(app)
    .post('/api/auth/register')
    .send({ ...validUser, ...overrides });
}

beforeEach(async () => {
  await pool.query('TRUNCATE TABLE users RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await pool.end();
});

describe('POST /api/auth/register', () => {
  it('creates a user, logs them in and returns the user and today', async () => {
    const agent = request.agent(app);
    const response = await agent.post('/api/auth/register').send({
      name: '  Asha  ',
      email: '  ASHA@Example.COM  ',
      password: 'password123',
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      user: { id: expect.any(Number), name: 'Asha', email: 'asha@example.com', isAdmin: false },
      today: getToday(config.appTimezone),
    });
    expect(response.body.user).not.toHaveProperty('password');
    expect(response.body.user).not.toHaveProperty('password_hash');

    const setCookie = getSetCookie(response);
    expect(setCookie).toMatch(/^sweety_token=/);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/');
    expect(setCookie).toContain('Max-Age=604800');

    const meResponse = await agent.get('/api/auth/me');
    expect(meResponse.status).toBe(200);
    expect(meResponse.body.user).toEqual(response.body.user);
    expect(meResponse.body.today).toBe(getToday(config.appTimezone));
  });

  it('stores the password as a bcrypt hash', async () => {
    const response = await registerUser();
    const result = await pool.query('SELECT password_hash FROM users WHERE id = $1', [
      response.body.user.id,
    ]);

    expect(result.rows[0].password_hash).not.toBe(validUser.password);
    await expect(bcrypt.compare(validUser.password, result.rows[0].password_hash)).resolves.toBe(
      true,
    );
  });

  it('accepts passwords of 8 and 72 characters', async () => {
    const eightCharacters = await registerUser({
      email: 'eight@example.com',
      password: 'a'.repeat(8),
    });
    const seventyTwoCharacters = await registerUser({
      email: 'long@example.com',
      password: 'a'.repeat(72),
    });

    expect(eightCharacters.status).toBe(201);
    expect(seventyTwoCharacters.status).toBe(201);
  });

  it('reports every missing field', async () => {
    const response = await request(app).post('/api/auth/register').send({});

    expect(response.status).toBe(400);
    expect(response.body.error.fields).toEqual({
      name: 'Please enter your name.',
      email: 'Please enter your email.',
      password: 'Password must be between 8 and 72 characters.',
    });
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  const invalidCases = [
    {
      label: 'a missing name',
      body: { email: validUser.email, password: validUser.password },
      field: 'name',
      message: 'Please enter your name.',
    },
    {
      label: 'a blank name',
      body: { name: '   ', email: validUser.email, password: validUser.password },
      field: 'name',
      message: 'Please enter your name.',
    },
    {
      label: 'an invalid email',
      body: { name: validUser.name, email: 'not-an-email', password: validUser.password },
      field: 'email',
      message: 'Please enter a valid email address.',
    },
    {
      label: 'a whitespace email',
      body: { name: validUser.name, email: '   ', password: validUser.password },
      field: 'email',
      message: 'Please enter your email.',
    },
    {
      label: 'a 7 character password',
      body: { name: validUser.name, email: validUser.email, password: 'a'.repeat(7) },
      field: 'password',
      message: 'Password must be between 8 and 72 characters.',
    },
    {
      label: 'a 73 character password',
      body: { name: validUser.name, email: validUser.email, password: 'a'.repeat(73) },
      field: 'password',
      message: 'Password must be between 8 and 72 characters.',
    },
  ];

  for (const { label, body, field, message } of invalidCases) {
    it(`rejects ${label}`, async () => {
      const response = await request(app).post('/api/auth/register').send(body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: { message, fields: { [field]: message } },
      });
      expect(response.headers['set-cookie']).toBeUndefined();
    });
  }

  it('rejects a duplicate email and keeps one user', async () => {
    await registerUser();
    const response = await request(app)
      .post('/api/auth/register')
      .send({ ...validUser, name: 'Another Asha', email: '  ASHA@example.com ' });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        message: 'An account with this email already exists.',
        fields: { email: 'An account with this email already exists.' },
      },
    });
    expect(response.headers['set-cookie']).toBeUndefined();

    const result = await pool.query('SELECT COUNT(*)::int AS count FROM users');
    expect(result.rows[0].count).toBe(1);
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with a normalized email and starts a session', async () => {
    await registerUser();
    const agent = request.agent(app);
    const response = await agent
      .post('/api/auth/login')
      .send({ email: '  ASHA@Example.com ', password: validUser.password });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      user: {
        id: expect.any(Number),
        name: validUser.name,
        email: validUser.email,
        isAdmin: false,
      },
      today: getToday(config.appTimezone),
    });
    expect(getSetCookie(response)).toContain('sweety_token=');

    const meResponse = await agent.get('/api/auth/me');
    expect(meResponse.status).toBe(200);
    expect(meResponse.body.user).toEqual(response.body.user);
  });

  it('gives the same error for a wrong email and a wrong password', async () => {
    await registerUser();
    const wrongEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: validUser.password });
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email, password: 'wrong-password' });
    const invalidEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: validUser.password });

    for (const response of [wrongEmail, wrongPassword, invalidEmail]) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: { message: 'Invalid email or password.' } });
      expect(response.headers['set-cookie']).toBeUndefined();
    }

    expect(wrongEmail.body).toEqual(wrongPassword.body);
  });

  it('requires an email and a password', async () => {
    const missingEmail = await request(app)
      .post('/api/auth/login')
      .send({ password: validUser.password });
    const missingPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: validUser.email });

    expect(missingEmail.status).toBe(400);
    expect(missingEmail.body).toEqual({
      error: { message: 'Please enter your email.', fields: { email: 'Please enter your email.' } },
    });
    expect(missingPassword.status).toBe(400);
    expect(missingPassword.body).toEqual({
      error: {
        message: 'Please enter your password.',
        fields: { password: 'Please enter your password.' },
      },
    });
  });
});

describe('GET /api/auth/me', () => {
  it('returns 401 without a valid cookie', async () => {
    const noCookie = await request(app).get('/api/auth/me');
    const badCookie = await request(app)
      .get('/api/auth/me')
      .set('Cookie', 'sweety_token=not-a-real-token');

    for (const response of [noCookie, badCookie]) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: { message: 'Please log in to continue.' } });
    }
  });

  it('returns 401 for an expired token', async () => {
    const expiredToken = jwt.sign({ sub: '1' }, config.jwtSecret, { expiresIn: -1 });
    const response = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `sweety_token=${expiredToken}`);

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: { message: 'Please log in to continue.' } });
  });

  it('returns 401 for a token that does not match a login session', async () => {
    await registerUser();
    const noSessionId = jwt.sign({ sub: '1' }, config.jwtSecret, { expiresIn: '1h' });
    const unknownSession = jwt.sign({ sub: '1', jti: 'no-such-session' }, config.jwtSecret, {
      expiresIn: '1h',
    });

    for (const token of [noSessionId, unknownSession]) {
      const response = await request(app)
        .get('/api/auth/me')
        .set('Cookie', `sweety_token=${token}`);

      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: { message: 'Please log in to continue.' } });
    }
  });
});

describe('POST /api/auth/logout', () => {
  it('clears the cookie and logs the user out', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send(validUser);

    const response = await agent.post('/api/auth/logout');
    const setCookie = getSetCookie(response);

    expect(response.status).toBe(204);
    expect(setCookie).toMatch(/^sweety_token=;/);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/');

    const meResponse = await agent.get('/api/auth/me');
    expect(meResponse.status).toBe(401);
    expect(meResponse.body).toEqual({ error: { message: 'Please log in to continue.' } });
  });

  it('revokes the database session so the old cookie stops working', async () => {
    const agent = request.agent(app);
    const registerResponse = await agent.post('/api/auth/register').send(validUser);
    const cookie = getSetCookie(registerResponse).split(';')[0];

    const logoutResponse = await agent.post('/api/auth/logout');
    expect(logoutResponse.status).toBe(204);

    const activeSessions = await pool.query(
      'SELECT COUNT(*)::int AS count FROM sessions WHERE revoked_at IS NULL',
    );
    expect(activeSessions.rows[0].count).toBe(0);

    const reuseResponse = await request(app).get('/api/auth/me').set('Cookie', cookie);
    expect(reuseResponse.status).toBe(401);
    expect(reuseResponse.body).toEqual({ error: { message: 'Please log in to continue.' } });
  });
});

describe('error responses', () => {
  it('returns the error shape for bad JSON', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');

    expect(response.status).toBe(400);
    expect(response.body).toEqual({ error: { message: 'Invalid JSON body.' } });
  });

  it('returns the error shape for an unknown route', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: { message: 'Not found.' } });
  });
});
