// backend/modules/auth/auth.routes.js
import { Router } from 'express';
import * as ctrl from './auth.controller.js';
import { protect } from '../../middleware/auth.js';
import { body } from 'express-validator';
import { validate } from '../../middleware/validate.js';
import { handleUpload, registrationUploads } from '../../middleware/secureUploads.js';
import { registerProfile } from '../registration/registration.controller.js';

const router = Router();

// Public
router.post('/register', handleUpload(registrationUploads), [
  body('fullName').trim().isLength({ min: 2, max: 100 }).withMessage('Name required (2-100 chars)'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 8 }).withMessage('Password min 8 chars').matches(/[A-Z]/).withMessage('Need uppercase').matches(/[0-9]/).withMessage('Need number'),
  body('confirmPassword').custom((val, { req }) => val === req.body.password).withMessage('Passwords do not match'),
  body('accountType').isIn(['learn', 'teach', 'both']).withMessage('Choose a learning or teaching path.'),
  body('phone').optional({ checkFalsy: true }).isMobilePhone('any').withMessage('Enter a valid phone number.'),
  body('location').optional().trim().isLength({ max: 100 }),
  validate
], registerProfile);

router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
  validate
], ctrl.login);

router.post('/logout', ctrl.logout);
router.post('/refresh', ctrl.refreshToken);
router.post('/forgot-password', [body('email').isEmail().normalizeEmail(), validate], ctrl.forgotPassword);
router.post('/reset-password/:token', [
  body('password').isLength({ min: 8 }).matches(/[A-Z]/).withMessage('Password must include an uppercase letter.')
    .matches(/[0-9]/).withMessage('Password must include a number.'),
  validate
], ctrl.resetPassword);
router.get('/verify-email/:token', ctrl.verifyEmail);

// Protected
router.get('/me', protect, ctrl.getMe);
router.put('/me', protect, [
  body('fullName').optional().trim().isLength({min:2}),
  body('phone').optional().isMobilePhone('en-IN'),
  body('location').optional().trim(),
  validate
], ctrl.updateProfile);
router.put('/me/password', protect, [
  body('currentPassword').notEmpty(),
  body('newPassword').isLength({min:8}).custom((val, {req}) => val !== req.body.currentPassword).withMessage('New password must be different'),
  validate
], ctrl.changePassword);
router.post('/me/avatar', protect, ctrl.uploadAvatar); // Multer handled in controller

export default router;
