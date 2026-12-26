import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/db/pool.js';
import { getToday } from '../src/utils/dates.js';

const PAST_DATE = '2020-01-02';
const NEXT_DATE = '2020-01-03';
const FUTURE_DATE = '2999-01-01';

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

function addReading(agent, overrides = {}) {
  return agent.post('/api/readings').send({
    date: PAST_DATE,
    slot: 'morning',
    value: 110,
    ...overrides,
  });
}

beforeEach(async () => {
  await pool.query('TRUNCATE TABLE users RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await pool.end();
});

describe('readings auth', () => {
  it('requires a login for every readings endpoint', async () => {
    const validBody = { date: PAST_DATE, slot: 'morning', value: 110 };
    const responses = [
      await request(app).get('/api/readings'),
      await request(app).post('/api/readings').send(validBody),
      await request(app).put('/api/readings/1').send(validBody),
      await request(app).delete('/api/readings/1'),
    ];

    for (const response of responses) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: { message: 'Please log in to continue.' } });
    }
  });
});

describe('GET /api/readings and POST /api/readings', () => {
  it('starts with an empty list', async () => {
    const agent = await registerAgent();
    const response = await agent.get('/api/readings');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ readings: [] });
  });

  it('adds a reading for today and returns it as a date string', async () => {
    const agent = await registerAgent();
    const today = getToday(config.appTimezone);
    const response = await addReading(agent, { date: today, value: 600 });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      reading: { id: expect.any(Number), date: today, slot: 'morning', value: 600 },
    });

    const list = await agent.get('/api/readings').query({ date: today });
    expect(list.status).toBe(200);
    expect(list.body.readings).toEqual([response.body.reading]);
    expect(typeof list.body.readings[0].date).toBe('string');
    expect(typeof list.body.readings[0].value).toBe('number');
  });

  it('accepts the boundary values 40 and 600', async () => {
    const agent = await registerAgent();
    const low = await addReading(agent, { slot: 'morning', value: 40 });
    const high = await addReading(agent, { slot: 'after_dinner', value: 600 });

    expect(low.status).toBe(201);
    expect(high.status).toBe(201);
  });

  const invalidValueCases = [
    {
      label: 'a missing value',
      reading: { date: PAST_DATE, slot: 'morning' },
      message: 'Please enter a glucose value.',
    },
    {
      label: 'a text value',
      reading: { date: PAST_DATE, slot: 'morning', value: 'abc' },
      message: 'Please enter a glucose value.',
    },
    {
      label: 'an empty text value',
      reading: { date: PAST_DATE, slot: 'morning', value: '' },
      message: 'Please enter a glucose value.',
    },
    {
      label: 'a numeric string value',
      reading: { date: PAST_DATE, slot: 'morning', value: '110' },
      message: 'Please enter a glucose value.',
    },
    {
      label: 'value 39',
      reading: { date: PAST_DATE, slot: 'morning', value: 39 },
      message: 'Value must be between 40 and 600 mg/dl.',
    },
    {
      label: 'value 601',
      reading: { date: PAST_DATE, slot: 'morning', value: 601 },
      message: 'Value must be between 40 and 600 mg/dl.',
    },
    {
      label: 'a decimal value',
      reading: { date: PAST_DATE, slot: 'morning', value: 40.5 },
      message: 'Value must be between 40 and 600 mg/dl.',
    },
  ];

  for (const { label, reading, message } of invalidValueCases) {
    it(`rejects ${label}`, async () => {
      const agent = await registerAgent();
      const response = await agent.post('/api/readings').send(reading);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ error: { message, fields: { value: message } } });

      const list = await agent.get('/api/readings');
      expect(list.body.readings).toEqual([]);
    });
  }

  it('rejects a missing date', async () => {
    const agent = await registerAgent();
    const response = await agent.post('/api/readings').send({ slot: 'morning', value: 110 });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: { message: 'Please enter a date.', fields: { date: 'Please enter a date.' } },
    });
  });

  it('rejects an impossible date', async () => {
    const agent = await registerAgent();
    const response = await addReading(agent, { date: '2026-02-30' });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        message: 'Please enter a valid date.',
        fields: { date: 'Please enter a valid date.' },
      },
    });
  });

  it('rejects a future date', async () => {
    const agent = await registerAgent();
    const response = await addReading(agent, { date: FUTURE_DATE });

    expect(response.status).toBe(400);
    expect(response.body).toEqual({
      error: {
        message: 'Date cannot be in the future.',
        fields: { date: 'Date cannot be in the future.' },
      },
    });
  });

  it('rejects a missing or unknown slot', async () => {
    const agent = await registerAgent();
    const missingSlot = await agent.post('/api/readings').send({ date: PAST_DATE, value: 110 });
    const unknownSlot = await addReading(agent, { slot: 'bedtime' });

    for (const response of [missingSlot, unknownSlot]) {
      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: {
          message: 'Please choose a valid slot.',
          fields: { slot: 'Please choose a valid slot.' },
        },
      });
    }
  });

  const duplicateCases = [
    ['morning', 'You already have a Morning reading for this date.'],
    ['after_breakfast', 'You already have an After breakfast reading for this date.'],
    ['after_lunch', 'You already have an After lunch reading for this date.'],
    ['after_dinner', 'You already have an After dinner reading for this date.'],
  ];

  for (const [slot, message] of duplicateCases) {
    it(`rejects a duplicate ${slot} reading with the slot name`, async () => {
      const agent = await registerAgent();
      await addReading(agent, { slot });
      const response = await addReading(agent, { slot, value: 140 });

      expect(response.status).toBe(409);
      expect(response.body).toEqual({ error: { message, fields: { slot: message } } });
    });
  }

  it('rejects a fifth reading with the daily limit message before the duplicate message', async () => {
    const agent = await registerAgent();

    for (const slot of ['morning', 'after_breakfast', 'after_lunch', 'after_dinner']) {
      const response = await addReading(agent, { slot });
      expect(response.status).toBe(201);
    }

    const response = await addReading(agent, { slot: 'morning', value: 150 });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: { message: 'You can add only 4 readings per day.' } });

    const list = await agent.get('/api/readings').query({ date: PAST_DATE });
    expect(list.body.readings).toHaveLength(4);
  });

  it('returns readings in slot order for one day', async () => {
    const agent = await registerAgent();

    for (const slot of ['after_dinner', 'morning', 'after_lunch', 'after_breakfast']) {
      await addReading(agent, { slot });
    }

    const response = await agent.get('/api/readings').query({ date: PAST_DATE });

    expect(response.status).toBe(200);
    expect(response.body.readings.map((reading) => reading.slot)).toEqual([
      'morning',
      'after_breakfast',
      'after_lunch',
      'after_dinner',
    ]);
  });

  it('lists the newest date first when no date filter is given', async () => {
    const agent = await registerAgent();
    await addReading(agent, { date: PAST_DATE, slot: 'morning' });
    await addReading(agent, { date: NEXT_DATE, slot: 'after_dinner' });
    await addReading(agent, { date: NEXT_DATE, slot: 'morning' });

    const response = await agent.get('/api/readings');

    expect(response.status).toBe(200);
    expect(response.body.readings.map((reading) => `${reading.date} ${reading.slot}`)).toEqual([
      `${NEXT_DATE} morning`,
      `${NEXT_DATE} after_dinner`,
      `${PAST_DATE} morning`,
    ]);
  });

  it('filters readings by date', async () => {
    const agent = await registerAgent();
    await addReading(agent, { date: PAST_DATE });
    await addReading(agent, { date: NEXT_DATE });

    const response = await agent.get('/api/readings').query({ date: NEXT_DATE });

    expect(response.status).toBe(200);
    expect(response.body.readings).toHaveLength(1);
    expect(response.body.readings[0].date).toBe(NEXT_DATE);
  });

  it('rejects an invalid date filter', async () => {
    const agent = await registerAgent();

    for (const date of ['not-a-date', '2026-02-30']) {
      const response = await agent.get('/api/readings').query({ date });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: {
          message: 'Please enter a valid date.',
          fields: { date: 'Please enter a valid date.' },
        },
      });
    }
  });

  it('accepts a future date filter and returns no readings', async () => {
    const agent = await registerAgent();
    const response = await agent.get('/api/readings').query({ date: FUTURE_DATE });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ readings: [] });
  });

  it('shows only own readings and hides other users readings', async () => {
    const asha = await registerAgent('asha@example.com', 'Asha');
    const ravi = await registerAgent('ravi@example.com', 'Ravi');
    const ashaReading = await addReading(asha, { value: 110 });
    const raviReading = await addReading(ravi, { value: 220 });

    const ashaList = await asha.get('/api/readings');
    const raviList = await ravi.get('/api/readings');
    expect(ashaList.body.readings).toEqual([ashaReading.body.reading]);
    expect(raviList.body.readings).toEqual([raviReading.body.reading]);

    const otherEdit = await ravi
      .put(`/api/readings/${ashaReading.body.reading.id}`)
      .send({ date: PAST_DATE, slot: 'morning', value: 300 });
    const otherDelete = await ravi.delete(`/api/readings/${ashaReading.body.reading.id}`);

    expect(otherEdit.status).toBe(404);
    expect(otherEdit.body).toEqual({ error: { message: 'Reading not found.' } });
    expect(otherDelete.status).toBe(404);
    expect(otherDelete.body).toEqual({ error: { message: 'Reading not found.' } });

    const ashaListAfter = await asha.get('/api/readings');
    expect(ashaListAfter.body.readings).toEqual([ashaReading.body.reading]);
  });
});

