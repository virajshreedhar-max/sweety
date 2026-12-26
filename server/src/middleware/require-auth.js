import { AUTH_COOKIE_NAME, parseCookies } from '../utils/cookies.js';
import { HttpError } from '../utils/http-error.js';
import { getUserIdFromToken } from '../utils/token.js';

export function requireAuth(req, res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[AUTH_COOKIE_NAME];
  const userId = token ? getUserIdFromToken(token) : null;

  if (!userId) {
    next(new HttpError(401, 'Please log in to continue.'));
    return;
  }

  req.userId = userId;
  next();
}
