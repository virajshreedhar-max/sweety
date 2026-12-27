# Sweety recording script (2 to 3 minutes)

Speak at a normal pace. Keep the browser open on the app and one code editor tab on the server. Total time is about 2 minutes 30 seconds.

## 0:00 - 0:20 | What it is

"Hi, this is Sweety, a blood glucose tracker. The client is React with Vite and React Router. The API is Express 5 on Node, and the database is PostgreSQL with `pg` and plain SQL. I will show the app first, then the main code decisions."

## 0:20 - 0:55 | Register, login and readings

- Log in with the demo account, or register a new account. Point at the httpOnly cookie in the browser developer tools.
- On the Readings page, add a reading for today: choose "Morning (fasting)" and enter `110`.
- Add `40.5` to show the message "Value must be between 40 and 600 mg/dl.". Then add `130` for "After breakfast".
- Edit the value once. Then delete a reading and show the confirmation.

Say: "The server sends the exact validation messages. The client shows them as they are. One user can never see another user's readings; another user's id gives a 404."

## 0:55 - 1:20 | Reports

- Open Reports for today. Show Daily and Month to date with highest, lowest, average and count.
- Show Previous month with the seeded data. Say: "The average is rounded to one decimal in SQL."
- Click **Download CSV** to show the downloaded file. Click **Print / Save PDF** to show the clean print view.
- Pick a date with no data to show the friendly empty state.

## Admin activity

- Open **Activity** in the sidebar (the demo user is an admin). Show the online count and the logged-in emails.
- Say: "The client sends a heartbeat every 30 seconds, so the server knows who is online. I can also end another user's session here."

## 1:20 - 2:00 | Code walkthrough

Show the project folders: `client/` and `server/`.

- `server/src/routes` -> `controllers` -> `services` -> `db`. Say: "Routes only wire paths. Controllers check input. Services hold SQL and rules."
- Open `server/src/controllers/readings.controller.js` briefly and show the Zod check and future-date check.
- Open `server/src/services/readings.service.js` briefly. Point at the daily count query, then the `INSERT`, and the `23505` catch that maps the unique rule to the slot message.
- Open `server/db/schema.sql`. Point at `CHECK (value BETWEEN 40 AND 600)`, the slot check, the unique constraint on `(user_id, reading_date, slot)` and the foreign key.

## 2:00 - 2:20 | Dates and tests

- Open `server/src/utils/dates.js`. Show `getToday` with `APP_TIMEZONE` and `getReportRanges`. Say: "Dates stay as `YYYY-MM-DD` strings. I never use `toISOString()` for today, because just after midnight in India the UTC date is still yesterday."
- Show the test files. Say: "The tests use a separate test database. They cover 39, 40, 600, 601, 40.5, duplicates, the fifth reading, future dates, ownership, report stats, January, leap years, sessions and admin access. All 137 tests pass."

## 2:20 - 2:30 | Close

"The database also enforces the rules, and all errors share one shape. If I had more time, I would add pagination and more automated client tests. Thank you."

## Tips

- Run `npm run db:seed` before recording so the demo account has data.
- Run `npm test` once before recording and keep the result ready to show.
- Do not show your `server/.env` file or the JWT secret on screen.
