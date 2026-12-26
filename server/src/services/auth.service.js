import bcrypt from 'bcrypt';
import { pool } from '../db/pool.js';
import { HttpError } from '../utils/http-error.js';

const BCRYPT_ROUNDS = 10;
const DUPLICATE_EMAIL_MESSAGE = 'An account with this email already exists.';
const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password.';

function duplicateEmailError() {
  return new HttpError(409, DUPLICATE_EMAIL_MESSAGE, {
    email: DUPLICATE_EMAIL_MESSAGE,
  });
}

function toPublicUser(row) {
  return { id: row.id, name: row.name, email: row.email };
}

export async function registerUser({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  try {
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email`,
      [name, email, passwordHash],
    );

    return toPublicUser(result.rows[0]);
  } catch (error) {
    if (error.code === '23505' && error.constraint === 'users_email_unique') {
      throw duplicateEmailError();
    }

    throw error;
  }
}

export async function loginUser({ email, password }) {
  const result = await pool.query(
    `SELECT id, name, email, password_hash
     FROM users
     WHERE email = $1`,
    [email],
  );
  const user = result.rows[0];

  if (!user) {
    throw new HttpError(401, INVALID_CREDENTIALS_MESSAGE);
  }

  const passwordMatches = await bcrypt.compare(password, user.password_hash);

  if (!passwordMatches) {
    throw new HttpError(401, INVALID_CREDENTIALS_MESSAGE);
  }

  return toPublicUser(user);
}

export async function findUserById(userId) {
  const result = await pool.query('SELECT id, name, email FROM users WHERE id = $1', [userId]);

  return result.rows[0] ? toPublicUser(result.rows[0]) : null;
}
