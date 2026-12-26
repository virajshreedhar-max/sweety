import { pool } from '../db/pool.js';
import { getReportRanges } from '../utils/dates.js';

const REPORT_STATS_SQL = `
  SELECT
    COUNT(*) FILTER (WHERE reading_date BETWEEN $2::date AND $3::date)::int AS previous_month_count,
    MAX(value) FILTER (WHERE reading_date BETWEEN $2::date AND $3::date) AS previous_month_highest,
    MIN(value) FILTER (WHERE reading_date BETWEEN $2::date AND $3::date) AS previous_month_lowest,
    ROUND(AVG(value) FILTER (WHERE reading_date BETWEEN $2::date AND $3::date), 1)::float8 AS previous_month_average,
    COUNT(*) FILTER (WHERE reading_date BETWEEN $4::date AND $5::date)::int AS month_to_date_count,
    MAX(value) FILTER (WHERE reading_date BETWEEN $4::date AND $5::date) AS month_to_date_highest,
    MIN(value) FILTER (WHERE reading_date BETWEEN $4::date AND $5::date) AS month_to_date_lowest,
    ROUND(AVG(value) FILTER (WHERE reading_date BETWEEN $4::date AND $5::date), 1)::float8 AS month_to_date_average,
    COUNT(*) FILTER (WHERE reading_date BETWEEN $6::date AND $7::date)::int AS daily_count,
    MAX(value) FILTER (WHERE reading_date BETWEEN $6::date AND $7::date) AS daily_highest,
    MIN(value) FILTER (WHERE reading_date BETWEEN $6::date AND $7::date) AS daily_lowest,
    ROUND(AVG(value) FILTER (WHERE reading_date BETWEEN $6::date AND $7::date), 1)::float8 AS daily_average
  FROM readings
  WHERE user_id = $1 AND reading_date BETWEEN $8::date AND $9::date
`;

function buildPeriod(range, row, prefix) {
  return {
    start: range.start,
    end: range.end,
    highest: row[`${prefix}_highest`],
    lowest: row[`${prefix}_lowest`],
    average: row[`${prefix}_average`],
    count: row[`${prefix}_count`],
  };
}

function earliest(dates) {
  return dates.reduce((first, value) => (value < first ? value : first));
}

function latest(dates) {
  return dates.reduce((last, value) => (value > last ? value : last));
}

export async function getReport(userId, dateString) {
  const ranges = getReportRanges(dateString);
  const { daily, monthToDate, previousMonth } = ranges;

  const starts = [daily.start, monthToDate.start, previousMonth.start];
  const ends = [daily.end, monthToDate.end, previousMonth.end];

  const result = await pool.query(REPORT_STATS_SQL, [
    userId,
    previousMonth.start,
    previousMonth.end,
    monthToDate.start,
    monthToDate.end,
    daily.start,
    daily.end,
    earliest(starts),
    latest(ends),
  ]);

  const row = result.rows[0];

  return {
    date: dateString,
    daily: buildPeriod(daily, row, 'daily'),
    monthToDate: buildPeriod(monthToDate, row, 'month_to_date'),
    previousMonth: buildPeriod(previousMonth, row, 'previous_month'),
  };
}
