import pool from '../config/db.js';

export const requireAdmin = async (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Administrator access is required.' });
  }

  try {
    const [admins] = await pool.execute('SELECT user_id FROM admin_users WHERE user_id = ? LIMIT 1', [req.user.id]);
    if (!admins.length) {
      return res.status(403).json({ success: false, message: 'This account is not authorized to administer SkillConnect.' });
    }
    return next();
  } catch (error) {
    return next(error);
  }
};
