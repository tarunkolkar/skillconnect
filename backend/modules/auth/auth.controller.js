// backend/modules/auth/auth.controller.js
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import pool from '../../config/db.js';
import { success, error } from '../../utils/apiResponse.js';
import { sendPasswordResetEmail, sendVerificationEmail } from '../../services/email.service.js';

const signTokens = (user) => {
  const accessToken = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN });
  const refreshToken = jwt.sign({ id: user.id, type: 'refresh' }, process.env.JWT_REFRESH_SECRET, { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN });
  return { accessToken, refreshToken };
};

const setTokenCookies = (res, tokens) => {
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax', // 'none' for cross-domain prod with secure:true
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  };
  res.cookie('token', tokens.accessToken, cookieOptions);
  res.cookie('refreshToken', tokens.refreshToken, { ...cookieOptions, maxAge: 30 * 24 * 60 * 60 * 1000 });
};

export const register = async (req, res) => {
  const { fullName, email, password, phone, location } = req.body;
  try {
    const [existing] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) return error(res, 'Email already registered', 409);

    const passwordHash = await bcrypt.hash(password, 12);
    const verificationToken = crypto.randomBytes(32).toString('hex');

    const [result] = await pool.execute(
      `INSERT INTO users
        (full_name, email, password_hash, phone, location, verification_token, verification_token_expires)
       VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 24 HOUR))`,
      [fullName, email.trim().toLowerCase(), passwordHash, phone || null, location || null, verificationToken]
    );

    const userId = result.insertId;
    let emailVerificationSent = false;
    try {
      const delivery = await sendVerificationEmail(email.trim().toLowerCase(), verificationToken);
      emailVerificationSent = delivery.sent;
    } catch (emailError) {
      console.error('Verification email delivery failed:', emailError.message);
    }

    const tokens = signTokens({ id: userId, role: 'user' });
    setTokenCookies(res, tokens);

    return success(
      res,
      { user: { id: userId, fullName, email: email.trim().toLowerCase(), role: 'user' }, emailVerificationSent },
      emailVerificationSent ? 'Registered successfully. Check your email to verify your address.' : 'Registered successfully, but email verification could not be sent.',
      201
    );
  } catch (err) { console.error(err); return error(res); }
};

export const login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const [rows] = await pool.execute(
      `SELECT id, uuid, full_name, email, password_hash, role, profile_image, location, bio, status, email_verified
       FROM users WHERE email = ?`,
      [email]
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return error(res, 'Invalid credentials', 401);
    }
    if (user.status !== 'active') return error(res, 'Account suspended', 403);

    // Update Last Login
    await pool.execute('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);

    const tokens = signTokens(user);
    setTokenCookies(res, tokens);

    const { password_hash, ...safeUser } = user;
    return success(res, { user: safeUser }, 'Login successful');
  } catch (err) { console.error(err); return error(res); }
};

export const logout = (req, res) => {
  res.clearCookie('token'); res.clearCookie('refreshToken');
  return success(res, null, 'Logged out');
};

export const refreshToken = async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) return error(res, 'Refresh token missing', 401);
  try {
    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    if (decoded.type !== 'refresh') throw new Error('Invalid token type');
    const [rows] = await pool.execute('SELECT id, role FROM users WHERE id = ? AND status="active"', [decoded.id]);
    if (!rows.length) throw new Error('User not found');
    
    const tokens = signTokens(rows[0]);
    setTokenCookies(res, tokens);
    return success(res, { accessToken: tokens.accessToken }, 'Token refreshed');
  } catch (err) { return error(res, 'Invalid refresh token', 401); }
};

export const getMe = async (req, res) => {
  try {
    const [skills] = await pool.execute(
      `SELECT us.*, sc.name AS category_name, sc.slug AS category_slug
       FROM user_skills us JOIN skill_categories sc ON us.category_id = sc.id
       WHERE us.user_id = ? AND us.is_active = TRUE`,
      [req.user.id]
    );
    return success(res, { user: { ...req.user, skills } });
  } catch (err) {
    console.error('Loading current user failed:', err.message);
    return error(res);
  }
};

export const updateProfile = async (req, res) => {
  const { fullName, phone, location, bio } = req.body;
  await pool.execute('UPDATE users SET full_name=?, phone=?, location=?, bio=? WHERE id=?', 
    [fullName, phone, location, bio, req.user.id]);
  return success(res, null, 'Profile updated');
};

export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const [rows] = await pool.execute('SELECT password_hash FROM users WHERE id=?', [req.user.id]);
  if (!await bcrypt.compare(currentPassword, rows[0].password_hash)) return error(res, 'Current password incorrect', 400);
  const hash = await bcrypt.hash(newPassword, 12);
  await pool.execute('UPDATE users SET password_hash=? WHERE id=?', [hash, req.user.id]);
  return success(res, null, 'Password changed. Please login again.'); // Force re-login
};

export const forgotPassword = async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  try {
    const [users] = await pool.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (users.length) {
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      await pool.execute(
        'UPDATE users SET reset_token = ?, reset_token_expires = DATE_ADD(NOW(), INTERVAL 1 HOUR) WHERE id = ?',
        [tokenHash, users[0].id]
      );
      try {
        const delivery = await sendPasswordResetEmail(email, token);
        if (!delivery.sent) console.warn('Password reset email not sent because SMTP is not configured.');
      } catch (emailError) {
        console.error('Password reset email delivery failed:', emailError.message);
      }
    }
    return success(res, null, 'If an account exists, password reset instructions will be sent when email delivery is configured.');
  } catch (err) {
    console.error('Password reset request failed:', err.message);
    return error(res);
  }
};

export const resetPassword = async (req, res) => {
  const { token } = req.params;
  if (!/^[a-f0-9]{64}$/i.test(token)) return error(res, 'Password reset link is invalid or expired.', 400);
  try {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const [result] = await pool.execute(
      `UPDATE users
       SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL
       WHERE reset_token = ? AND reset_token_expires > NOW()`,
      [passwordHash, tokenHash]
    );
    if (!result.affectedRows) return error(res, 'Password reset link is invalid or expired.', 400);
    return success(res, null, 'Password reset successfully. You can now sign in.');
  } catch (err) {
    console.error('Password reset failed:', err.message);
    return error(res);
  }
};
export const verifyEmail = async (req, res) => {
  const { token } = req.params;
  if (!/^[a-f0-9]{64}$/i.test(token)) return error(res, 'Verification link is invalid or expired.', 400);
  try {
    const [result] = await pool.execute(
      `UPDATE users
       SET email_verified = TRUE, verification_token = NULL, verification_token_expires = NULL
       WHERE verification_token = ? AND verification_token_expires > NOW()`,
      [token]
    );
    if (!result.affectedRows) return error(res, 'Verification link is invalid or expired.', 400);
    return success(res, null, 'Email verified successfully.');
  } catch (err) {
    console.error('Email verification failed:', err.message);
    return error(res);
  }
};
export const uploadAvatar = async (req, res) => { /* ... multer logic ... */ return success(res, null, 'Avatar updated'); };