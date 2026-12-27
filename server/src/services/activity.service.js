import { pool } from '../db/pool.js';

// The client sends a heartbeat every 30 seconds while the app is open.
// Three missed heartbeats mean the user is no longer online.
export const ONLINE_WINDOW_SECONDS = 90;

export async function getActivity() {
  const onlineResult = await pool.query(
    `SELECT COUNT(DISTINCT user_id)::int AS count
     FROM sessions
     WHERE revoked_at IS NULL
       AND expires_at > now()
       AND last_seen_at >= now() - ($1::int * interval '1 second')`,
    [ONLINE_WINDOW_SECONDS],
  );

  const sessionsResult = await pool.query(
    `SELECT
       s.id,
       u.email,
       s.created_at AS "loginAt",
       s.last_seen_at AS "lastSeenAt",
       (s.last_seen_at >= now() - ($1::int * interval '1 second')) AS online
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.revoked_at IS NULL AND s.expires_at > now()
     ORDER BY s.last_seen_at DESC, s.id DESC`,
    [ONLINE_WINDOW_SECONDS],
  );

  return {
    onlineCount: onlineResult.rows[0].count,
    onlineWindowSeconds: ONLINE_WINDOW_SECONDS,
    sessions: sessionsResult.rows,
  };
}

export async function revokeSessionById(sessionId) {
  const result = await pool.query(
    `UPDATE sessions
     SET revoked_at = now()
     WHERE id = $1 AND revoked_at IS NULL AND expires_at > now()
     RETURNING id, user_id`,
    [sessionId],
  );

  return result.rows[0] ?? null;
}
