import { HttpError } from '../utils/http-error.js';

function sendError(res, status, message, fields) {
  const body = { error: { message } };

  if (fields) {
    body.error.fields = fields;
  }

  res.status(status).json(body);
}

export function notFound(req, res, next) {
  next(new HttpError(404, 'Not found.'));
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }

  if (error instanceof HttpError) {
    sendError(res, error.status, error.message, error.fields);
    return;
  }

  if (error.type === 'entity.parse.failed') {
    sendError(res, 400, 'Invalid JSON body.');
    return;
  }

  console.error(error);
  sendError(res, 500, 'Something went wrong. Please try again.');
}
