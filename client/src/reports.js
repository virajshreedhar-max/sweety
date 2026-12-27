import { formatLongDate, formatMonth } from './dates.js';

export function buildReportPeriods(report) {
  return [
    {
      key: 'daily',
      title: 'Daily',
      subtitle: formatLongDate(report.daily.start),
      stats: report.daily,
    },
    {
      key: 'monthToDate',
      title: 'Month to date',
      subtitle: `${formatLongDate(report.monthToDate.start)} to ${formatLongDate(report.monthToDate.end)}`,
      stats: report.monthToDate,
    },
    {
      key: 'previousMonth',
      title: 'Previous month',
      subtitle: formatMonth(report.previousMonth.start),
      stats: report.previousMonth,
    },
  ];
}

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function buildReportCsv(report) {
  const header = [
    'Period',
    'Start date',
    'End date',
    'Highest (mg/dl)',
    'Lowest (mg/dl)',
    'Average (mg/dl)',
    'Count',
  ];

  const rows = buildReportPeriods(report).map((period) => [
    period.title,
    period.stats.start,
    period.stats.end,
    period.stats.highest,
    period.stats.lowest,
    period.stats.average,
    period.stats.count,
  ]);

  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n');
}

export function downloadReportCsv(report) {
  // The byte order mark helps Excel read the file as UTF-8.
  const blob = new Blob([`\uFEFF${buildReportCsv(report)}\r\n`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = `sweety-report-${report.date}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
