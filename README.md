# Sweety

Sweety is a small blood glucose tracker. A user can register, log in, add up to four readings per day, edit or delete them, and see daily, month-to-date and previous-month reports.

## Features

- Register, log in, log out and stay logged in with an httpOnly cookie.
- Add, list, edit and delete glucose readings.
- Four slots in day order: Morning (fasting), After breakfast, After lunch, After dinner.
- Reports with highest, lowest, average (1 decimal) and count for:
  - one chosen day,
  - the 1st of that month up to that day,
  - the full previous month.
- Empty periods show a friendly message.
- Each user sees only their own readings.
- Responsive UI with loading states, error messages and a delete confirmation.

## Tech stack

- Client: React, Vite, React Router, `fetch`, plain CSS.
- Server: Node.js (current LTS), Express 5, ES modules.
- Database: PostgreSQL with `pg`, parameterized SQL, no ORM.
- Validation and security: Zod, bcrypt, JWT in an httpOnly cookie.
- Tests: Vitest and Supertest.

## Project structure

```
client/                 React app
  public/logo.svg       Drop logo and favicon
  src/
    components/         AuthLayout, AppLayout
    pages/              LoginPage, RegisterPage, ReadingsPage, ReportsPage
    api.js              fetch helper and error mapping
    slots.js            Slot values and labels
    styles.css          Plain CSS
server/                 Express API
  db/schema.sql         Tables, checks and unique constraints
  scripts/
    setup-db.js         Creates a database and applies the schema
    seed.js             Adds the demo user and demo readings (safe to re-run)
  src/
    app.js              Express app (routes, 404, error handler)
    server.js           Starts the HTTP server
    config.js           Reads and checks environment variables
    routes/             auth, readings, reports
    controllers/        Request checks and responses
    services/           SQL queries and business rules
    middleware/         requireAuth, error handler
    db/                 pg pool and setup helpers
    utils/              dates, slots, cookies, token, validation, HttpError
  test/                 Vitest + Supertest tests
package.json            npm workspaces and shared scripts
RECORDING_SCRIPT.md     2-3 minute demo recording script
```

## Requirements

- Node.js 22.22.0 or newer (current LTS).
- npm (comes with Node.js).
- PostgreSQL 14 or newer, running locally.

## Setup

Run these steps from the project root.

### 1. Install packages

```
npm install
```

This installs both `client/` and `server/` packages with npm workspaces.

### 2. Create the server environment file

Copy `server/.env.example` to `server/.env` and fill in your values.

Windows PowerShell:

```
Copy-Item server\.env.example server\.env
```

macOS or Linux:

```
cp server/.env.example server/.env
```

Then edit `server/.env`:

- `DATABASE_URL`: the main database, for example `postgresql://postgres:your_password@localhost:5432/sweety`.
- `TEST_DATABASE_URL`: a separate test database, for example `postgresql://postgres:your_password@localhost:5432/sweety_test`.
- `JWT_SECRET`: a long random secret (at least 32 characters). Make one with:

  ```
  node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
  ```

- `APP_TIMEZONE`: the server time zone used to decide "today". The default is `Asia/Kolkata`.
- `PORT`: API port. The default is `3000`. Keep it in sync with `client/vite.config.js` if you change it.

If your database password has special characters, encode them in the URL (for example, `@` becomes `%40`).

### 3. Create the databases and tables

Make sure PostgreSQL is running, then run:

```
npm run db:setup
npm run db:setup:test
```

`db:setup` creates the `sweety` database if it does not exist and applies `server/db/schema.sql`. `db:setup:test` does the same for `TEST_DATABASE_URL`. Both commands are safe to run again.

### 4. Add demo data

```
npm run db:seed
```

This creates the demo user and 18 readings: some today, some in the last few days, and some in the previous month. You can run it again without making duplicate rows.

Demo login:

- Email: `demo@sweety.dev`
- Password: `demo12345`

### 5. Start the server and client

Open two terminals in the project root.

Terminal 1 (API on port 3000):

```
npm run dev:server
```

Terminal 2 (Vite dev server):

```
npm run dev:client
```

Open the URL that Vite prints, normally http://localhost:5173.

The client calls `/api/...` on the same origin. Vite forwards those requests to the API on port 3000, so there is no CORS setup and the login cookie stays on one origin.

### 6. Run the tests

