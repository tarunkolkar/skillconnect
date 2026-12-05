// backend/middleware/auth.js
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

export const protect = async (req, res, next) => {
  let token;
  // 1. Check Cookies (HttpOnly) -> Best for Security
  if (req.cookies?.token) {
    token = req.cookies.token;
  }
  // 2. Fallback: Authorization Header (Bearer) -> For Mobile/API Clients
  else if (req.headers.authorization?.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized, no token' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Attach user to request (exclude password)
    const [rows] = await pool.execute(
      'SELECT id, uuid, full_name, email, role, profile_image, status FROM users WHERE id = ? AND status = "active"',
      [decoded.id]
    );

    if (!rows.length) {
      return res.status(401).json({ success: false, message: 'User not found or inactive' });
    }

    req.user = rows[0];
    next();
  } catch (error) {
    console.error('Auth Error:', error.name);
    if (error.name === 'TokenExpiredError') return res.status(401).json({ success: false, message: 'Token expired', code: 'TOKEN_EXPIRED' });
    return res.status(401).json({ success: false, message: 'Not authorized, token invalid' });
  }
};

// Role Based Access Control
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Forbidden: Insufficient permissions' });
    }
    next();
  };
};

// Optional Auth (for public pages that enhance UX if logged in)
export const optionalAuth = async (req, res, next) => {
  try {
    // ... same logic as protect but don't throw error if missing ...
    next();
  } catch (e) { next(); }
};