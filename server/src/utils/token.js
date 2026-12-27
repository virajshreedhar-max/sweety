import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export const TOKEN_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;
const TOKEN_LIFETIME_SECONDS = TOKEN_LIFETIME_MS / 1000;

export function createSessionToken(userId) {
  const tokenId = randomUUID();
  const expiresAt = new Date(Date.now() + TOKEN_LIFETIME_MS);
  const token = jwt.sign({ sub: String(userId), jti: tokenId }, config.jwtSecret, {
    expiresIn: TOKEN_LIFETIME_SECONDS,
  });

  return { token, tokenId, expiresAt };
}

export function verifySessionToken(token) {
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });

    if (
      typeof payload !== 'object' ||
      payload === null ||
      typeof payload.sub !== 'string' ||
      typeof payload.jti !== 'string' ||
      payload.jti === ''
    ) {
      return null;
    }

    const userId = Number(payload.sub);
    return Number.isInteger(userId) && userId > 0 ? { userId, tokenId: payload.jti } : null;
  } catch {
    return null;
  }
}
