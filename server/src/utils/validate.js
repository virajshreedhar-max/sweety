import { HttpError } from './http-error.js';

export function parseWithSchema(schema, data) {
  const input = data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  const result = schema.safeParse(input);

  if (result.success) {
    return result.data;
  }

  const fields = {};

  for (const issue of result.error.issues) {
    const field = String(issue.path[0] ?? 'form');

    if (!fields[field]) {
      fields[field] = issue.message;
    }
  }

  throw new HttpError(400, result.error.issues[0].message, fields);
}
