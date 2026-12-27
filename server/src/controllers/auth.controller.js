import { z } from 'zod';
import { config } from '../config.js';
import {
  createSession,
  findUserById,
  loginUser,
  registerUser,
  revokeSessionByTokenId,
} from '../services/auth.service.js';
import {
  AUTH_COOKIE_NAME,
  clearAuthCookie,
  parseCookies,
  setAuthCookie,
} from '../utils/cookies.js';
import { getToday } from '../utils/dates.js';
import { HttpError } from '../utils/http-error.js';
import { createSessionToken, verifySessionToken } from '../utils/token.js';
import { parseWithSchema } from '../utils/validate.js';

const PASSWORD_MESSAGE = 'Password must be between 8 and 72 characters.';

const registerSchema = z.object({
  name: z.string({ error: 'Please enter your name.' }).trim().min(1, 'Please enter your name.'),
  email: z
    .string({ error: 'Please enter your email.' })
    .trim()
    .toLowerCase()
    .min(1, 'Please enter your email.')
    .pipe(z.email('Please enter a valid email address.')),
  password: z
    .string({ error: PASSWORD_MESSAGE })
    .min(8, PASSWORD_MESSAGE)
    .max(72, PASSWORD_MESSAGE),
});

const loginSchema = z.object({
  email: z
    .string({ error: 'Please enter your email.' })
    .trim()
    .toLowerCase()
    .min(1, 'Please enter your email.'),
  password: z
    .string({ error: 'Please enter your password.' })
    .min(1, 'Please enter your password.'),
});

function sendUser(res, user, status = 200) {
  res.status(status).json({ user, today: getToday(config.appTimezone) });
}

async function startSession(res, user) {
  const { token, tokenId, expiresAt } = createSessionToken(user.id);
  await createSession(user.id, tokenId, expiresAt);
  setAuthCookie(res, token);
}

export async function register(req, res) {
  const data = parseWithSchema(registerSchema, req.body);
  const user = await registerUser(data);

  await startSession(res, user);
  sendUser(res, user, 201);
}

export async function login(req, res) {
  const data = parseWithSchema(loginSchema, req.body);
  const user = await loginUser(data);

  await startSession(res, user);
  sendUser(res, user);
}

export async function logout(req, res) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[AUTH_COOKIE_NAME];
  const session = token ? verifySessionToken(token) : null;

  if (session) {
    await revokeSessionByTokenId(session.tokenId);
  }

  clearAuthCookie(res);
  res.status(204).end();
}

export async function getMe(req, res) {
  const user = await findUserById(req.userId);

  if (!user) {
    throw new HttpError(401, 'Please log in to continue.');
  }

  sendUser(res, user);
}
