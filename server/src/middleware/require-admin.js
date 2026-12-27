import { isUserAdmin } from '../services/auth.service.js';
import { HttpError } from '../utils/http-error.js';

export async function requireAdmin(req, res, next) {
  try {
    const admin = await isUserAdmin(req.userId);

    if (!admin) {
      next(new HttpError(403, 'Only an admin can open this page.'));
      return;
    }

    next();
  } catch (error) {
    next(error);
  }
}
