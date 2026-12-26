import jwt from 'jsonwebtoken';
import { config } from '../config.js';

const TOKEN_LIFETIME = '7d';

export function createAuthToken(userId) {
  return jwt.sign({ sub: String(userId) }, config.jwtSecret, { expiresIn: TOKEN_LIFETIME });
}

export function getUserIdFromToken(token) {
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });

    if (typeof payload !== 'object' || payload === null || typeof payload.sub !== 'string') {
      return null;
    }

    const userId = Number(payload.sub);
    return Number.isInteger(userId) && userId > 0 ? userId : null;
  } catch {
    return null;
  }
}