Make sure PostgreSQL is running and `TEST_DATABASE_URL` is set. Then:

```
npm test
```

The tests use only the test database. The setup checks that `TEST_DATABASE_URL` and `DATABASE_URL` are different. Test files run one at a time and clear the tables before each test.

Tests cover:

- Schema constraints: required fields, value range, slots, unique reading slot, unique email, foreign key.
- Date helpers: `getToday` for India just after midnight, impossible dates, report ranges for 15 October 2026, January, leap February and non-leap February.
- Auth API: register, login, logout, `/me`, duplicate email, wrong password and wrong email with the same message, cookie flags.
- Readings API: values 39, 40, 600, 601, 40.5, empty, duplicate slot, fifth reading, future date, ordering, ownership, edit and delete.
- Reports API: stats per period, average rounding, empty periods, ownership, January and leap-year ranges.

## Scripts

| Command                 | What it does                              |
| ----------------------- | ----------------------------------------- |
| `npm run dev:server`    | Start the API with file watching          |
| `npm run dev:client`    | Start the Vite dev server                 |
| `npm run db:setup`      | Create the main database and apply schema |
| `npm run db:setup:test` | Create the test database and apply schema |
| `npm run db:seed`       | Add the demo user and demo readings       |
| `npm test`              | Run the server tests once                 |
| `npm run lint`          | Run ESLint                                |
| `npm run format`        | Format files with Prettier                |
| `npm run format:check`  | Check formatting without changing files   |
| `npm run build`         | Build the client for production           |

## API

Base path: `/api`. All request and response bodies are JSON.

All errors use one shape:

```json
{ "error": { "message": "Please enter a date.", "fields": { "date": "Please enter a date." } } }
```

`fields` is present only when the error is about a form field.

### Auth

| Method | Path                 | Body / query                | Success                                      |
| ------ | -------------------- | --------------------------- | -------------------------------------------- |
| POST   | `/api/auth/register` | `{ name, email, password }` | 201 `{ user, today }`, sets cookie           |
| POST   | `/api/auth/login`    | `{ email, password }`       | 200 `{ user, today }`, sets cookie           |
| POST   | `/api/auth/logout`   | none                        | 204, clears cookie                           |
| GET    | `/api/auth/me`       | none                        | 200 `{ user, today }` or 401 when logged out |

`user` is `{ id, name, email }`. `today` is `YYYY-MM-DD` in `APP_TIMEZONE`.

### Readings

All readings routes need a logged-in user.

| Method | Path                | Body / query                          | Success                   |
| ------ | ------------------- | ------------------------------------- | ------------------------- |
| GET    | `/api/readings`     | optional `?date=YYYY-MM-DD`           | 200 `{ readings: [...] }` |
| POST   | `/api/readings`     | `{ date, slot, value }`               | 201 `{ reading }`         |
| PUT    | `/api/readings/:id` | `{ date, slot, value }` (full object) | 200 `{ reading }`         |
| DELETE | `/api/readings/:id` | none                                  | 204                       |

A reading is `{ id, date, slot, value }`.

- `slot` is one of `morning`, `after_breakfast`, `after_lunch`, `after_dinner`.
- `value` is a whole number from 40 to 600.
- `date` is `YYYY-MM-DD` and cannot be in the future.
- The list is sorted by date (newest first), then by slot order.
- A user can have only one reading per slot per date and at most 4 readings per day.
- Another user's reading returns 404. A missing reading returns 404.

### Reports

| Method | Path                           | Query              | Success          |
| ------ | ------------------------------ | ------------------ | ---------------- |
| GET    | `/api/reports?date=YYYY-MM-DD` | `date` is required | 200 `{ report }` |

`report` has this shape:

```json
{
  "date": "2026-10-15",
  "daily": {
    "start": "2026-10-15",
    "end": "2026-10-15",
    "highest": 141,
    "lowest": 100,
    "average": 123.7,
    "count": 3
  },
  "monthToDate": {
    "start": "2026-10-01",
    "end": "2026-10-15",
    "highest": 141,
    "lowest": 90,
    "average": 115.3,
    "count": 4
  },
  "previousMonth": {
    "start": "2026-09-01",
    "end": "2026-09-30",
    "highest": 200,
    "lowest": 80,
    "average": 140,
    "count": 2
  }
}
```

