import { z } from 'zod';
import { config } from '../config.js';
import { findUserById, loginUser, registerUser } from '../services/auth.service.js';
import { clearAuthCookie, setAuthCookie } from '../utils/cookies.js';
import { getToday } from '../utils/dates.js';
import { HttpError } from '../utils/http-error.js';
import { createAuthToken } from '../utils/token.js';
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

function startSession(res, user) {
  setAuthCookie(res, createAuthToken(user.id));
}

export async function register(req, res) {
  const data = parseWithSchema(registerSchema, req.body);
  const user = await registerUser(data);

  startSession(res, user);
  sendUser(res, user, 201);
}

export async function login(req, res) {
  const data = parseWithSchema(loginSchema, req.body);
  const user = await loginUser(data);

  startSession(res, user);
  sendUser(res, user);
}

export function logout(req, res) {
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
