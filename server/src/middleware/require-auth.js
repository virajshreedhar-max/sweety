import { touchSession } from '../services/auth.service.js';
import { AUTH_COOKIE_NAME, parseCookies } from '../utils/cookies.js';
import { HttpError } from '../utils/http-error.js';
import { verifySessionToken } from '../utils/token.js';

export async function requireAuth(req, res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[AUTH_COOKIE_NAME];
  const session = token ? verifySessionToken(token) : null;

  if (!session) {
    next(new HttpError(401, 'Please log in to continue.'));
    return;
  }

  try {
    const sessionId = await touchSession(session.userId, session.tokenId);

    if (!sessionId) {
      next(new HttpError(401, 'Please log in to continue.'));
      return;
    }

    req.userId = session.userId;
    req.sessionId = sessionId;
    next();
  } catch (error) {
    next(error);
  }
}
