import { getActivity, revokeSessionById } from '../services/activity.service.js';
import { HttpError } from '../utils/http-error.js';

function parseSessionId(value) {
  const id = Number(value);

  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id)) {
    throw new HttpError(400, 'Session id must be a positive whole number.');
  }

  return id;
}

export async function listActivity(req, res) {
  const activity = await getActivity();

  res.json({
    onlineCount: activity.onlineCount,
    onlineWindowSeconds: activity.onlineWindowSeconds,
    sessions: activity.sessions.map((session) => ({
      ...session,
      current: session.id === req.sessionId,
    })),
  });
}

export async function endUserSession(req, res) {
  const sessionId = parseSessionId(req.params.id);

  if (sessionId === req.sessionId) {
    throw new HttpError(409, 'Use Log out to end your own session.');
  }

  const session = await revokeSessionById(sessionId);

  if (!session) {
    throw new HttpError(404, 'Session not found.');
  }

  res.status(204).end();
}
