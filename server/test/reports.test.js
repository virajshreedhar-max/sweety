import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { pool } from '../src/db/pool.js';

const REPORT_DATE = '2026-10-15';
const FUTURE_DATE = '2999-01-01';

const EMPTY_STATS = { highest: null, lowest: null, average: null, count: 0 };

async function registerAgent(email = 'asha@example.com', name = 'Asha') {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
  });

  expect(response.status).toBe(201);
  return agent;
}

async function addReading(agent, date, slot, value) {
  const response = await agent.post('/api/readings').send({ date, slot, value });
  expect(response.status).toBe(201);
  return response.body.reading;
}

beforeEach(async () => {
  await pool.query('TRUNCATE TABLE users RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await pool.end();
});

describe('reports auth and date checks', () => {
  it('requires a login', async () => {
    const response = await request(app).get('/api/reports').query({ date: REPORT_DATE });

    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: { message: 'Please log in to continue.' } });
  });

  it('requires a date query parameter', async () => {
    const agent = await registerAgent();
    const missing = await agent.get('/api/reports');
    const empty = await agent.get('/api/reports').query({ date: '' });

    for (const response of [missing, empty]) {
      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: { message: 'Please enter a date.', fields: { date: 'Please enter a date.' } },
      });
    }
  });

  it('rejects an invalid date', async () => {
    const agent = await registerAgent();

    for (const date of ['not-a-date', '2026-02-30', '0001-01-15']) {
      const response = await agent.get('/api/reports').query({ date });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: {
          message: 'Please enter a valid date.',
          fields: { date: 'Please enter a valid date.' },
        },
      });
    }
  });

  it('rejects a future date', async () => {
    const agent = await registerAgent();
    const response = await agent.get('/api/reports').query({ date: FUTURE_DATE });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        message: 'Date cannot be in the future.',
        fields: { date: 'Date cannot be in the future.' },
      },
    });
  });
});

describe('GET /api/reports', () => {
  it('returns friendly empty stats and the date ranges when there are no readings', async () => {
    const agent = await registerAgent();
    const response = await agent.get('/api/reports').query({ date: REPORT_DATE });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      report: {
        date: REPORT_DATE,
        daily: { start: '2026-10-15', end: '2026-10-15', ...EMPTY_STATS },
        monthToDate: { start: '2026-10-01', end: '2026-10-15', ...EMPTY_STATS },
        previousMonth: { start: '2026-09-01', end: '2026-09-30', ...EMPTY_STATS },
      },
    });
  });

  it('returns highest, lowest, average and count for each period', async () => {
    const agent = await registerAgent();

    // Outside all three periods.
    await addReading(agent, '2026-08-31', 'morning', 50);
    await addReading(agent, '2026-10-16', 'morning', 500);

    // Previous month: September 2026.
    await addReading(agent, '2026-09-01', 'morning', 200);
    await addReading(agent, '2026-09-30', 'after_dinner', 80);

    // Month to date: 1 to 15 October 2026.
    await addReading(agent, '2026-10-01', 'morning', 90);
    await addReading(agent, '2026-10-15', 'morning', 100);
    await addReading(agent, '2026-10-15', 'after_breakfast', 130);
    await addReading(agent, '2026-10-15', 'after_dinner', 141);

    const response = await agent.get('/api/reports').query({ date: REPORT_DATE });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      report: {
        date: REPORT_DATE,
        daily: {
          start: '2026-10-15',
          end: '2026-10-15',
          highest: 141,
          lowest: 100,
          average: 123.7,
          count: 3,
        },
        monthToDate: {
          start: '2026-10-01',
          end: '2026-10-15',
          highest: 141,
          lowest: 90,
          average: 115.3,
          count: 4,
        },
        previousMonth: {
          start: '2026-09-01',
          end: '2026-09-30',
          highest: 200,
          lowest: 80,
          average: 140,
          count: 2,
        },
      },
    });

    for (const period of Object.values(response.body.report).filter(
      (value) => typeof value === 'object',
    )) {
      expect(typeof period.highest).toBe('number');
      expect(typeof period.lowest).toBe('number');
      expect(typeof period.average).toBe('number');
      expect(typeof period.count).toBe('number');
    }
  });

  it('includes only the logged-in user readings', async () => {
    const asha = await registerAgent('asha@example.com', 'Asha');
    const ravi = await registerAgent('ravi@example.com', 'Ravi');
    await addReading(asha, REPORT_DATE, 'morning', 110);
    await addReading(ravi, REPORT_DATE, 'morning', 300);

    const ashaReport = await asha.get('/api/reports').query({ date: REPORT_DATE });
    const raviReport = await ravi.get('/api/reports').query({ date: REPORT_DATE });

    expect(ashaReport.body.report.daily).toEqual({
      start: REPORT_DATE,
      end: REPORT_DATE,
      highest: 110,
      lowest: 110,
      average: 110,
      count: 1,
    });
    expect(ashaReport.body.report.monthToDate.count).toBe(1);
    expect(raviReport.body.report.daily.highest).toBe(300);
    expect(raviReport.body.report.monthToDate.count).toBe(1);
  });

  it('uses December of the previous year in January', async () => {
    const agent = await registerAgent();
    await addReading(agent, '2025-12-31', 'morning', 150);
    await addReading(agent, '2026-01-02', 'morning', 200);

    const response = await agent.get('/api/reports').query({ date: '2026-01-15' });

    expect(response.status).toBe(200);
    expect(response.body.report.daily).toEqual({
      start: '2026-01-15',
      end: '2026-01-15',
      ...EMPTY_STATS,
    });
    expect(response.body.report.monthToDate).toEqual({
      start: '2026-01-01',
      end: '2026-01-15',
      highest: 200,
      lowest: 200,
      average: 200,
      count: 1,
    });
    expect(response.body.report.previousMonth).toEqual({
      start: '2025-12-01',
      end: '2025-12-31',
      highest: 150,
      lowest: 150,
      average: 150,
      count: 1,
    });
  });

  it('ends February on day 29 in a leap year', async () => {
    const agent = await registerAgent();
    await addReading(agent, '2024-02-29', 'morning', 120);

    const response = await agent.get('/api/reports').query({ date: '2024-03-10' });

    expect(response.status).toBe(200);
    expect(response.body.report.previousMonth).toEqual({
      start: '2024-02-01',
      end: '2024-02-29',
      highest: 120,
      lowest: 120,
      average: 120,
      count: 1,
    });
  });

  it('ends February on day 28 in a non-leap year', async () => {
    const agent = await registerAgent();
    await addReading(agent, '2026-02-28', 'morning', 130);

    const response = await agent.get('/api/reports').query({ date: '2026-03-10' });

    expect(response.status).toBe(200);
    expect(response.body.report.previousMonth).toEqual({
      start: '2026-02-01',
      end: '2026-02-28',
      highest: 130,
      lowest: 130,
      average: 130,
      count: 1,
    });
  });
});
