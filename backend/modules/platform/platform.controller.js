import pool from '../../config/db.js';
import { sendTeacherDecisionEmail } from '../../services/email.service.js';
import { storeTeacherDocuments } from '../../services/teacherDocuments.js';
import { safeOriginalName, verifyFileSignature } from '../../middleware/secureUploads.js';

const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });
const oneOf = (value, values, fallback) => values.includes(value) ? value : fallback;

const decodeList = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const getAdminStats = async () => {
  const [rows] = await pool.execute(
    `SELECT
      (SELECT COUNT(*) FROM users) AS totalUsers,
      (SELECT COUNT(*) FROM learner_profiles) AS totalLearners,
      (SELECT COUNT(*) FROM teacher_profiles) AS totalTeachers,
      (SELECT COUNT(*) FROM teacher_profiles WHERE verification_status = 'approved') AS verifiedTeachers,
      (SELECT COUNT(*) FROM teacher_applications WHERE status = 'pending_review') AS pendingApplications,
      (SELECT COUNT(*) FROM courses) AS totalCourses,
      (SELECT COUNT(*) FROM learning_sessions WHERE status IN ('scheduled', 'in-progress')) AS activeSessions,
      (SELECT COUNT(*) FROM learning_sessions WHERE status = 'completed') AS completedSessions`
  );
  return rows[0];
};

export const getSkills = async (req, res, next) => {
  try {
    const [categories] = await pool.execute(
      'SELECT id, name, slug, icon, description FROM skill_categories WHERE is_active = TRUE ORDER BY sort_order, name'
    );
    return res.json({ success: true, data: { categories } });
  } catch (error) {
    return next(error);
  }
};

export const getHomeSummary = async (req, res, next) => {
  try {
    const [[stats]] = await pool.execute(
      `SELECT
        (SELECT COUNT(*) FROM users WHERE status = 'active') AS totalUsers,
        (SELECT COUNT(DISTINCT skill_name) FROM user_skills WHERE is_active = TRUE) AS totalSkills,
        (SELECT COUNT(*) FROM learning_sessions WHERE status = 'completed') AS completedSessions`
    );
    const [testimonials] = await pool.execute(
      `SELECT r.rating, r.review_text AS quote, u.full_name AS reviewerName
       FROM reviews r
       JOIN users u ON u.id = r.reviewer_id
       WHERE r.is_public = TRUE AND r.review_text IS NOT NULL AND CHAR_LENGTH(TRIM(r.review_text)) > 0
       ORDER BY r.created_at DESC
       LIMIT 3`
    );
    return res.json({ success: true, data: { stats, testimonials } });
  } catch (error) {
    return next(error);
  }
};

