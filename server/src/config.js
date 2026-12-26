function requireEnv(name) {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} is missing. Copy server/.env.example to server/.env and fill it in.`);
  }

  return value;
}

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a whole number from 1 to 65535.');
}

const jwtSecret = requireEnv('JWT_SECRET');

if (jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters. See server/.env.example.');
}

const appTimezone = process.env.APP_TIMEZONE ?? 'Asia/Kolkata';

try {
  new Intl.DateTimeFormat('en', { timeZone: appTimezone });
} catch {
  throw new Error('APP_TIMEZONE must be a valid time zone, for example Asia/Kolkata.');
}

export const config = {
  isProduction: process.env.NODE_ENV === 'production',
  port,
  databaseUrl: requireEnv('DATABASE_URL'),
  jwtSecret,
  appTimezone,
};
