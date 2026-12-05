// backend/modules/auth/auth.controller.js
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import pool from '../../config/db.js';
import { success, error } from '../../utils/apiResponse.js';
import { sendEmail } from '../../services/email.service.js'; // Create this file later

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
      `INSERT INTO users (full_name, email, password_hash, phone, location, verification_token) VALUES (?, ?, ?, ?, ?, ?)`,
      [fullName, email, passwordHash, phone || null, location || null, verificationToken]
    );

    const userId = result.insertId;
    // TODO: Send Verification Email via sendEmail()
    console.log(`📧 Verification Token for ${email}: ${verificationToken}`); // Dev Log

    const tokens = signTokens({ id: userId, role: 'user' });
    setTokenCookies(res, tokens);

    return success(res, { user: { id: userId, fullName, email, role: 'user' }, ...tokens }, 'Registered successfully. Please verify email.', 201);
  } catch (err) { console.error(err); return error(res); }
};

export const login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const [rows] = await pool.execute('SELECT * FROM users WHERE email = ?', [email]);
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return error(res, 'Invalid credentials', 401);
    }
    if (user.status !== 'active') return error(res, 'Account suspended', 403);

    // Update Last Login
    await pool.execute('UPDATE users SET last_login = NOW() WHERE id = ?', [user.id]);

    const tokens = signTokens(user);
    setTokenCookies(res, tokens);

    const { password_hash, verification_token, reset_token, ...safeUser } = user;
    return success(res, { user: safeUser, ...tokens }, 'Login successful');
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
  // req.user attached by protect middleware
  const [skills] = await pool.execute(
    `SELECT us.*, sc.name as category_name, sc.slug as category_slug 
     FROM user_skills us JOIN skill_categories sc ON us.category_id = sc.id 
     WHERE us.user_id = ? AND us.is_active = TRUE`, [req.user.id]
  );
  return success(res, { ...req.user, skills });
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

// Forgot/Reset/Verify stubs...
export const forgotPassword = async (req, res) => { /* ... generate token, save to DB, email ... */ return success(res, null, 'If email exists, reset link sent'); };
export const resetPassword = async (req, res) => { /* ... verify token, hash new pass, clear token ... */ return success(res, null, 'Password reset'); };
export const verifyEmail = async (req, res) => { /* ... verify token, set email_verified=true ... */ return success(res, null, 'Email verified'); };
export const uploadAvatar = async (req, res) => { /* ... multer logic ... */ return success(res, null, 'Avatar updated'); };