export const findTeachers = async (req, res, next) => {
  try {
    const skill = String(req.query.skill || '').trim().slice(0, 150);
    const category = String(req.query.category || '').trim().slice(0, 100);
    const location = String(req.query.location || '').trim().slice(0, 100);
    const language = String(req.query.language || '').trim().slice(0, 80);
    const method = ['online', 'offline'].includes(req.query.method) ? req.query.method : '';
    const minimumExperience = Number.isFinite(Number(req.query.experience)) ? Math.max(0, Math.min(80, Number(req.query.experience))) : 0;
    const minimumRating = Number.isFinite(Number(req.query.rating)) ? Math.max(0, Math.min(5, Number(req.query.rating))) : 0;
    const availableHours = Number.isFinite(Number(req.query.availableHours)) ? Math.max(0, Math.min(168, Number(req.query.availableHours))) : 0;
    const [teachers] = await pool.execute(
      `SELECT u.id, u.full_name AS fullName, u.location, u.bio,
        tp.educational_qualification AS education, tp.experience_years AS experienceYears,
        tp.current_skill_level AS skillLevel, tp.preferred_teaching_method AS teachingMethod,
        tp.available_teaching_hours AS availableHours, tp.languages,
        tp.fee_type AS feeType, tp.fee_amount AS feeAmount,
        COALESCE(AVG(r.rating), 0) AS rating,
        GROUP_CONCAT(DISTINCT us.skill_name ORDER BY us.skill_name SEPARATOR ', ') AS skills
       FROM teacher_profiles tp
       JOIN users u ON u.id = tp.user_id AND u.status = 'active'
       JOIN user_skills us ON us.user_id = u.id AND us.type = 'teach' AND us.is_active = TRUE
       JOIN skill_categories sc ON sc.id = us.category_id
       LEFT JOIN reviews r ON r.reviewee_id = u.id
       WHERE tp.verification_status = 'approved'
         AND (? = '' OR us.skill_name LIKE CONCAT('%', ?, '%'))
         AND (? = '' OR sc.name = ?)
         AND (? = '' OR u.location LIKE CONCAT('%', ?, '%'))
         AND (? = '' OR tp.preferred_teaching_method = 'both' OR tp.preferred_teaching_method = ?)
         AND (? = '' OR JSON_CONTAINS(tp.languages, JSON_QUOTE(?)))
         AND tp.experience_years >= ?
         AND COALESCE(tp.available_teaching_hours, 0) >= ?
       GROUP BY u.id, tp.user_id, tp.educational_qualification, tp.experience_years,
         tp.current_skill_level, tp.preferred_teaching_method, tp.available_teaching_hours,
         tp.languages, tp.fee_type, tp.fee_amount
       HAVING COALESCE(AVG(r.rating), 0) >= ?
       ORDER BY rating DESC, tp.experience_years DESC
       LIMIT 50`,
      [skill, skill, category, category, location, location, method, method, language, language, minimumExperience, availableHours, minimumRating]
    );
    return res.json({
      success: true,
      data: {
        teachers: teachers.map((teacher) => ({
          ...teacher,
          verified: true,
          avatarUrl: `/api/platform/users/${teacher.id}/avatar`,
          languages: decodeList(teacher.languages),
          skills: teacher.skills ? teacher.skills.split(', ') : []
        }))
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const findLearners = async (req, res, next) => {
  try {
    const skill = String(req.query.skill || '').trim().slice(0, 150);
    const category = String(req.query.category || '').trim().slice(0, 100);
    const location = String(req.query.location || '').trim().slice(0, 100);
    const method = ['online', 'offline'].includes(req.query.method) ? req.query.method : '';
    const [learners] = await pool.execute(
      `SELECT u.id, u.full_name AS fullName, u.location,
        lp.current_skill_level AS skillLevel, lp.preferred_learning_method AS learningMethod,
        lp.available_learning_hours AS availableHours, lp.preferred_language AS preferredLanguage,
        GROUP_CONCAT(DISTINCT us.skill_name ORDER BY us.skill_name SEPARATOR ', ') AS skills
       FROM learner_profiles lp
       JOIN users u ON u.id = lp.user_id AND u.status = 'active'
       JOIN user_skills us ON us.user_id = u.id AND us.type = 'learn' AND us.is_active = TRUE
       JOIN skill_categories sc ON sc.id = us.category_id
       WHERE (? = '' OR us.skill_name LIKE CONCAT('%', ?, '%'))
         AND (? = '' OR sc.name = ?)
         AND (? = '' OR u.location LIKE CONCAT('%', ?, '%'))
         AND (? = '' OR lp.preferred_learning_method IN (?, 'both'))
       GROUP BY u.id, lp.current_skill_level, lp.preferred_learning_method,
         lp.available_learning_hours, lp.preferred_language
       ORDER BY u.created_at DESC
       LIMIT 50`,
      [skill, skill, category, category, location, location, method, method]
    );
    return res.json({
      success: true,
      data: {
        learners: learners.map((learner) => ({
          ...learner,
          skills: learner.skills ? learner.skills.split(', ') : []
        }))
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const findSkillExchanges = async (req, res, next) => {
  try {
    const [matches] = await pool.execute(
      `SELECT DISTINCT a.id AS firstUserId, a.full_name AS firstName, a.location AS firstLocation,
        at.skill_name AS firstTeaches, al.skill_name AS firstWants,
        b.id AS secondUserId, b.full_name AS secondName, b.location AS secondLocation
       FROM users a
       JOIN learner_profiles alp ON alp.user_id = a.id
       JOIN teacher_profiles atp ON atp.user_id = a.id AND atp.verification_status = 'approved'
       JOIN user_skills at ON at.user_id = a.id AND at.type = 'teach' AND at.is_active = TRUE
       JOIN user_skills al ON al.user_id = a.id AND al.type = 'learn' AND al.is_active = TRUE
       JOIN user_skills bl ON bl.user_id > a.id AND bl.type = 'learn' AND bl.is_active = TRUE
         AND LOWER(bl.skill_name) = LOWER(at.skill_name)
       JOIN users b ON b.id = bl.user_id AND b.status = 'active'
       JOIN learner_profiles blp ON blp.user_id = b.id
       JOIN teacher_profiles btp ON btp.user_id = b.id AND btp.verification_status = 'approved'
       JOIN user_skills bt ON bt.user_id = b.id AND bt.type = 'teach' AND bt.is_active = TRUE
         AND LOWER(bt.skill_name) = LOWER(al.skill_name)
       WHERE a.status = 'active'
       ORDER BY a.id, b.id
       LIMIT 50`
    );
    return res.json({ success: true, data: { exchanges: matches } });
  } catch (error) {
    return next(error);
  }
};

export const listCourses = async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim().slice(0, 150);
    const category = String(req.query.category || '').trim().slice(0, 100);
    const level = ['beginner', 'intermediate', 'advanced'].includes(req.query.level) ? req.query.level : '';
    const method = ['online', 'offline'].includes(req.query.method) ? req.query.method : '';
    const [courses] = await pool.execute(
      `SELECT l.id, l.title, l.description, l.level, l.method, l.price_type AS feeType,
        l.price_amount AS feeAmount, l.session_duration_minutes AS durationMinutes,
        l.max_learners AS maxLearners, l.language, l.location, l.rating_avg AS rating,
        cd.learning_objectives AS learningObjectives, cd.prerequisites, cd.duration_weeks AS durationWeeks,
        cd.session_count AS sessionCount, cd.cover_image_url AS coverImageUrl,
        u.id AS teacherId, u.full_name AS teacherName, u.location AS teacherLocation,
        c.name AS category, c.slug AS categorySlug
       FROM teaching_listings l
       JOIN courses cd ON cd.listing_id = l.id
       JOIN teacher_profiles tp ON tp.user_id = l.teacher_id AND tp.verification_status = 'approved'
       JOIN users u ON u.id = l.teacher_id AND u.status = 'active'
       JOIN skill_categories c ON c.id = l.category_id
       WHERE l.status = 'published'
         AND (? = '' OR l.title LIKE CONCAT('%', ?, '%') OR l.description LIKE CONCAT('%', ?, '%') OR c.name LIKE CONCAT('%', ?, '%'))
         AND (? = '' OR c.name = ?)
         AND (? = '' OR l.level = ?)
         AND (? = '' OR l.method IN (?, 'hybrid'))
       ORDER BY l.rating_avg DESC, l.created_at DESC
       LIMIT 50`,
      [search, search, search, search, category, category, level, level, method, method]
    );
    return res.json({ success: true, data: { courses } });
  } catch (error) {
    return next(error);
  }
};

export const getCourseDetails = async (req, res, next) => {
  try {
    const courseId = Number(req.params.courseId);
    if (!Number.isInteger(courseId) || courseId < 1) throw httpError(400, 'Invalid course id.');
    const [courses] = await pool.execute(
      `SELECT l.id, l.title, l.description, l.level, l.method, l.price_type AS feeType,
        l.price_amount AS feeAmount, l.session_duration_minutes AS durationMinutes,
        l.language, l.location, c.name AS category, u.id AS teacherId,
        u.full_name AS teacherName, cd.learning_objectives AS learningObjectives,
        cd.prerequisites, cd.duration_weeks AS durationWeeks, cd.session_count AS sessionCount,
        cd.cover_image_url AS coverImageUrl
       FROM teaching_listings l
       JOIN courses cd ON cd.listing_id = l.id
       JOIN teacher_profiles tp ON tp.user_id = l.teacher_id AND tp.verification_status = 'approved'
       JOIN users u ON u.id = l.teacher_id AND u.status = 'active'
       JOIN skill_categories c ON c.id = l.category_id
       WHERE l.id = ? AND l.status = 'published'`,
      [courseId]
    );
    if (!courses.length) throw httpError(404, 'Course not found.');
    const [modules] = await pool.execute(
      `SELECT id, title, description, resource_url AS resourceUrl, duration_minutes AS durationMinutes,
        sort_order AS sortOrder
       FROM course_modules WHERE course_id = ? AND is_published = TRUE ORDER BY sort_order, id`,
      [courseId]
    );
    return res.json({ success: true, data: { course: courses[0], modules } });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
};

export const createCourseModule = async (req, res, next) => {
  try {
    const courseId = Number(req.params.courseId);
    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    const duration = req.body.durationMinutes ? Number(req.body.durationMinutes) : null;
    const resourceUrl = String(req.body.resourceUrl || '').trim();
    if (!Number.isInteger(courseId) || courseId < 1 || title.length < 3 || title.length > 200 ||
        description.length > 10000 || resourceUrl.length > 500 ||
        (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 600))) {
      throw httpError(400, 'Enter a valid module title, description, and duration.');
    }
    if (resourceUrl) {
      let parsedUrl;
      try {
        parsedUrl = new URL(resourceUrl);
      } catch {
        throw httpError(400, 'Learning resource links must use HTTPS.');
      }
      if (parsedUrl.protocol !== 'https:') throw httpError(400, 'Learning resource links must use HTTPS.');
    }
    const [owners] = await pool.execute(
      `SELECT l.id FROM teaching_listings l
       JOIN teacher_profiles tp ON tp.user_id = l.teacher_id AND tp.verification_status = 'approved'
       WHERE l.id = ? AND l.teacher_id = ?`,
      [courseId, req.user.id]
    );
    if (!owners.length) throw httpError(403, 'Only the verified course teacher can add course modules.');
    const [orderRows] = await pool.execute(
      'SELECT COALESCE(MAX(sort_order), 0) + 1 AS nextOrder FROM course_modules WHERE course_id = ?',
      [courseId]
    );
    const [result] = await pool.execute(
      `INSERT INTO course_modules (course_id, title, description, resource_url, duration_minutes, sort_order)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [courseId, title, description || null, resourceUrl || null, duration, orderRows[0].nextOrder]
    );
    return res.status(201).json({ success: true, message: 'Course module added.', data: { moduleId: result.insertId } });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
};

export const listMyEnrollments = async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      `SELECT e.id AS enrollmentId, e.course_id AS courseId, e.status AS enrollmentStatus,
        e.progress_percent AS progressPercent, e.enrolled_at AS enrolledAt, e.completed_at AS completedAt,
        l.title, l.description, l.level, l.method, u.full_name AS teacherName,
        cm.id AS moduleId, cm.title AS moduleTitle, cm.description AS moduleDescription,
        cm.resource_url AS resourceUrl, cm.sort_order AS sortOrder, lp.status AS moduleStatus
       FROM enrollments e
       JOIN teaching_listings l ON l.id = e.course_id
       JOIN users u ON u.id = l.teacher_id
       LEFT JOIN course_modules cm ON cm.course_id = e.course_id AND cm.is_published = TRUE
       LEFT JOIN learning_progress lp ON lp.enrollment_id = e.id AND lp.module_id = cm.id
       WHERE e.learner_id = ? AND e.status != 'cancelled'
       ORDER BY e.enrolled_at DESC, cm.sort_order, cm.id`,
      [req.user.id]
    );
    const grouped = new Map();
    for (const row of rows) {
      if (!grouped.has(row.enrollmentId)) {
        grouped.set(row.enrollmentId, {
          enrollmentId: row.enrollmentId,
          courseId: row.courseId,
          enrollmentStatus: row.enrollmentStatus,
          progressPercent: Number(row.progressPercent),
          enrolledAt: row.enrolledAt,
          completedAt: row.completedAt,
          title: row.title,
          description: row.description,
          level: row.level,
          method: row.method,
          teacherName: row.teacherName,
          modules: []
        });
      }
      if (row.moduleId) {
        grouped.get(row.enrollmentId).modules.push({
          id: row.moduleId,
          title: row.moduleTitle,
          description: row.moduleDescription,
          resourceUrl: row.resourceUrl,
          sortOrder: row.sortOrder,
          status: row.moduleStatus || 'not_started'
        });
      }
    }
    return res.json({ success: true, data: { enrollments: [...grouped.values()] } });
  } catch (error) {
    return next(error);
  }
};

export const updateLearningProgress = async (req, res, next) => {
  let connection;
  let transactionOpen = false;
  try {
    const courseId = Number(req.params.courseId);
    const moduleId = Number(req.params.moduleId);
    const status = req.body.status;
    const assignmentSubmission = String(req.body.assignmentSubmission || '').trim();
    if (!Number.isInteger(courseId) || courseId < 1 || !Number.isInteger(moduleId) || moduleId < 1 ||
        !['in_progress', 'completed'].includes(status) || assignmentSubmission.length > 4000) {
      throw httpError(400, 'Progress status or assignment response is invalid.');
    }
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionOpen = true;
    const [enrollments] = await connection.execute(
      `SELECT id FROM enrollments WHERE learner_id = ? AND course_id = ? AND status = 'active' FOR UPDATE`,
      [req.user.id, courseId]
    );
    if (!enrollments.length) throw httpError(403, 'Enroll in this course before updating progress.');
    const [modules] = await connection.execute(
      'SELECT id FROM course_modules WHERE id = ? AND course_id = ? AND is_published = TRUE',
      [moduleId, courseId]
    );
    if (!modules.length) throw httpError(404, 'Course module not found.');
    await connection.execute(
      `INSERT INTO learning_progress (enrollment_id, module_id, status, completed_at, assignment_submission)
       VALUES (?, ?, ?, IF(? = 'completed', NOW(), NULL), ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status), completed_at = VALUES(completed_at),
         assignment_submission = VALUES(assignment_submission)`,
      [enrollments[0].id, moduleId, status, status, assignmentSubmission || null]
    );
    const [[totals]] = await connection.execute(
      `SELECT COUNT(*) AS total,
        SUM(CASE WHEN lp.status = 'completed' THEN 1 ELSE 0 END) AS completed
       FROM course_modules cm
       LEFT JOIN learning_progress lp ON lp.module_id = cm.id AND lp.enrollment_id = ?
       WHERE cm.course_id = ? AND cm.is_published = TRUE`,
      [enrollments[0].id, courseId]
    );
    const progressPercent = totals.total ? Math.round((Number(totals.completed) / Number(totals.total)) * 10000) / 100 : 0;
    const courseComplete = Number(totals.total) > 0 && Number(totals.completed) === Number(totals.total);
    await connection.execute(
      `UPDATE enrollments SET progress_percent = ?, status = ?, completed_at = ?
       WHERE id = ?`,
      [
        progressPercent,
        courseComplete ? 'completed' : 'active',
        courseComplete ? new Date() : null,
        enrollments[0].id
      ]
    );
    if (courseComplete) {
      await connection.execute(
        `INSERT INTO user_badges (user_id, badge_id)
         SELECT ?, id FROM badges WHERE slug = 'course-completed'
         ON DUPLICATE KEY UPDATE earned_at = earned_at`,
        [req.user.id]
      );
    }
    await connection.commit();
    transactionOpen = false;
    return res.json({
      success: true,
      message: courseComplete ? 'Course completed. Congratulations!' : 'Learning progress saved.',
      data: { progressPercent, courseComplete }
    });
  } catch (error) {
    if (transactionOpen) await connection.rollback();
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};

export const createCourse = async (req, res, next) => {
  let connection;
  let transactionOpen = false;
  try {
    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    const categoryId = Number(req.body.categoryId);
    const level = oneOf(req.body.level, ['beginner', 'intermediate', 'advanced'], null);
    const method = oneOf(req.body.method, ['online', 'offline', 'hybrid'], null);
    const feeType = oneOf(req.body.feeType, ['free', 'paid'], null);
    const price = req.body.feeAmount === '' || req.body.feeAmount === undefined ? 0 : Number(req.body.feeAmount);
    const duration = Number(req.body.durationMinutes || 60);
    const maxLearners = Number(req.body.maxLearners || 1);
    const durationWeeks = Number(req.body.durationWeeks || 1);
    const sessionCount = Number(req.body.sessionCount || 1);
    let objectives;
    try {
      objectives = typeof req.body.learningObjectives === 'string'
        ? JSON.parse(req.body.learningObjectives)
        : req.body.learningObjectives;
    } catch {
      throw httpError(400, 'Learning objectives must be a list.');
    }
    if (title.length < 4 || title.length > 200 || description.length < 20 || description.length > 10000) {
      throw httpError(400, 'Course title and description are required.');
    }
    if (!categoryId || !level || !method || !feeType || !Number.isFinite(price) || price < 0 ||
        !Number.isInteger(duration) || duration < 15 || duration > 600 ||
        !Number.isInteger(maxLearners) || maxLearners < 1 || maxLearners > 100 ||
        !Number.isInteger(durationWeeks) || durationWeeks < 1 || durationWeeks > 52 ||
        !Number.isInteger(sessionCount) || sessionCount < 1 || sessionCount > 500 ||
        !Array.isArray(objectives) || objectives.length < 1 || objectives.length > 20 ||
        objectives.some((objective) => typeof objective !== 'string' || !objective.trim() || objective.length > 300)) {
      throw httpError(400, 'Check the course category, format, level, fee, duration, and learner limit.');
    }

    const [teachers] = await pool.execute(
      'SELECT verification_status FROM teacher_profiles WHERE user_id = ?',
      [req.user.id]
    );
    if (teachers[0]?.verification_status !== 'approved') {
      throw httpError(403, 'Only approved teachers can publish courses.');
    }
    const [categories] = await pool.execute('SELECT id FROM skill_categories WHERE id = ? AND is_active = TRUE', [categoryId]);
    if (!categories.length) throw httpError(400, 'Choose an active course category.');

    const coverImageUrl = String(req.body.coverImageUrl || '').trim();
    if (coverImageUrl) {
      let imageUrl;
      try {
        imageUrl = new URL(coverImageUrl);
      } catch {
        throw httpError(400, 'Course image links must use HTTPS.');
      }
      if (imageUrl.protocol !== 'https:') throw httpError(400, 'Course image links must use HTTPS.');
    }
    if (coverImageUrl.length > 500) throw httpError(400, 'Course image links must be 500 characters or fewer.');

    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionOpen = true;
    const [result] = await connection.execute(
      `INSERT INTO teaching_listings
        (teacher_id, category_id, title, description, method, level, price_type, price_amount,
         session_duration_minutes, max_learners, language, location, is_online, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published')`,
      [
        req.user.id, categoryId, title, description, method, level, feeType, feeType === 'paid' ? price : 0,
        duration, maxLearners, String(req.body.language || 'English').trim().slice(0, 50),
        req.user.location || null, method !== 'offline'
      ]
    );
    await connection.execute(
      `INSERT INTO courses
        (listing_id, learning_objectives, prerequisites, cover_image_url, duration_weeks, session_count)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        result.insertId,
        JSON.stringify(objectives.map((objective) => objective.trim())),
        String(req.body.prerequisites || '').trim().slice(0, 4000) || null,
        coverImageUrl.slice(0, 500) || null,
        durationWeeks,
        sessionCount
      ]
    );
    await connection.commit();
    transactionOpen = false;
    return res.status(201).json({ success: true, message: 'Course published.', data: { courseId: result.insertId } });
  } catch (error) {
    if (transactionOpen) await connection.rollback();
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};

export const createLearningRequest = async (req, res, next) => {
  let connection;
  let transactionOpen = false;
  try {
    connection = await pool.getConnection();
    const listingId = Number(req.body.listingId);
    const message = String(req.body.message || '').trim();
    if (!Number.isInteger(listingId) || listingId < 1 || message.length > 2000) {
      throw httpError(400, 'Choose a course and enter a message of up to 2,000 characters.');
    }
    const [learners] = await connection.execute('SELECT user_id FROM learner_profiles WHERE user_id = ?', [req.user.id]);
    if (!learners.length) throw httpError(403, 'Create a learner profile before requesting a course.');
    const [listings] = await connection.execute(
      `SELECT l.id, l.teacher_id, l.title
       FROM teaching_listings l
       JOIN courses c ON c.listing_id = l.id
       JOIN teacher_profiles tp ON tp.user_id = l.teacher_id AND tp.verification_status = 'approved'
       WHERE l.id = ? AND l.status = 'published'`,
      [listingId]
    );
    if (!listings.length) throw httpError(404, 'That course is not available.');
    const listing = listings[0];
    if (listing.teacher_id === req.user.id) throw httpError(400, 'You cannot request your own course.');

    await connection.beginTransaction();
    transactionOpen = true;
    const [existing] = await connection.execute(
      `SELECT id FROM learning_requests
       WHERE learner_id = ? AND listing_id = ? AND status IN ('pending', 'accepted')
       LIMIT 1`,
      [req.user.id, listingId]
    );
    if (existing.length) throw httpError(409, 'You already have an active request for this course.');

    const [result] = await connection.execute(
      `INSERT INTO learning_requests (learner_id, listing_id, teacher_id, message)
       VALUES (?, ?, ?, ?)`,
      [req.user.id, listingId, listing.teacher_id, message || null]
    );
    await connection.execute(
      `INSERT INTO notifications (user_id, type, title, body, reference_id, reference_type, action_url)
       VALUES (?, 'new_request', 'New learning request', ?, ?, 'learning_request', '/dashboard.html?view=requests')`,
      [listing.teacher_id, `${req.user.full_name} requested to learn ${listing.title}.`, result.insertId]
    );
    await connection.commit();
    transactionOpen = false;
    return res.status(201).json({ success: true, message: 'Learning request sent.', data: { requestId: result.insertId } });
  } catch (error) {
    if (transactionOpen) await connection.rollback();
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};

export const respondToLearningRequest = async (req, res, next) => {
  let connection;
  let transactionOpen = false;
  try {
    connection = await pool.getConnection();
    const requestId = Number(req.params.requestId);
    const status = req.body.status;
    if (!Number.isInteger(requestId) || !['accepted', 'rejected'].includes(status)) {
      throw httpError(400, 'Choose accept or reject for this request.');
    }

    await connection.beginTransaction();
    transactionOpen = true;
    const [requests] = await connection.execute(
      `SELECT lr.id, lr.learner_id, lr.listing_id, lr.status, l.title, l.max_learners
       FROM learning_requests lr
       JOIN teaching_listings l ON l.id = lr.listing_id
       JOIN teacher_profiles tp ON tp.user_id = lr.teacher_id AND tp.verification_status = 'approved'
       WHERE lr.id = ? AND lr.teacher_id = ? AND l.status = 'published'
       FOR UPDATE`,
      [requestId, req.user.id]
    );
    if (!requests.length) throw httpError(404, 'Learning request not found.');
    if (requests[0].status !== 'pending') throw httpError(409, 'This learning request has already been answered.');
    if (status === 'accepted') {
      const [enrollments] = await connection.execute(
        'SELECT id FROM enrollments WHERE course_id = ? AND learner_id = ? LIMIT 1',
        [requests[0].listing_id, requests[0].learner_id]
      );
      if (!enrollments.length) {
        const [[capacity]] = await connection.execute(
          `SELECT COUNT(*) AS activeEnrollments
           FROM enrollments WHERE course_id = ? AND status = 'active'`,
          [requests[0].listing_id]
        );
        if (Number(capacity.activeEnrollments) >= Number(requests[0].max_learners)) {
          throw httpError(409, 'This course has reached its learner limit.');
        }
      }
    }
    await connection.execute(
      'UPDATE learning_requests SET status = ?, responded_at = NOW() WHERE id = ?',
      [status, requestId]
    );
    await connection.execute(
      `INSERT INTO notifications (user_id, type, title, body, reference_id, reference_type, action_url)
       VALUES (?, ?, ?, ?, ?, 'learning_request', '/dashboard.html?view=requests')`,
      [
        requests[0].learner_id,
        `request_${status}`,
        status === 'accepted' ? 'Learning request accepted' : 'Learning request declined',
        `Your request for ${requests[0].title} was ${status}.`,
        requestId
      ]
    );
    if (status === 'accepted') {
      const [enrollments] = await connection.execute(
        'SELECT id FROM enrollments WHERE course_id = ? AND learner_id = ? LIMIT 1',
        [requests[0].listing_id, requests[0].learner_id]
      );
      if (!enrollments.length) {
        const [enrollmentResult] = await connection.execute(
          'INSERT INTO enrollments (course_id, learner_id, request_id) VALUES (?, ?, ?)',
          [requests[0].listing_id, requests[0].learner_id, requestId]
        );
        await connection.execute(
          `INSERT INTO learning_progress (enrollment_id, module_id)
           SELECT ?, id FROM course_modules WHERE course_id = ? AND is_published = TRUE`,
          [enrollmentResult.insertId, requests[0].listing_id]
        );
      }
    }
    await connection.commit();
    transactionOpen = false;
    return res.json({ success: true, message: `Learning request ${status}.` });
  } catch (error) {
    if (transactionOpen) await connection.rollback();
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};

export const getDashboard = async (req, res, next) => {
  try {
    if (req.user.role === 'admin') {
      const [admins] = await pool.execute('SELECT user_id FROM admin_users WHERE user_id = ?', [req.user.id]);
      if (admins.length) {
        return res.json({ success: true, data: { accountType: 'admin', stats: await getAdminStats() } });
      }
    }
    const [[learnerRows], [teacherRows], [applications], [requests], [courses], [enrollments]] = await Promise.all([
      pool.execute('SELECT * FROM learner_profiles WHERE user_id = ?', [req.user.id]),
      pool.execute('SELECT * FROM teacher_profiles WHERE user_id = ?', [req.user.id]),
      pool.execute(
        `SELECT id, primary_skill AS primarySkill, status, review_notes AS reviewNotes, created_at AS createdAt
         FROM teacher_applications WHERE user_id = ? ORDER BY id DESC LIMIT 1`,
        [req.user.id]
      ),
      pool.execute(
        `SELECT lr.id, lr.status, lr.message, lr.created_at AS createdAt, l.title,
          CASE WHEN lr.learner_id = ? THEN teacher.full_name ELSE learner.full_name END AS counterpart,
          CASE WHEN lr.teacher_id = ? THEN TRUE ELSE FALSE END AS incoming
         FROM learning_requests lr
         JOIN teaching_listings l ON l.id = lr.listing_id
         JOIN users learner ON learner.id = lr.learner_id
         JOIN users teacher ON teacher.id = lr.teacher_id
         WHERE lr.learner_id = ? OR lr.teacher_id = ?
         ORDER BY lr.created_at DESC LIMIT 20`,
        [req.user.id, req.user.id, req.user.id, req.user.id]
      ),
      pool.execute(
        `SELECT id, title, status, created_at AS createdAt
         FROM teaching_listings WHERE teacher_id = ? ORDER BY created_at DESC LIMIT 20`,
        [req.user.id]
      ),
      pool.execute(
        `SELECT e.id AS enrollmentId, e.course_id AS courseId, e.status AS enrollmentStatus,
          e.progress_percent AS progressPercent, l.title
         FROM enrollments e
         JOIN teaching_listings l ON l.id = e.course_id
         WHERE e.learner_id = ? AND e.status != 'cancelled'
         ORDER BY e.enrolled_at DESC`,
        [req.user.id]
      )
    ]);

    return res.json({
      success: true,
      data: {
        accountType: learnerRows.length && teacherRows.length ? 'both' : learnerRows.length ? 'learn' : teacherRows.length ? 'teach' : 'none',
        learnerProfile: learnerRows[0] || null,
        teacherProfile: teacherRows[0] || null,
        teacherApplication: applications[0] || null,
        requests,
        courses,
        enrollments
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const getTeacherApplication = async (req, res, next) => {
  try {
    const [applications] = await pool.execute(
      `SELECT id, primary_skill AS primarySkill, status, review_notes AS reviewNotes,
        course_or_training AS courseOrTraining, training_institution AS trainingInstitution,
        experience_years AS experienceYears, alternative_evidence AS alternativeEvidence,
        manual_assessment_requested AS manualAssessmentRequested, created_at AS createdAt
       FROM teacher_applications WHERE user_id = ? ORDER BY id DESC LIMIT 1`,
      [req.user.id]
    );
    if (!applications.length) return res.json({ success: true, data: { application: null, documents: [] } });
    const application = applications[0];
    const [documents] = await pool.execute(
      `SELECT id, document_type AS documentType, course_name AS courseName,
        issuing_institution AS issuingInstitution, certificate_id AS certificateId,
        completed_on AS completedOn, verification_url AS verificationUrl,
        original_name AS fileName, file_size AS fileSize, created_at AS createdAt
       FROM teacher_documents WHERE application_id = ? ORDER BY id`,
      [application.id]
    );
    return res.json({ success: true, data: { application, documents } });
  } catch (error) {
    return next(error);
  }
};

export const submitAdditionalDocuments = async (req, res, next) => {
  let connection;
  let transactionOpen = false;
  try {
    connection = await pool.getConnection();
    const files = req.files || [];
    let metadata;
    try {
      metadata = JSON.parse(req.body.documentsMetadata || '[]');
    } catch {
      throw httpError(400, 'Document details are invalid.');
    }
    if (!files.length || !Array.isArray(metadata)) throw httpError(400, 'Choose files and enter their document details.');

    await connection.beginTransaction();
    transactionOpen = true;
    const [applications] = await connection.execute(
      `SELECT id FROM teacher_applications
       WHERE user_id = ? AND status = 'additional_info_required'
       ORDER BY id DESC LIMIT 1 FOR UPDATE`,
      [req.user.id]
    );
    if (!applications.length) throw httpError(409, 'There is no teacher application awaiting additional documents.');
    await storeTeacherDocuments(connection, req.user.id, applications[0].id, files, metadata);
    await connection.execute(
      `UPDATE teacher_applications SET status = 'pending_review', review_notes = NULL
       WHERE id = ?`,
      [applications[0].id]
    );
    await connection.execute(
      `UPDATE teacher_profiles SET verification_status = 'pending_review' WHERE user_id = ?`,
      [req.user.id]
    );
    const [admins] = await connection.execute('SELECT user_id FROM admin_users');
    for (const admin of admins) {
      await connection.execute(
        `INSERT INTO notifications (user_id, type, title, body, reference_id, reference_type, action_url)
         VALUES (?, 'teacher_application', 'Additional teacher evidence submitted', ?, ?, 'teacher_application', '/dashboard.html?view=verification')`,
        [admin.user_id, `A teacher application has new evidence for review.`, applications[0].id]
      );
    }
    await connection.commit();
    transactionOpen = false;
    return res.status(201).json({ success: true, message: 'Additional evidence submitted for review.' });
  } catch (error) {
    if (transactionOpen) await connection.rollback();
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};

export const listAdminApplications = async (req, res, next) => {
  try {
    const status = ['pending_review', 'additional_info_required', 'approved', 'rejected'].includes(req.query.status)
      ? req.query.status : '';
    const [applications] = await pool.execute(
      `SELECT a.id, a.user_id AS userId, a.primary_skill AS primarySkill, a.course_or_training AS courseOrTraining,
        a.training_institution AS trainingInstitution, a.course_completed_on AS courseCompletedOn,
        a.education, a.experience_years AS experienceYears, a.skill_level AS skillLevel,
        a.teaching_reason AS teachingReason, a.topics, a.teaching_method AS teachingMethod,
        a.available_hours AS availableHours, a.languages, a.fee_type AS feeType,
        a.fee_amount AS feeAmount, a.alternative_evidence AS alternativeEvidence,
        a.manual_assessment_requested AS manualAssessmentRequested, a.status, a.review_notes AS reviewNotes,
        a.created_at AS createdAt, u.full_name AS fullName, u.email, u.phone, u.location,
        (SELECT COUNT(*) FROM teacher_documents d WHERE d.application_id = a.id) AS documentCount
       FROM teacher_applications a
       JOIN users u ON u.id = a.user_id
       WHERE (? = '' OR a.status = ?)
       ORDER BY FIELD(a.status, 'pending_review', 'additional_info_required', 'approved', 'rejected'), a.created_at ASC
       LIMIT 100`,
      [status, status]
    );
    return res.json({ success: true, data: { applications } });
  } catch (error) {
    return next(error);
  }
};

export const getAdminApplication = async (req, res, next) => {
  try {
    const applicationId = Number(req.params.applicationId);
    if (!Number.isInteger(applicationId) || applicationId < 1) throw httpError(400, 'Invalid application id.');
    const [applications] = await pool.execute(
      `SELECT a.*, u.full_name AS fullName, u.email, u.phone, u.location
       FROM teacher_applications a JOIN users u ON u.id = a.user_id
       WHERE a.id = ?`,
      [applicationId]
    );
    if (!applications.length) throw httpError(404, 'Teacher application not found.');
    const [documents] = await pool.execute(
      `SELECT id, document_type AS documentType, course_name AS courseName,
        issuing_institution AS issuingInstitution, certificate_id AS certificateId,
        completed_on AS completedOn, verification_url AS verificationUrl,
        original_name AS fileName, mime_type AS mimeType, file_size AS fileSize,
        content_sha256 AS contentSha256, created_at AS createdAt
       FROM teacher_documents WHERE application_id = ? ORDER BY id`,
      [applicationId]
    );
    return res.json({ success: true, data: { application: applications[0], documents } });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
};

export const reviewTeacherApplication = async (req, res, next) => {
  let connection;
  let transactionOpen = false;
  try {
    connection = await pool.getConnection();
    const applicationId = Number(req.params.applicationId);
    const action = req.body.action;
    const notes = String(req.body.notes || '').trim();
    if (!Number.isInteger(applicationId) || applicationId < 1 ||
        !['approved', 'rejected', 'additional_info_required'].includes(action)) {
      throw httpError(400, 'Choose approve, reject, or request additional information.');
    }
    if (action !== 'approved' && notes.length < 5) throw httpError(400, 'Add a review note explaining this decision.');
    if (notes.length > 4000) throw httpError(400, 'Review notes must be 4,000 characters or fewer.');

    await connection.beginTransaction();
    transactionOpen = true;
    const [applications] = await connection.execute(
      `SELECT a.id, a.user_id, u.email, u.full_name
       FROM teacher_applications a
       JOIN users u ON u.id = a.user_id
       WHERE a.id = ? FOR UPDATE`,
      [applicationId]
    );
    if (!applications.length) throw httpError(404, 'Teacher application not found.');
    const application = applications[0];
    const [latest] = await connection.execute(
      'SELECT id FROM teacher_applications WHERE user_id = ? ORDER BY id DESC LIMIT 1',
      [application.user_id]
    );
    if (Number(latest[0].id) !== applicationId) throw httpError(409, 'Only the latest teacher application can be reviewed.');

    await connection.execute(
      `UPDATE teacher_applications
       SET status = ?, review_notes = ?, reviewed_by = ?, reviewed_at = NOW()
       WHERE id = ?`,
      [action, notes || null, req.user.id, applicationId]
    );
    await connection.execute(
      'UPDATE teacher_profiles SET verification_status = ? WHERE user_id = ?',
      [action, application.user_id]
    );
    await connection.execute(
      `INSERT INTO verification_reviews (application_id, reviewer_id, action, notes)
       VALUES (?, ?, ?, ?)`,
      [applicationId, req.user.id, action, notes || null]
    );
    if (action === 'approved') {
      await connection.execute(
        `INSERT INTO user_badges (user_id, badge_id)
         SELECT ?, id FROM badges WHERE slug = 'verified-teacher'
         ON DUPLICATE KEY UPDATE earned_at = earned_at`,
        [application.user_id]
      );
    }
    const title = action === 'approved'
      ? 'Teacher application approved'
      : action === 'rejected'
        ? 'Teacher application update'
        : 'More information is needed';
    const body = action === 'approved'
      ? 'Your submitted qualifications or alternative evidence were reviewed. Your verified teacher tools are now available.'
      : action === 'rejected'
        ? `Your teacher application was not approved. Review the admin note in your dashboard. ${notes}`
        : `Please provide additional information in your dashboard. ${notes}`;
    await connection.execute(
      `INSERT INTO notifications (user_id, type, title, body, reference_id, reference_type, action_url)
       VALUES (?, 'teacher_verification', ?, ?, ?, 'teacher_application', '/dashboard.html?view=verification')`,
      [application.user_id, title, body, applicationId]
    );
    await connection.commit();
    transactionOpen = false;
    try {
      const delivery = await sendTeacherDecisionEmail(application.email, application.full_name, action, notes);
      if (!delivery.sent) console.warn('Teacher decision email not sent because SMTP is not configured.');
    } catch (emailError) {
      console.error('Teacher decision email delivery failed:', emailError.message);
    }
    return res.json({ success: true, message: 'Teacher application review recorded.' });
  } catch (error) {
    if (transactionOpen) await connection.rollback();
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};

export const downloadTeacherDocument = async (req, res, next) => {
  try {
    const documentId = Number(req.params.documentId);
    if (!Number.isInteger(documentId) || documentId < 1) throw httpError(400, 'Invalid document id.');
    const [documents] = await pool.execute(
      `SELECT d.user_id, d.original_name, d.mime_type, d.file_data
       FROM teacher_documents d
       WHERE d.id = ?`,
      [documentId]
    );
    if (!documents.length) throw httpError(404, 'Document not found.');
    const document = documents[0];
    let isAdmin = false;
    if (req.user.role === 'admin') {
      const [admins] = await pool.execute('SELECT user_id FROM admin_users WHERE user_id = ? LIMIT 1', [req.user.id]);
      isAdmin = admins.length > 0;
    }
    if (!isAdmin && Number(document.user_id) !== Number(req.user.id)) {
      throw httpError(403, 'You cannot access this private document.');
    }
    const filename = safeOriginalName(document.original_name).replace(/["\\]/g, '_');
    res.set({
      'Content-Type': document.mime_type,
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': document.file_data.length,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff'
    });
    return res.send(document.file_data);
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
};

export const getProfileImage = async (req, res, next) => {
  try {
    const userId = Number(req.params.userId);
    if (!Number.isInteger(userId) || userId < 1) throw httpError(400, 'Invalid profile id.');
    const [images] = await pool.execute(
      'SELECT mime_type, file_data FROM profile_images WHERE user_id = ?',
      [userId]
    );
    if (!images.length) return res.status(404).end();
    res.set({
      'Content-Type': images[0].mime_type,
      'Content-Length': images[0].file_data.length,
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff'
    });
    return res.send(images[0].file_data);
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
};

export const listNotifications = async (req, res, next) => {
  try {
    const [notifications] = await pool.execute(
      `SELECT id, type, title, body, reference_id AS referenceId,
        reference_type AS referenceType, is_read AS isRead, action_url AS actionUrl, created_at AS createdAt
       FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
      [req.user.id]
    );
    return res.json({ success: true, data: { notifications } });
  } catch (error) {
    return next(error);
  }
};

export const markNotificationRead = async (req, res, next) => {
  try {
    const notificationId = Number(req.params.notificationId);
    if (!Number.isInteger(notificationId) || notificationId < 1) throw httpError(400, 'Invalid notification id.');
    const [result] = await pool.execute(
      'UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?',
      [notificationId, req.user.id]
    );
    if (!result.affectedRows) throw httpError(404, 'Notification not found.');
    return res.json({ success: true, message: 'Notification marked as read.' });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
};

export const listOpportunities = async (req, res, next) => {
  try {
    const query = String(req.query.search || '').trim().slice(0, 150);
    const location = String(req.query.location || '').trim().slice(0, 100);
    const type = ['job', 'internship', 'apprenticeship', 'government_program', 'vocational_training', 'certification']
      .includes(req.query.type) ? req.query.type : '';
    const [opportunities] = await pool.execute(
      `SELECT id, organization_name AS organizationName, title, opportunity_type AS type,
        location, eligibility, required_skills AS requiredSkills,
        application_deadline AS applicationDeadline, application_url AS applicationUrl,
        description, created_at AS createdAt
       FROM job_opportunities
       WHERE is_published = TRUE
         AND (application_deadline IS NULL OR application_deadline >= CURDATE())
         AND (? = '' OR title LIKE CONCAT('%', ?, '%') OR organization_name LIKE CONCAT('%', ?, '%') OR description LIKE CONCAT('%', ?, '%'))
         AND (? = '' OR location LIKE CONCAT('%', ?, '%'))
         AND (? = '' OR opportunity_type = ?)
       ORDER BY application_deadline IS NULL, application_deadline ASC, created_at DESC
       LIMIT 50`,
      [query, query, query, query, location, location, type, type]
    );
    return res.json({ success: true, data: { opportunities } });
  } catch (error) {
    return next(error);
  }
};

export const createOpportunity = async (req, res, next) => {
  try {
    const opportunityType = ['job', 'internship', 'apprenticeship', 'government_program', 'vocational_training', 'certification']
      .includes(req.body.type) ? req.body.type : null;
    const organization = String(req.body.organizationName || '').trim();
    const title = String(req.body.title || '').trim();
    const description = String(req.body.description || '').trim();
    const applicationUrl = String(req.body.applicationUrl || '').trim();
    let parsedApplicationUrl;
    try {
      parsedApplicationUrl = new URL(applicationUrl);
    } catch {
      throw httpError(400, 'Enter a valid secure application URL.');
    }
    if (!opportunityType || !organization || organization.length > 200 || !title || title.length > 200 ||
        description.length < 20 || description.length > 10000 || applicationUrl.length > 500 ||
        parsedApplicationUrl.protocol !== 'https:') {
      throw httpError(400, 'Enter an organization, title, description, opportunity type, and secure application URL.');
    }
    let requiredSkills;
    try {
      requiredSkills = Array.isArray(req.body.requiredSkills)
        ? req.body.requiredSkills
        : req.body.requiredSkills ? JSON.parse(req.body.requiredSkills) : [];
    } catch {
      throw httpError(400, 'Required skills must be a list.');
    }
    if (!Array.isArray(requiredSkills) || requiredSkills.length > 30 ||
        requiredSkills.some((skill) => typeof skill !== 'string' || skill.length > 150)) {
      throw httpError(400, 'Required skills must be a list of names.');
    }
    const deadline = req.body.applicationDeadline || null;
    if (deadline && (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) ||
        Number.isNaN(Date.parse(`${deadline}T00:00:00Z`)) ||
        new Date(`${deadline}T00:00:00Z`).toISOString().slice(0, 10) !== deadline)) {
      throw httpError(400, 'Enter a valid application deadline.');
    }
    const [result] = await pool.execute(
      `INSERT INTO job_opportunities
        (created_by, organization_name, title, opportunity_type, location, eligibility,
         required_skills, application_deadline, application_url, description, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [
        req.user.id, organization.slice(0, 200), title.slice(0, 200), opportunityType,
        String(req.body.location || '').trim().slice(0, 200) || null,
        String(req.body.eligibility || '').trim() || null,
        JSON.stringify(requiredSkills.slice(0, 30)), deadline,
        applicationUrl.slice(0, 500), description
      ]
    );
    return res.status(201).json({ success: true, message: 'Opportunity published.', data: { opportunityId: result.insertId } });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
};

export const listCommunityPosts = async (req, res, next) => {
  try {
    const query = String(req.query.search || '').trim().slice(0, 100);
    const type = ['question', 'resource', 'discussion', 'project', 'announcement'].includes(req.query.type)
      ? req.query.type : '';
    const [posts] = await pool.execute(
      `SELECT p.id, p.title, p.content, p.type, p.tags, p.likes_count AS likesCount,
        p.comments_count AS commentsCount, p.created_at AS createdAt,
        u.id AS authorId, u.full_name AS authorName
       FROM community_posts p JOIN users u ON u.id = p.user_id
       WHERE p.status = 'published' AND p.is_approved = TRUE
         AND (? = '' OR p.type = ?)
         AND (? = '' OR p.title LIKE CONCAT('%', ?, '%') OR p.content LIKE CONCAT('%', ?, '%'))
       ORDER BY p.is_pinned DESC, p.created_at DESC LIMIT 50`,
      [type, type, query, query, query]
    );
    return res.json({ success: true, data: { posts } });
  } catch (error) {
    return next(error);
  }
};

export const createCommunityPost = async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    const content = String(req.body.content || '').trim();
    const type = oneOf(req.body.type, ['question', 'resource', 'discussion', 'project'], 'discussion');
    if (title.length < 4 || title.length > 255 || content.length < 10 || content.length > 10000) {
      throw httpError(400, 'Enter a title and a post between 10 and 10,000 characters.');
    }
    const tags = Array.isArray(req.body.tags)
      ? req.body.tags.filter((tag) => typeof tag === 'string').slice(0, 10)
      : [];
    const [result] = await pool.execute(
      `INSERT INTO community_posts (user_id, title, content, type, tags)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, title, content, type, JSON.stringify(tags)]
    );
    return res.status(201).json({ success: true, message: 'Your community post is published.', data: { postId: result.insertId } });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
};

export const createCommunityComment = async (req, res, next) => {
  try {
    const postId = Number(req.params.postId);
    const content = String(req.body.content || '').trim();
    if (!Number.isInteger(postId) || postId < 1 || content.length < 2 || content.length > 4000) {
      throw httpError(400, 'Enter a comment between 2 and 4,000 characters.');
    }
    const [posts] = await pool.execute(
      `SELECT id, user_id, title FROM community_posts WHERE id = ? AND status = 'published' AND is_approved = TRUE`,
      [postId]
    );
    if (!posts.length) throw httpError(404, 'Community post not found.');
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [result] = await connection.execute(
        'INSERT INTO post_comments (post_id, user_id, content) VALUES (?, ?, ?)',
        [postId, req.user.id, content]
      );
      await connection.execute(
        'UPDATE community_posts SET comments_count = comments_count + 1 WHERE id = ?',
        [postId]
      );
      if (Number(posts[0].user_id) !== Number(req.user.id)) {
        await connection.execute(
          `INSERT INTO notifications (user_id, type, title, body, reference_id, reference_type, action_url)
           VALUES (?, 'community_response', 'New community response', ?, ?, 'community_post', '/pages.html?view=community')`,
          [posts[0].user_id, `Someone replied to your post: ${posts[0].title}`, postId]
        );
      }
      await connection.commit();
      return res.status(201).json({ success: true, message: 'Comment added.', data: { commentId: result.insertId } });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
};

export const listCommunityComments = async (req, res, next) => {
  try {
    const postId = Number(req.params.postId);
    if (!Number.isInteger(postId) || postId < 1) throw httpError(400, 'Invalid post id.');
    const [comments] = await pool.execute(
      `SELECT c.id, c.content, c.created_at AS createdAt, u.id AS authorId, u.full_name AS authorName
       FROM post_comments c
       JOIN users u ON u.id = c.user_id
       JOIN community_posts p ON p.id = c.post_id
       WHERE c.post_id = ? AND c.is_approved = TRUE
         AND p.status = 'published' AND p.is_approved = TRUE
       ORDER BY c.created_at ASC LIMIT 100`,
      [postId]
    );
    return res.json({ success: true, data: { comments } });
  } catch (error) {
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  }
};

export const toggleCommunityLike = async (req, res, next) => {
  let connection;
  let transactionOpen = false;
  try {
    connection = await pool.getConnection();
    const postId = Number(req.params.postId);
    if (!Number.isInteger(postId) || postId < 1) throw httpError(400, 'Invalid post id.');
    await connection.beginTransaction();
    transactionOpen = true;
    const [posts] = await connection.execute(
      `SELECT id FROM community_posts WHERE id = ? AND status = 'published' AND is_approved = TRUE FOR UPDATE`,
      [postId]
    );
    if (!posts.length) throw httpError(404, 'Community post not found.');
    const [likes] = await connection.execute(
      'SELECT user_id FROM post_likes WHERE post_id = ? AND user_id = ?',
      [postId, req.user.id]
    );
    if (likes.length) {
      await connection.execute('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?', [postId, req.user.id]);
      await connection.execute('UPDATE community_posts SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = ?', [postId]);
    } else {
      await connection.execute('INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)', [postId, req.user.id]);
      await connection.execute('UPDATE community_posts SET likes_count = likes_count + 1 WHERE id = ?', [postId]);
    }
    await connection.commit();
    transactionOpen = false;
    return res.json({ success: true, data: { liked: !likes.length } });
  } catch (error) {
    if (transactionOpen) await connection.rollback();
    if (error.statusCode) return res.status(error.statusCode).json({ success: false, message: error.message });
    return next(error);
  } finally {
    if (connection) connection.release();
  }
};
