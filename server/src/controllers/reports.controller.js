import { config } from '../config.js';
import { getReport } from '../services/reports.service.js';
import { getToday, isValidDateString } from '../utils/dates.js';
import { HttpError } from '../utils/http-error.js';

const DATE_REQUIRED_MESSAGE = 'Please enter a date.';
const DATE_INVALID_MESSAGE = 'Please enter a valid date.';
const FUTURE_DATE_MESSAGE = 'Date cannot be in the future.';

function parseReportDate(value) {
  if (value === undefined || value === '') {
    throw new HttpError(400, DATE_REQUIRED_MESSAGE, { date: DATE_REQUIRED_MESSAGE });
  }

  if (typeof value !== 'string' || !isValidDateString(value)) {
    throw new HttpError(400, DATE_INVALID_MESSAGE, { date: DATE_INVALID_MESSAGE });
  }

  // January of year 1 has no previous month to report.
  if (value < '0001-02-01') {
    throw new HttpError(400, DATE_INVALID_MESSAGE, { date: DATE_INVALID_MESSAGE });
  }

  if (value > getToday(config.appTimezone)) {
    throw new HttpError(400, FUTURE_DATE_MESSAGE, { date: FUTURE_DATE_MESSAGE });
  }

  return value;
}

export async function getReports(req, res) {
  const date = parseReportDate(req.query.date);
  const report = await getReport(req.userId, date);

  res.json({ report });
}