describe('PUT /api/readings/:id', () => {
  it('edits its own reading', async () => {
    const agent = await registerAgent();
    const created = await addReading(agent, { slot: 'morning', value: 110 });
    const id = created.body.reading.id;

    const response = await agent
      .put(`/api/readings/${id}`)
      .send({ date: NEXT_DATE, slot: 'after_lunch', value: 140 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      reading: { id, date: NEXT_DATE, slot: 'after_lunch', value: 140 },
    });

    const list = await agent.get('/api/readings').query({ date: NEXT_DATE });
    expect(list.body.readings).toEqual([response.body.reading]);
  });

  it('does not clash with itself when the date and slot stay the same', async () => {
    const agent = await registerAgent();
    const created = await addReading(agent, { slot: 'after_breakfast', value: 110 });
    const id = created.body.reading.id;

    const response = await agent
      .put(`/api/readings/${id}`)
      .send({ date: PAST_DATE, slot: 'after_breakfast', value: 120 });

    expect(response.status).toBe(200);
    expect(response.body.reading.value).toBe(120);
  });

  it('rejects a move to a slot already used on that date', async () => {
    const agent = await registerAgent();
    const morning = await addReading(agent, { slot: 'morning' });
    await addReading(agent, { slot: 'after_lunch' });

    const response = await agent
      .put(`/api/readings/${morning.body.reading.id}`)
      .send({ date: PAST_DATE, slot: 'after_lunch', value: 140 });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        message: 'You already have an After lunch reading for this date.',
        fields: { slot: 'You already have an After lunch reading for this date.' },
      },
    });

    const list = await agent.get('/api/readings').query({ date: PAST_DATE });
    expect(list.body.readings.find((reading) => reading.id === morning.body.reading.id)).toEqual(
      morning.body.reading,
    );
  });

  it('rejects a move to a day that already has four readings', async () => {
    const agent = await registerAgent();

    for (const slot of ['morning', 'after_breakfast', 'after_lunch', 'after_dinner']) {
      await addReading(agent, { date: NEXT_DATE, slot });
    }

    const otherDay = await addReading(agent, { date: PAST_DATE, slot: 'morning' });
    const response = await agent
      .put(`/api/readings/${otherDay.body.reading.id}`)
      .send({ date: NEXT_DATE, slot: 'morning', value: 130 });

    expect(response.status).toBe(409);
    expect(response.body).toEqual({ error: { message: 'You can add only 4 readings per day.' } });
  });

  it('validates the fields and the future date on edit', async () => {
    const agent = await registerAgent();
    const created = await addReading(agent);
    const id = created.body.reading.id;

    const future = await agent
      .put(`/api/readings/${id}`)
      .send({ date: FUTURE_DATE, slot: 'morning', value: 110 });
    expect(future.status).toBe(400);
    expect(future.body).toEqual({
      error: {
        message: 'Date cannot be in the future.',
        fields: { date: 'Date cannot be in the future.' },
      },
    });

    const badValue = await agent
      .put(`/api/readings/${id}`)
      .send({ date: PAST_DATE, slot: 'morning', value: 601 });
    expect(badValue.status).toBe(400);
    expect(badValue.body).toEqual({
      error: {
        message: 'Value must be between 40 and 600 mg/dl.',
        fields: { value: 'Value must be between 40 and 600 mg/dl.' },
      },
    });

    const list = await agent.get('/api/readings');
    expect(list.body.readings).toEqual([created.body.reading]);
  });

  it('returns 404 for a reading that does not exist', async () => {
    const agent = await registerAgent();
    const response = await agent
      .put('/api/readings/999999')
      .send({ date: PAST_DATE, slot: 'morning', value: 110 });

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: { message: 'Reading not found.' } });
  });

  it('returns 400 for a non-numeric reading id', async () => {
    const agent = await registerAgent();

    for (const id of ['abc', '1.5', '0']) {
      const response = await agent
        .put(`/api/readings/${id}`)
        .send({ date: PAST_DATE, slot: 'morning', value: 110 });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: { message: 'Reading id must be a positive whole number.' },
      });
    }
  });
});

describe('DELETE /api/readings/:id', () => {
  it('deletes its own reading', async () => {
    const agent = await registerAgent();
    const created = await addReading(agent);

    const response = await agent.delete(`/api/readings/${created.body.reading.id}`);

    expect(response.status).toBe(204);
    const list = await agent.get('/api/readings');
    expect(list.body.readings).toEqual([]);
  });

  it('returns 404 for a missing reading and 400 for a bad id', async () => {
    const agent = await registerAgent();
    const missing = await agent.delete('/api/readings/999999');
    const badId = await agent.delete('/api/readings/abc');

    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: { message: 'Reading not found.' } });
    expect(badId.status).toBe(400);
    expect(badId.body).toEqual({
      error: { message: 'Reading id must be a positive whole number.' },
    });
  });
});
