import { z } from 'zod';
import { config } from '../config.js';
import {
  createReading,
  deleteReading,
  listReadings,
  updateReading,
} from '../services/readings.service.js';
import { getToday, isValidDateString } from '../utils/dates.js';
import { HttpError } from '../utils/http-error.js';
import { SLOTS } from '../utils/slots.js';
import { parseWithSchema } from '../utils/validate.js';

const VALUE_MESSAGE = 'Value must be between 40 and 600 mg/dl.';
const VALUE_REQUIRED_MESSAGE = 'Please enter a glucose value.';
const DATE_REQUIRED_MESSAGE = 'Please enter a date.';
const DATE_INVALID_MESSAGE = 'Please enter a valid date.';
const FUTURE_DATE_MESSAGE = 'Date cannot be in the future.';

const readingBodySchema = z.object({
  date: z.string({ error: DATE_REQUIRED_MESSAGE }).trim().min(1, DATE_REQUIRED_MESSAGE),
  slot: z.enum(SLOTS, { error: 'Please choose a valid slot.' }),
  value: z
    .number({ error: VALUE_REQUIRED_MESSAGE })
    .int(VALUE_MESSAGE)
    .min(40, VALUE_MESSAGE)
    .max(600, VALUE_MESSAGE),
});

function parseReadingBody(body) {
  const data = parseWithSchema(readingBodySchema, body);

  if (!isValidDateString(data.date)) {
    throw new HttpError(400, DATE_INVALID_MESSAGE, { date: DATE_INVALID_MESSAGE });
  }

  if (data.date > getToday(config.appTimezone)) {
    throw new HttpError(400, FUTURE_DATE_MESSAGE, { date: FUTURE_DATE_MESSAGE });
  }

  return data;
}

function parseDateFilter(value) {
  if (typeof value !== 'string' || !isValidDateString(value)) {
    throw new HttpError(400, DATE_INVALID_MESSAGE, { date: DATE_INVALID_MESSAGE });
  }

  return value;
}

function parseReadingId(value) {
  const id = Number(value);

  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id)) {
    throw new HttpError(400, 'Reading id must be a positive whole number.');
  }

  return id;
}

export async function getReadings(req, res) {
  const date = req.query.date === undefined ? undefined : parseDateFilter(req.query.date);
  const readings = await listReadings(req.userId, date);

  res.json({ readings });
}

export async function addReading(req, res) {
  const data = parseReadingBody(req.body);
  const reading = await createReading(req.userId, data);

  res.status(201).json({ reading });
}

export async function editReading(req, res) {
  const readingId = parseReadingId(req.params.id);
  const data = parseReadingBody(req.body);
  const reading = await updateReading(req.userId, readingId, data);

  res.json({ reading });
}

export async function removeReading(req, res) {
  const readingId = parseReadingId(req.params.id);
  await deleteReading(req.userId, readingId);

  res.status(204).end();
}
