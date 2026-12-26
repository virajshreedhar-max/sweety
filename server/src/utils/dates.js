const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isLeapYear(year) {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year, month) {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }

  if ([4, 6, 9, 11].includes(month)) {
    return 30;
  }

  return 31;
}

function pad(value, length = 2) {
  return String(value).padStart(length, '0');
}

function formatDate(year, month, day) {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

function parseDateString(value) {
  if (typeof value !== 'string') {
    return null;
  }

  const match = DATE_PATTERN.exec(value);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < 1 || month < 1 || month > 12) {
    return null;
  }

  if (day < 1 || day > daysInMonth(year, month)) {
    return null;
  }

  return { year, month, day };
}

export function isValidDateString(value) {
  return parseDateString(value) !== null;
}

export function getToday(timeZone, now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return `${values.year.padStart(4, '0')}-${values.month}-${values.day}`;
}

export function getReportRanges(dateString) {
  const parsed = parseDateString(dateString);

  if (!parsed) {
    throw new TypeError('dateString must be a real date in YYYY-MM-DD format.');
  }

  const { year, month } = parsed;
  const previousMonthYear = month === 1 ? year - 1 : year;
  const previousMonth = month === 1 ? 12 : month - 1;

  if (previousMonthYear < 1) {
    throw new TypeError('dateString is too early to have a previous month.');
  }

  return {
    daily: {
      start: dateString,
      end: dateString,
    },
    monthToDate: {
      start: formatDate(year, month, 1),
      end: dateString,
    },
    previousMonth: {
      start: formatDate(previousMonthYear, previousMonth, 1),
      end: formatDate(
        previousMonthYear,
        previousMonth,
        daysInMonth(previousMonthYear, previousMonth),
      ),
    },
  };
}
