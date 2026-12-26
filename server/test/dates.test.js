import { describe, expect, it } from 'vitest';
import { getReportRanges, getToday, isValidDateString } from '../src/utils/dates.js';

describe('getToday', () => {
  it('returns the next day just after midnight in India', () => {
    // 18:31 UTC is 00:01 the next day in Asia/Kolkata (UTC+5:30).
    const now = new Date('2026-10-14T18:31:00.000Z');

    expect(getToday('Asia/Kolkata', now)).toBe('2026-10-15');
  });

  it('returns the current day just before midnight in India', () => {
    const now = new Date('2026-10-14T18:29:00.000Z');

    expect(getToday('Asia/Kolkata', now)).toBe('2026-10-14');
  });

  it('returns the next day at exactly midnight in India', () => {
    const now = new Date('2026-10-14T18:30:00.000Z');

    expect(getToday('Asia/Kolkata', now)).toBe('2026-10-15');
  });

  it('returns the UTC date for the UTC time zone', () => {
    const now = new Date('2026-10-14T18:31:00.000Z');

    expect(getToday('UTC', now)).toBe('2026-10-14');
  });
});

describe('isValidDateString', () => {
  it.each(['2026-10-15', '2028-02-29', '2000-02-29', '2026-01-01', '2026-12-31'])(
    'accepts %s',
    (value) => {
      expect(isValidDateString(value)).toBe(true);
    },
  );

  it.each([
    '2026-02-29',
    '2100-02-29',
    '2026-04-31',
    '2026-13-01',
    '2026-00-10',
    '2026-10-00',
    '2026-10-32',
    '2026-1-5',
    '15-10-2026',
    '2026-10-15T00:00:00Z',
    '0000-01-01',
  ])('rejects %s', (value) => {
    expect(isValidDateString(value)).toBe(false);
  });

  it.each([null, undefined, 20261015, '', 'not a date'])('rejects non-date %o', (value) => {
    expect(isValidDateString(value)).toBe(false);
  });
});

describe('getReportRanges', () => {
  it('returns daily, month-to-date and previous-month ranges for 15 Oct 2026', () => {
    expect(getReportRanges('2026-10-15')).toEqual({
      daily: { start: '2026-10-15', end: '2026-10-15' },
      monthToDate: { start: '2026-10-01', end: '2026-10-15' },
      previousMonth: { start: '2026-09-01', end: '2026-09-30' },
    });
  });

  it('uses December of the previous year for January', () => {
    expect(getReportRanges('2026-01-15')).toEqual({
      daily: { start: '2026-01-15', end: '2026-01-15' },
      monthToDate: { start: '2026-01-01', end: '2026-01-15' },
      previousMonth: { start: '2025-12-01', end: '2025-12-31' },
    });
  });

  it('uses November as the previous month for December', () => {
    expect(getReportRanges('2026-12-31').previousMonth).toEqual({
      start: '2026-11-01',
      end: '2026-11-30',
    });
  });

  it('ends February on day 29 when the previous month is in a leap year', () => {
    expect(getReportRanges('2028-03-10').previousMonth).toEqual({
      start: '2028-02-01',
      end: '2028-02-29',
    });
  });

  it('ends February on day 28 when the previous month is not in a leap year', () => {
    expect(getReportRanges('2026-03-01').previousMonth).toEqual({
      start: '2026-02-01',
      end: '2026-02-28',
    });
  });

  it('stops month-to-date at the chosen day', () => {
    expect(getReportRanges('2026-04-30').monthToDate).toEqual({
      start: '2026-04-01',
      end: '2026-04-30',
    });
  });

  it.each(['2026-02-30', '2026-13-01', '2026-1-5', null])('rejects invalid date %o', (value) => {
    expect(() => getReportRanges(value)).toThrow(TypeError);
  });

  it('rejects a date too early to have a previous month', () => {
    expect(() => getReportRanges('0001-01-15')).toThrow(TypeError);
  });
});
