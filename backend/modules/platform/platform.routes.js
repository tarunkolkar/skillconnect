import { Router } from 'express';
import { protect } from '../../middleware/auth.js';
import { requireAdmin } from '../../middleware/admin.js';
import { additionalDocumentUploads, handleUpload } from '../../middleware/secureUploads.js';
import * as ctrl from './platform.controller.js';

const router = Router();

router.get('/skills', ctrl.getSkills);
router.get('/summary', ctrl.getHomeSummary);
router.get('/teachers', ctrl.findTeachers);
router.get('/learners', ctrl.findLearners);
router.get('/exchanges', ctrl.findSkillExchanges);
router.get('/courses', ctrl.listCourses);
router.get('/courses/:courseId', ctrl.getCourseDetails);
router.get('/opportunities', ctrl.listOpportunities);
router.get('/community', ctrl.listCommunityPosts);
router.get('/users/:userId/avatar', ctrl.getProfileImage);

router.get('/dashboard', protect, ctrl.getDashboard);
router.get('/enrollments', protect, ctrl.listMyEnrollments);
router.patch('/courses/:courseId/modules/:moduleId/progress', protect, ctrl.updateLearningProgress);
router.post('/courses/:courseId/modules', protect, ctrl.createCourseModule);
router.get('/teacher/application', protect, ctrl.getTeacherApplication);
router.post('/teacher/application/documents', protect, handleUpload(additionalDocumentUploads), ctrl.submitAdditionalDocuments);
router.get('/documents/:documentId', protect, ctrl.downloadTeacherDocument);
router.get('/notifications', protect, ctrl.listNotifications);
router.patch('/notifications/:notificationId/read', protect, ctrl.markNotificationRead);
router.post('/courses', protect, ctrl.createCourse);
router.post('/requests', protect, ctrl.createLearningRequest);
router.patch('/requests/:requestId', protect, ctrl.respondToLearningRequest);
router.post('/community', protect, ctrl.createCommunityPost);
router.post('/community/:postId/comments', protect, ctrl.createCommunityComment);
router.get('/community/:postId/comments', ctrl.listCommunityComments);
router.post('/community/:postId/like', protect, ctrl.toggleCommunityLike);

router.get('/admin/applications', protect, requireAdmin, ctrl.listAdminApplications);
router.get('/admin/applications/:applicationId', protect, requireAdmin, ctrl.getAdminApplication);
router.post('/admin/applications/:applicationId/review', protect, requireAdmin, ctrl.reviewTeacherApplication);
router.post('/admin/opportunities', protect, requireAdmin, ctrl.createOpportunity);

export default router;
