import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import pool from '../../config/db.js';
import { safeOriginalName, verifyFileSignature } from '../../middleware/secureUploads.js';
import { sendVerificationEmail } from '../../services/email.service.js';
import { storeTeacherDocuments } from '../../services/teacherDocuments.js';

const validationError = (message) => Object.assign(new Error(message), { statusCode: 400 });

const parseJson = (value, fallback) => {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    throw validationError('One of the submitted form fields is invalid.');
  }
};

const listOfStrings = (value, label, maximum = 20) => {
  const parsed = parseJson(value, []);
  if (!Array.isArray(parsed) || parsed.length > maximum) {
    throw validationError(`${label} must contain no more than ${maximum} items.`);
  }

  const seen = new Set();
  return parsed.map((item) => {
    if (typeof item === 'string') return { name: item.trim(), categoryId: null };
    if (!item || typeof item.name !== 'string') throw validationError(`${label} contains an invalid item.`);
    return { name: item.name.trim(), categoryId: Number(item.categoryId) || null };
  }).filter((item) => {
    if (!item.name) return false;
    const key = item.name.toLocaleLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const textList = (value, label, maximum = 20) => {
  const parsed = parseJson(value, []);
  if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== 'string' || item.length > 120) || parsed.length > maximum) {
    throw validationError(`${label} is invalid.`);
  }
  return [...new Set(parsed.map((item) => item.trim()).filter(Boolean))];
};

const validDateOrNull = (value, fieldName) => {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`)) ||
      new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value) {
    throw validationError(`${fieldName} must be a valid date.`);
  }
  return value;
};

const boundedNumberOrNull = (value, fieldName, minimum, maximum, integer = false) => {
  if (value === '' || value === undefined || value === null) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < minimum || parsed > maximum || (integer && !Number.isInteger(parsed))) {
    throw validationError(`${fieldName} is outside the allowed range.`);
  }
  return parsed;
};

const validateEvidenceLinks = (value) => {
  const parsed = parseJson(value, []);
  if (!Array.isArray(parsed) || parsed.length > 10) throw validationError('Alternative evidence is invalid.');
  return parsed.map((entry) => {
    if (!entry || typeof entry.url !== 'string' || entry.url.length > 500) {
      throw validationError('Each alternative evidence item must have a valid URL.');
    }
    let url;
    try {
      url = new URL(entry.url);
    } catch {
      throw validationError('Alternative evidence URLs must use HTTPS.');
    }
    if (url.protocol !== 'https:') throw validationError('Alternative evidence URLs must use HTTPS.');
    return { type: String(entry.type || 'portfolio').slice(0, 40), url: url.toString() };
  });
};

const assertSupportedFile = (file, imageOnly = false) => {
  if (!verifyFileSignature(file) || (imageOnly && !file.mimetype.startsWith('image/'))) {
    throw validationError(`${safeOriginalName(file.originalname)} does not match an allowed file type.`);
  }
};

const persistSkills = async (connection, userId, type, skills) => {
  for (const skill of skills) {
    if (skill.name.length > 150) throw validationError('Skill names must be 150 characters or fewer.');
    let categoryId = skill.categoryId;
    if (categoryId) {
      const [categories] = await connection.execute(
        'SELECT id FROM skill_categories WHERE id = ? AND is_active = TRUE',
        [categoryId]
      );
      if (!categories.length) throw validationError('Please choose a valid skill category.');
    } else {
      const [categories] = await connection.execute(
        'SELECT id FROM skill_categories WHERE is_active = TRUE ORDER BY sort_order, id LIMIT 1'
      );
      if (!categories.length) throw new Error('No active skill categories are configured.');
      categoryId = categories[0].id;
    }
    await connection.execute(
      'INSERT INTO user_skills (user_id, category_id, skill_name, type) VALUES (?, ?, ?, ?)',
      [userId, categoryId, skill.name, type]
    );
  }
};

const setAuthCookies = (res, user, emailVerificationSent, status = 200) => {
  const accessToken = jwt.sign(
    { id: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN }
  );
  const refreshToken = jwt.sign(
    { id: user.id, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN }
  );
  const cookie = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/'
  };
  res.cookie('token', accessToken, { ...cookie, maxAge: 15 * 60 * 1000 });
  res.cookie('refreshToken', refreshToken, { ...cookie, maxAge: 30 * 24 * 60 * 60 * 1000 });
  return res.status(status).json({
    success: true,
    message: emailVerificationSent
      ? 'Account created. Check your email to verify your address. Teacher tools unlock after review.'
      : 'Account created. Email verification could not be sent; ask an administrator to configure email delivery. Teacher tools unlock after review.',
    data: {
      user: { id: user.id, fullName: user.fullName, email: user.email, role: user.role, accountType: user.accountType },
      teacherVerificationStatus: user.teacherVerificationStatus,
      emailVerificationSent
    }
  });
};

export const registerProfile = async (req, res, next) => {
  let connection;
  let transactionOpen = false;
  try {
    connection = await pool.getConnection();
    const accountType = req.body.accountType;
    if (!['learn', 'teach', 'both'].includes(accountType)) throw validationError('Choose whether you want to learn, teach, or both.');

    const learningSkills = listOfStrings(req.body.learningSkills, 'Learning skills');
    const teachingSkills = listOfStrings(req.body.teachingSkills, 'Teaching skills');
    const documentsMetadata = parseJson(req.body.documentsMetadata, []);
    const alternativeEvidence = validateEvidenceLinks(req.body.alternativeEvidence);
    const learnerAge = boundedNumberOrNull(req.body.age, 'Age', 13, 120, true);
    const learningHours = boundedNumberOrNull(req.body.learningHours, 'Available learning hours', 0, 168);
    const teachingHours = boundedNumberOrNull(req.body.teachingHours, 'Available teaching hours', 0, 168);
    const experienceYears = boundedNumberOrNull(req.body.experienceYears, 'Experience years', 0, 80, true) ?? 0;
    const feeAmount = boundedNumberOrNull(req.body.feeAmount, 'Teaching fee', 0, 10000000);
    const teacherDocuments = req.files?.documents || [];
    const profilePicture = req.files?.profilePicture?.[0];
    if (!Array.isArray(documentsMetadata)) throw validationError('Document details must be a list.');
    if (teachingSkills.length > 10 || learningSkills.length > 10) throw validationError('Choose up to 10 skills in each section.');
    if ((accountType === 'learn' || accountType === 'both') && !learningSkills.length) {
      throw validationError('Choose at least one skill you want to learn.');
    }
    if ((accountType === 'teach' || accountType === 'both') && !teachingSkills.length) {
      throw validationError('Choose at least one skill you want to teach.');
    }
    if (req.body.feeType === 'paid' && feeAmount === null) throw validationError('Enter your expected teaching fee.');
    if ((accountType === 'teach' || accountType === 'both') &&
        (!String(req.body.teachingReason || '').trim() || String(req.body.teachingReason).length > 4000)) {
      throw validationError('Explain why you want to teach this skill (up to 4,000 characters).');
    }
    if (String(req.body.learningGoals || '').length > 10000) {
      throw validationError('Learning goals must be 10,000 characters or fewer.');
    }
    if (teacherDocuments.length && documentsMetadata.length !== teacherDocuments.length) {
      throw validationError('Document details must match the uploaded files.');
    }
    if ((accountType === 'teach' || accountType === 'both') &&
        !teacherDocuments.length && !alternativeEvidence.length && req.body.manualAssessment !== 'true') {
      throw validationError('Add supporting evidence, a portfolio link, or request a practical skill assessment.');
    }

    await connection.beginTransaction();
    transactionOpen = true;
    const [existing] = await connection.execute('SELECT id FROM users WHERE email = ?', [req.body.email]);
    if (existing.length) throw Object.assign(validationError('Email already registered.'), { statusCode: 409 });

    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const [userResult] = await connection.execute(
      `INSERT INTO users (full_name, email, password_hash, phone, location, verification_token, verification_token_expires)
       VALUES (?, ?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 24 HOUR))`,
      [
        req.body.fullName.trim(),
        req.body.email.trim().toLowerCase(),
        passwordHash,
        req.body.phone?.trim() || null,
        req.body.location?.trim() || null,
        verificationToken
      ]
    );
    const userId = userResult.insertId;

    if (profilePicture) {
      assertSupportedFile(profilePicture, true);
      await connection.execute(
        `INSERT INTO profile_images (user_id, mime_type, file_data) VALUES (?, ?, ?)`,
        [userId, profilePicture.mimetype, profilePicture.buffer]
      );
    }

    if (accountType === 'learn' || accountType === 'both') {
      await connection.execute(
        `INSERT INTO learner_profiles
          (user_id, age, educational_qualification, current_skill_level, preferred_learning_method,
           available_learning_hours, preferred_language, learning_goals)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          learnerAge,
          String(req.body.education || '').trim().slice(0, 150) || null,
          ['beginner', 'intermediate', 'advanced'].includes(req.body.learningLevel) ? req.body.learningLevel : 'beginner',
          ['online', 'offline', 'both'].includes(req.body.learningMethod) ? req.body.learningMethod : 'both',
          learningHours,
          String(req.body.learningLanguage || '').trim().slice(0, 80) || null,
          String(req.body.learningGoals || '').trim() || null
        ]
      );
      await persistSkills(connection, userId, 'learn', learningSkills);
    }

    let teacherVerificationStatus = null;
    if (accountType === 'teach' || accountType === 'both') {
      const teacherTopics = textList(req.body.topics, 'Teaching topics');
      const teacherLanguages = textList(req.body.languages, 'Languages');
      const teachingMethod = ['online', 'offline', 'both'].includes(req.body.teachingMethod) ? req.body.teachingMethod : 'online';
      const feeType = req.body.feeType === 'paid' ? 'paid' : 'free';
      teacherVerificationStatus = 'pending_review';

      await connection.execute(
        `INSERT INTO teacher_profiles
          (user_id, educational_qualification, experience_years, current_skill_level, teaching_reason,
           teaching_topics, preferred_teaching_method, available_teaching_hours, languages, fee_type,
           fee_amount, verification_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          String(req.body.education || '').trim().slice(0, 150) || null,
          experienceYears,
          ['beginner', 'intermediate', 'advanced', 'expert'].includes(req.body.teacherLevel) ? req.body.teacherLevel : 'intermediate',
          String(req.body.teachingReason || '').trim(),
          JSON.stringify(teacherTopics),
          teachingMethod,
          teachingHours,
          JSON.stringify(teacherLanguages),
          feeType,
          feeType === 'paid' ? feeAmount : null,
          teacherVerificationStatus
        ]
      );

      const [applicationResult] = await connection.execute(
        `INSERT INTO teacher_applications
          (user_id, primary_skill, course_or_training, training_institution, course_completed_on,
           education, experience_years, skill_level, teaching_reason, topics, teaching_method,
           available_hours, languages, fee_type, fee_amount, alternative_evidence, manual_assessment_requested)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          userId,
          teachingSkills[0].name,
          String(req.body.courseOrTraining || '').trim().slice(0, 200) || null,
          String(req.body.trainingInstitution || '').trim().slice(0, 200) || null,
          validDateOrNull(req.body.courseCompletedOn, 'Course completion date'),
          String(req.body.education || '').trim().slice(0, 150) || null,
          experienceYears,
          ['beginner', 'intermediate', 'advanced', 'expert'].includes(req.body.teacherLevel) ? req.body.teacherLevel : 'intermediate',
          String(req.body.teachingReason || '').trim(),
          JSON.stringify(teacherTopics),
          teachingMethod,
          teachingHours,
          JSON.stringify(teacherLanguages),
          feeType,
          feeType === 'paid' ? feeAmount : null,
          JSON.stringify(alternativeEvidence),
          req.body.manualAssessment === 'true'
        ]
      );
      await persistSkills(connection, userId, 'teach', teachingSkills);
      await storeTeacherDocuments(connection, userId, applicationResult.insertId, teacherDocuments, documentsMetadata);

      const [admins] = await connection.execute('SELECT user_id FROM admin_users');
      for (const admin of admins) {
        await connection.execute(
          `INSERT INTO notifications (user_id, type, title, body, reference_id, reference_type, action_url)
           VALUES (?, 'teacher_application', 'Teacher application needs review', ?, ?, 'teacher_application', '/dashboard.html?view=verification')`,
          [admin.user_id, `A teacher application for ${teachingSkills[0].name} is waiting for review.`, applicationResult.insertId]
        );
      }
    }

    await connection.commit();
    transactionOpen = false;
    let emailVerificationSent = false;
    try {
      const delivery = await sendVerificationEmail(req.body.email.trim().toLowerCase(), verificationToken);
      emailVerificationSent = delivery.sent;
      if (!emailVerificationSent) console.warn('Verification email not sent because SMTP is not configured.');
    } catch (emailError) {
      console.error('Verification email delivery failed:', emailError.message);
    }
    return setAuthCookies(res, {
      id: userId,
      fullName: req.body.fullName.trim(),
      email: req.body.email.trim().toLowerCase(),
      role: 'user',
      accountType,
      teacherVerificationStatus
    }, emailVerificationSent, 201);
  } catch (err) {
    if (transactionOpen) await connection.rollback();
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: 'Email already registered.' });
    }
    if (err.statusCode) return res.status(err.statusCode).json({ success: false, message: err.message });
    next(err);
  } finally {
    if (connection) connection.release();
  }
};