- The average is rounded to 1 decimal place in SQL.
- An empty period returns `highest: null, lowest: null, average: null, count: 0`.
- A missing date returns 400 "Please enter a date.". A bad date returns 400 "Please enter a valid date.". A future date returns 400 "Date cannot be in the future.".

### Status codes

- 200 OK, 201 created, 204 no content.
- 400 bad input, bad JSON or bad reading id.
- 401 not logged in, bad token or wrong login details.
- 404 missing route or reading that is not yours.
- 409 duplicate email, duplicate slot or a fifth reading in one day.
- 500 unexpected server error, with a generic message.

## Validation messages

The server sends these exact messages. The client shows them as they are.

| Rule                             | Message                                                                                               |
| -------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Name missing                     | `Please enter your name.`                                                                             |
| Email missing                    | `Please enter your email.`                                                                            |
| Email format                     | `Please enter a valid email address.`                                                                 |
| Password length (8 to 72)        | `Password must be between 8 and 72 characters.`                                                       |
| Email already registered         | `An account with this email already exists.`                                                          |
| Wrong email or wrong password    | `Invalid email or password.`                                                                          |
| Not logged in                    | `Please log in to continue.`                                                                          |
| Glucose value missing or text    | `Please enter a glucose value.`                                                                       |
| Glucose value not 40 to 600      | `Value must be between 40 and 600 mg/dl.`                                                             |
| Date missing                     | `Please enter a date.`                                                                                |
| Date not real or wrong format    | `Please enter a valid date.`                                                                          |
| Slot missing or unknown          | `Please choose a valid slot.`                                                                         |
| Date in the future               | `Date cannot be in the future.`                                                                       |
| Slot already used on that date   | `You already have a Morning reading for this date.` (slot name changes; `an` is used for other slots) |
| Fifth reading on one date        | `You can add only 4 readings per day.`                                                                |
| Reading id not a positive number | `Reading id must be a positive whole number.`                                                         |
| Reading missing or not yours     | `Reading not found.`                                                                                  |

## Notes and decisions

- **Passwords and login:** passwords are hashed with bcrypt. Emails are trimmed and lowercased. Wrong email and wrong password return the same message, so the API does not reveal which one is wrong. Register logs the user in straight away.
- **Session:** the JWT is stored in an httpOnly, SameSite=Lax cookie named `sweety_token`. It lasts 7 days and gets `Secure` when `NODE_ENV=production`. The client never reads the token. The server takes the user id only from the token, never from the request body or query.
- **Dates:** dates are strings in `YYYY-MM-DD` format from the database to the client. `pg` is told to keep `DATE` values as strings, so no time zone shift happens. The server never uses `toISOString()` for "today". It uses `getToday(APP_TIMEZONE)` so "today" is right just after midnight in India.
- **Impossible dates:** `2026-02-30` and other non-real dates are rejected with "Please enter a valid date.". `2026-02-29` is rejected because 2026 is not a leap year.
- **Values:** glucose values are never rounded or converted from text. `39`, `601`, `40.5`, `"abc"` and `""` are rejected. The client input is text with `inputMode="numeric"`, so phones show a number keyboard.
- **Database rules:** the database enforces `NOT NULL`, the value range, the slot list, one slot per day per user, and the link to `users` with `ON DELETE CASCADE`. The server checks the 4-readings-per-day limit before the duplicate slot check. Duplicate and constraint errors from PostgreSQL (`23505`) are mapped to friendly 409 messages.
- **Editing:** `PUT` sends the full reading. The daily limit check does not count the reading being edited, and the unique rule lets a reading keep its own date and slot.
- **Reports:** the date ranges come from one small pure function, `getReportRanges`, which handles January (December of the previous year) and leap years. Stats are calculated in SQL in one query using `FILTER`. The client only displays them.
- **Errors:** one error handler in `server/src/middleware/error-handler.js` builds every error response. Bad JSON returns 400, a non-numeric reading id returns 400, unknown routes return 404, and unexpected errors return 500 with a generic message.
- **Seed:** `npm run db:seed` is idempotent. It updates the demo user and demo readings instead of adding copies.
- **Tests:** `TEST_DATABASE_URL` must point to a different database than `DATABASE_URL`. The schema test checks the real database constraints.

## Recording script

See [RECORDING_SCRIPT.md](RECORDING_SCRIPT.md) for a 2-3 minute walkthrough script.
