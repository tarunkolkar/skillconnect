import { api } from '../core/api.js';
import { authStore } from '../core/auth.js';

const mount = document.querySelector('#dashboardMount');
const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

const statusLabel = (status) => ({
  not_submitted: 'Not submitted',
  pending_review: 'Pending review',
  additional_info_required: 'Additional information required',
  approved: 'Approved',
  rejected: 'Not approved'
}[status] || status || 'Not submitted');

const requestCard = (request) => `
  <article class="dashboard-item">
    <div>
      <strong>${escapeHtml(request.title)}</strong>
      <p>${request.incoming ? 'Learner' : 'Teacher'}: ${escapeHtml(request.counterpart)}</p>
      <p>${escapeHtml(request.message || 'No message included.')}</p>
    </div>
    <span class="status-pill status-${escapeHtml(request.status)}">${escapeHtml(request.status)}</span>
    ${request.incoming && request.status === 'pending' ? `
      <div class="request-actions">
        <button class="btn btn-primary btn-sm" data-request-response="${request.id}" data-status="accepted">Accept</button>
        <button class="btn btn-secondary btn-sm" data-request-response="${request.id}" data-status="rejected">Decline</button>
      </div>` : ''}
  </article>
`;

const teacherCard = (teacher) => `
  <article class="teacher-card">
    <img class="teacher-avatar" src="${escapeHtml(teacher.avatarUrl)}" alt="" loading="lazy"
      onerror="this.hidden=true">
    <div class="teacher-card-body">
      <div class="teacher-card-heading">
        <h3>${escapeHtml(teacher.fullName)}</h3>
        <span class="verified-badge" title="Evidence reviewed by SkillConnect">Verified teacher</span>
      </div>
      <p>${escapeHtml(teacher.skills.join(', '))}</p>
      <p class="text-muted">${escapeHtml(teacher.education || 'Community educator')} · ${escapeHtml(teacher.experienceYears)} years’ experience</p>
      <p class="text-muted">${escapeHtml(teacher.location || 'Location not listed')} · ${escapeHtml(teacher.teachingMethod)} · ${escapeHtml(teacher.languages.join(', '))}</p>
      <p class="teacher-rating">${Number(teacher.rating).toFixed(1)} / 5 · ${escapeHtml(teacher.availableHours || 0)} hours per week</p>
    </div>
  </article>
`;

const courseCard = (course) => `
  <article class="course-card">
    <div class="course-card-header">
      <span class="listing-icon" aria-hidden="true">${escapeHtml(course.category)}</span>
      <span class="status-pill">${escapeHtml(course.level)}</span>
    </div>
    <h3>${escapeHtml(course.title)}</h3>
    <p>${escapeHtml(course.description)}</p>
    <p class="text-muted">With ${escapeHtml(course.teacherName)} · ${escapeHtml(course.method)} · ${escapeHtml(course.durationMinutes)} min</p>
    <p class="text-muted">${course.feeType === 'free' ? 'Free' : `${escapeHtml(course.feeAmount)} fee`} · ${escapeHtml(course.location || course.teacherLocation || 'Online')}</p>
    <button class="btn btn-outline btn-sm" type="button" data-toggle-request="${course.id}">Request to learn</button>
    <form class="course-request-form" data-course-request="${course.id}" hidden>
      <label class="form-label" for="courseMessage${course.id}">Message to the teacher</label>
      <textarea class="form-input" id="courseMessage${course.id}" name="message" rows="2" maxlength="2000"
        placeholder="What are you hoping to learn?"></textarea>
      <button class="btn btn-primary btn-sm" type="submit">Send request</button>
    </form>
  </article>
`;

const renderNotifications = (notifications) => `
  <section class="dashboard-section" id="notifications">
    <div class="dashboard-section-heading"><div><h2>Notifications</h2><p>Updates about your learning and teaching.</p></div></div>
    ${notifications.length ? `<div class="dashboard-list">${notifications.map((item) => `
      <article class="dashboard-item ${item.isRead ? '' : 'notification-unread'}">
        <div><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml(item.body)}</p><small>${escapeHtml(new Date(item.createdAt).toLocaleString())}</small></div>
        ${item.isRead ? '' : `<button class="text-button" data-notification-read="${item.id}">Mark read</button>`}
      </article>`).join('')}</div>` : '<p class="dashboard-empty">You have no notifications yet.</p>'}
  </section>
`;

const renderTeacherPanel = (data, categories) => {
  if (!data.teacherProfile) {
    return `<section class="dashboard-section" id="teach"><h2>Share a skill</h2>
      <p>Your teacher application is not part of this account yet.</p>
      <a class="btn btn-outline mt-2" href="/register.html?mode=teach">Apply to teach</a></section>`;
  }

  const application = data.teacherApplication;
  const status = data.teacherProfile.verification_status;
  const locked = status !== 'approved';
  return `
    <section class="dashboard-section" id="teach">
      <div class="dashboard-section-heading"><div><h2>Teaching</h2><p>Verification status: <strong>${escapeHtml(statusLabel(status))}</strong></p></div></div>
      ${locked ? `
        <div class="verification-panel">
          <h3>${status === 'additional_info_required' ? 'More information requested' : 'Teacher tools are locked during review'}</h3>
          <p>${escapeHtml(application?.reviewNotes || 'An administrator will review your submitted qualifications and evidence. You can keep using learner features while your application is reviewed.')}</p>
          <p class="verification-disclaimer">Verification means submitted evidence was reviewed; it does not guarantee every teaching claim.</p>
          ${status === 'additional_info_required' ? `
            <form id="additionalDocumentsForm" class="form-grid mt-2">
              <div class="form-group">
                <label class="form-label" for="additionalDocumentName">Document or course name</label>
                <input class="form-input" id="additionalDocumentName" required maxlength="200">
              </div>
              <div class="form-group">
                <label class="form-label" for="additionalDocument">Additional evidence (PDF/JPG/PNG, max 8 MB)</label>
                <input class="form-input" id="additionalDocument" type="file" accept=".pdf,.jpg,.jpeg,.png" required>
              </div>
              <button class="btn btn-primary" type="submit">Submit for review</button>
            </form>` : ''}
        </div>` : `
        <form id="courseForm" class="dashboard-form">
          <h3>Publish a course</h3>
          <div class="form-grid">
            <label class="form-group"><span class="form-label">Course title</span><input class="form-input" name="title" minlength="4" maxlength="200" required></label>
            <label class="form-group"><span class="form-label">Skill category</span><select class="form-input" name="categoryId" required>
              ${categories.map((category) => `<option value="${category.id}">${escapeHtml(category.name)}</option>`).join('')}
            </select></label>
            <label class="form-group"><span class="form-label">Level</span><select class="form-input" name="level">
              <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option>
            </select></label>
            <label class="form-group"><span class="form-label">Teaching format</span><select class="form-input" name="method">
              <option value="online">Online</option><option value="offline">Offline</option><option value="hybrid">Hybrid</option>
            </select></label>
            <label class="form-group"><span class="form-label">Fee type</span><select class="form-input" name="feeType">
              <option value="free">Free</option><option value="paid">Paid</option>
            </select></label>
            <label class="form-group"><span class="form-label">Fee amount</span><input class="form-input" name="feeAmount" type="number" min="0" step="0.01" value="0"></label>
            <label class="form-group"><span class="form-label">Session duration (minutes)</span><input class="form-input" name="durationMinutes" type="number" min="15" max="600" value="60" required></label>
            <label class="form-group"><span class="form-label">Learner limit</span><input class="form-input" name="maxLearners" type="number" min="1" max="100" value="1" required></label>
            <label class="form-group"><span class="form-label">Duration (weeks)</span><input class="form-input" name="durationWeeks" type="number" min="1" max="52" value="1" required></label>
            <label class="form-group"><span class="form-label">Number of sessions</span><input class="form-input" name="sessionCount" type="number" min="1" max="500" value="1" required></label>
            <label class="form-group form-span"><span class="form-label">Course description and objectives</span>
              <textarea class="form-input" name="description" rows="4" minlength="20" maxlength="10000" required></textarea>
            </label>
            <label class="form-group form-span"><span class="form-label">Learning objectives (comma-separated)</span>
              <input class="form-input" name="learningObjectives" required placeholder="Build a project, understand core concepts">
            </label>
            <label class="form-group form-span"><span class="form-label">Prerequisites</span>
              <textarea class="form-input" name="prerequisites" rows="2" maxlength="4000" placeholder="Optional"></textarea>
            </label>
            <label class="form-group form-span"><span class="form-label">Course image URL (HTTPS, optional)</span>
              <input class="form-input" name="coverImageUrl" type="url" placeholder="https://">
            </label>
          </div>
          <button class="btn btn-primary mt-2" type="submit">Publish course</button>
        </form>
        ${data.courses.length ? `<h3 class="mt-3">Your published courses</h3><div class="dashboard-course-grid">${data.courses.map((course) => `
          <article class="dashboard-item course-management-card"><div><strong>${escapeHtml(course.title)}</strong><p>Status: ${escapeHtml(course.status)}</p>
            <form class="course-module-form" data-module-course="${course.id}">
              <h4>Add a learning module</h4>
              <label class="form-group"><span class="form-label">Module title</span><input class="form-input" name="title" minlength="3" maxlength="200" required></label>
              <label class="form-group"><span class="form-label">Lesson content / learning instructions</span><textarea class="form-input" name="description" rows="2" maxlength="10000"></textarea></label>
              <label class="form-group"><span class="form-label">Resource URL (HTTPS)</span><input class="form-input" name="resourceUrl" type="url" placeholder="https://"></label>
              <label class="form-group"><span class="form-label">Duration (minutes)</span><input class="form-input" name="durationMinutes" type="number" min="1" max="600"></label>
              <button class="btn btn-outline btn-sm" type="submit">Add module</button>
            </form>
          </div></article>`).join('')}</div>` : ''}
      `}
    </section>`;
};

const renderLearnerPanel = (data) => {
  if (!data.learnerProfile) {
    return `<section class="dashboard-section" id="learn"><h2>Learning</h2>
      <p>This account does not have a learner profile yet.</p>
      <a class="btn btn-outline mt-2" href="/register.html?mode=learn">Create a learner profile</a></section>`;
  }
  return `
    <section class="dashboard-section" id="learn">
      <div class="dashboard-section-heading"><div><h2>Find a verified teacher</h2><p>Only teachers whose submitted evidence was reviewed appear here.</p></div></div>
      <form class="directory-search dashboard-search" id="teacherSearch">
        <label class="search-input"><span class="visually-hidden">Skill</span><input name="skill" placeholder="Skill, such as Python"></label>
        <label class="filter-select"><span class="visually-hidden">Location</span><input class="form-input" name="location" placeholder="Location"></label>
        <label class="filter-select"><span class="visually-hidden">Teaching method</span><select class="form-input" name="method">
          <option value="">Any format</option><option value="online">Online</option><option value="offline">Offline</option>
        </select></label>
        <label class="filter-select"><span class="visually-hidden">Preferred language</span><input class="form-input" name="language" placeholder="Language"></label>
        <label class="filter-select"><span class="visually-hidden">Minimum years teaching</span><input class="form-input" name="experience" type="number" min="0" max="80" placeholder="Min experience"></label>
        <button class="btn btn-primary" type="submit">Search</button>
      </form>
      <div id="teacherResults" class="dashboard-teacher-grid" aria-live="polite"><p class="dashboard-empty">Loading verified teachers…</p></div>
      <div class="dashboard-section-heading mt-3"><div><h2>Courses to explore</h2><p>Published courses from verified teachers.</p></div></div>
      <div id="courseResults" class="dashboard-course-grid" aria-live="polite"><p class="dashboard-empty">Loading courses…</p></div>
    </section>`;
};

const renderRequests = (requests) => `
  <section class="dashboard-section" id="requests">
    <div class="dashboard-section-heading"><div><h2>Learning requests</h2><p>Requests you have sent and received.</p></div></div>
    ${requests.length ? `<div class="dashboard-list">${requests.map(requestCard).join('')}</div>` : '<p class="dashboard-empty">No learning requests yet. Search for a verified teacher and request a published course.</p>'}
  </section>`;

  const renderEnrollments = (enrollments) => `
    <section class="dashboard-section" id="progress">
      <div class="dashboard-section-heading"><div><h2>My learning progress</h2><p>Accepted course requests appear here with lesson progress.</p></div></div>
      ${enrollments.length ? `<div class="dashboard-course-grid">${enrollments.map((enrollment) => `
        <article class="course-card">
          <div class="course-card-header"><span class="status-pill">${escapeHtml(enrollment.enrollmentStatus)}</span><strong>${escapeHtml(enrollment.progressPercent)}%</strong></div>
          <h3>${escapeHtml(enrollment.title)}</h3>
          <div class="progress-track" role="progressbar" aria-valuenow="${Number(enrollment.progressPercent)}" aria-valuemin="0" aria-valuemax="100">
            <span style="width:${Math.max(0, Math.min(100, Number(enrollment.progressPercent)))}%"></span>
          </div>
          ${enrollment.modules.length ? `<div class="module-list">${enrollment.modules.map((module) => `
            <article class="module-item">
              <div><strong>${escapeHtml(module.title)}</strong><p>${escapeHtml(module.description || module.status)}</p>
                ${module.resourceUrl ? `<a href="${escapeHtml(module.resourceUrl)}" target="_blank" rel="noopener noreferrer">Open learning resource</a>` : ''}
              </div>
              ${module.status === 'completed' ? '<span class="status-pill status-approved">Completed</span>' : `
                <button class="btn btn-outline btn-sm" type="button" data-progress="${module.id}" data-course="${enrollment.courseId}" data-progress-status="${module.status === 'not_started' ? 'in_progress' : 'completed'}">
                  ${module.status === 'not_started' ? 'Start lesson' : 'Mark complete'}
                </button>`}
            </article>`).join('')}</div>` : '<p class="dashboard-empty mt-1">The teacher has not published lessons yet.</p>'}
        </article>`).join('')}</div>` : '<p class="dashboard-empty">You do not have any active course enrollments yet.</p>'}
    </section>`;

const renderAdminPanel = async () => {
  const [statsResponse, applicationsResponse] = await Promise.all([
    api.get('/platform/dashboard'),
    api.get('/platform/admin/applications?status=pending_review')
  ]);
  const stats = statsResponse.data.stats;
  const applications = applicationsResponse.data.applications;
  document.querySelector('[data-dashboard-link="admin"]').hidden = false;
  return `
    <section class="dashboard-section" id="verification">
      <div class="dashboard-section-heading"><div><h2>Platform overview</h2><p>Live totals from the SkillConnect database.</p></div></div>
      <div class="stats-grid dashboard-admin-stats">
        ${Object.entries({
          'Registered users': stats.totalUsers,
          'Learners': stats.totalLearners,
          'Teachers': stats.totalTeachers,
          'Verified teachers': stats.verifiedTeachers,
          'Pending reviews': stats.pendingApplications,
          'Courses': stats.totalCourses,
          'Active sessions': stats.activeSessions,
          'Completed sessions': stats.completedSessions
        }).map(([label, value]) => `<article class="stat-card"><div><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></div></article>`).join('')}
      </div>
      <form id="opportunityForm" class="dashboard-form mt-3">
        <h3>Publish an opportunity</h3>
        <div class="form-grid">
          <label class="form-group"><span class="form-label">Organization</span><input class="form-input" name="organizationName" maxlength="200" required></label>
          <label class="form-group"><span class="form-label">Opportunity title</span><input class="form-input" name="title" maxlength="200" required></label>
          <label class="form-group"><span class="form-label">Type</span><select class="form-input" name="type">
            <option value="job">Job</option><option value="internship">Internship</option><option value="apprenticeship">Apprenticeship</option>
            <option value="government_program">Government program</option><option value="vocational_training">Vocational training</option><option value="certification">Free certification</option>
          </select></label>
          <label class="form-group"><span class="form-label">Location</span><input class="form-input" name="location" maxlength="200"></label>
          <label class="form-group"><span class="form-label">Application deadline</span><input class="form-input" name="applicationDeadline" type="date"></label>
          <label class="form-group"><span class="form-label">Application link (HTTPS)</span><input class="form-input" name="applicationUrl" type="url" placeholder="https://" required></label>
          <label class="form-group form-span"><span class="form-label">Required skills (comma-separated)</span><input class="form-input" name="requiredSkills"></label>
          <label class="form-group form-span"><span class="form-label">Eligibility</span><textarea class="form-input" name="eligibility" rows="2"></textarea></label>
          <label class="form-group form-span"><span class="form-label">Description</span><textarea class="form-input" name="description" rows="3" minlength="20" maxlength="10000" required></textarea></label>
        </div>
        <button class="btn btn-primary mt-2" type="submit">Publish opportunity</button>
      </form>
      <div class="dashboard-section-heading mt-3"><div><h2>Teacher applications</h2><p>Review submitted evidence manually. Uploaded files are private.</p></div></div>
      ${applications.length ? `<div class="dashboard-list">${applications.map((application) => `
        <article class="verification-review-card" data-application="${application.id}">
          <div class="dashboard-section-heading"><div><h3>${escapeHtml(application.fullName)} · ${escapeHtml(application.primarySkill)}</h3>
            <p>${escapeHtml(application.email)} · ${escapeHtml(application.location)} · ${escapeHtml(application.experienceYears)} years’ experience</p></div>
            <span class="status-pill status-pending_review">Pending review</span></div>
          <p>${escapeHtml(application.teachingReason)}</p>
          <p class="text-muted">Training: ${escapeHtml(application.courseOrTraining || 'Not supplied')} · ${escapeHtml(application.trainingInstitution || 'Institution not supplied')}</p>
          <p class="text-muted">Manual assessment requested: ${application.manualAssessmentRequested ? 'Yes' : 'No'}</p>
          <div class="document-links">${Number(application.documentCount) ? `<a href="/api/platform/admin/applications/${application.id}" data-application-detail="${application.id}">View submitted evidence details</a>` : '<span>No documents uploaded; review the alternative evidence or manual assessment request.</span>'}</div>
          <label class="form-group"><span class="form-label">Review note</span><textarea class="form-input review-notes" rows="2" maxlength="4000" placeholder="Required when requesting more information or declining"></textarea></label>
          <div class="request-actions">
            <button type="button" class="btn btn-primary btn-sm" data-review="${application.id}" data-action="approved">Approve and verify</button>
            <button type="button" class="btn btn-secondary btn-sm" data-review="${application.id}" data-action="additional_info_required">Request more information</button>
            <button type="button" class="btn btn-secondary btn-sm" data-review="${application.id}" data-action="rejected">Decline</button>
          </div>
        </article>`).join('')}</div>` : '<p class="dashboard-empty">There are no teacher applications waiting for review.</p>'}
      <div id="applicationDetails" class="application-details" hidden></div>
    </section>`;
};

const loadTeachers = async (filters = {}) => {
  const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
  const response = await api.get(`/platform/teachers?${params.toString()}`);
  const results = document.querySelector('#teacherResults');
  if (!results) return;
  results.innerHTML = response.data.teachers.length
    ? response.data.teachers.map(teacherCard).join('')
    : '<p class="dashboard-empty">No verified teachers match those filters yet.</p>';
};

const loadCourses = async () => {
  const response = await api.get('/platform/courses');
  const results = document.querySelector('#courseResults');
  if (!results) return;
  results.innerHTML = response.data.courses.length
    ? response.data.courses.map(courseCard).join('')
    : '<p class="dashboard-empty">No courses have been published by verified teachers yet.</p>';
};

const bindInteractions = (data) => {
  document.querySelector('#teacherSearch')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const filters = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      await loadTeachers(filters);
    } catch (error) {
      document.querySelector('#teacherResults').innerHTML = `<p class="dashboard-error">${escapeHtml(error.message)}</p>`;
    }
  });

  document.querySelector('#courseForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const body = Object.fromEntries(formData.entries());
    body.learningObjectives = JSON.stringify(body.learningObjectives.split(',').map((item) => item.trim()).filter(Boolean));
    try {
      await api.post('/platform/courses', body);
      window.location.reload();
    } catch (error) {
      window.UI?.toast(error.message || 'Course could not be published.', 'error');
    }
  });

  document.querySelector('#opportunityForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget).entries());
    body.requiredSkills = JSON.stringify(body.requiredSkills.split(',').map((skill) => skill.trim()).filter(Boolean));
    try {
      await api.post('/platform/admin/opportunities', body);
      window.location.reload();
    } catch (error) {
      window.UI?.toast(error.message || 'The opportunity could not be published.', 'error');
    }
  });

  document.querySelectorAll('[data-module-course]').forEach((moduleForm) => {
    moduleForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      const body = Object.fromEntries(new FormData(moduleForm).entries());
      try {
        await api.post(`/platform/courses/${moduleForm.dataset.moduleCourse}/modules`, body);
        window.location.reload();
      } catch (error) {
        window.UI?.toast(error.message || 'The learning module could not be added.', 'error');
      }
    });
  });

  document.querySelector('#additionalDocumentsForm')?.addEventListener('submit', async (event) => {
    event.preventDefault();
    const input = document.querySelector('#additionalDocument');
    const file = input.files[0];
    if (!file || file.size > 8 * 1024 * 1024) {
      window.UI?.toast('Choose a document no larger than 8 MB.', 'error');
      return;
    }
    const formData = new FormData();
    formData.append('documents', file, file.name);
    formData.set('documentsMetadata', JSON.stringify([{
      documentType: 'other',
      courseName: document.querySelector('#additionalDocumentName').value.trim()
    }]));
    try {
      await api.upload('/platform/teacher/application/documents', formData);
      window.location.reload();
    } catch (error) {
      window.UI?.toast(error.message || 'Additional evidence could not be submitted.', 'error');
    }
  });

  document.body.addEventListener('click', async (event) => {
    const requestToggle = event.target.closest('[data-toggle-request]');
    if (requestToggle) {
      const requestForm = document.querySelector(`[data-course-request="${requestToggle.dataset.toggleRequest}"]`);
      requestForm.hidden = !requestForm.hidden;
      return;
    }

    const responseButton = event.target.closest('[data-request-response]');
    if (responseButton) {
      try {
        await api.patch(`/platform/requests/${responseButton.dataset.requestResponse}`, { status: responseButton.dataset.status });
        window.location.reload();
      } catch (error) {
        window.UI?.toast(error.message || 'The request could not be updated.', 'error');
      }
      return;
    }

    const progressButton = event.target.closest('[data-progress]');
    if (progressButton) {
      try {
        await api.patch(`/platform/courses/${progressButton.dataset.course}/modules/${progressButton.dataset.progress}/progress`, {
          status: progressButton.dataset.progressStatus
        });
        window.location.reload();
      } catch (error) {
        window.UI?.toast(error.message || 'Learning progress could not be updated.', 'error');
      }
      return;
    }

    const reviewButton = event.target.closest('[data-review]');
    if (reviewButton) {
      const card = reviewButton.closest('[data-application]');
      const notes = card.querySelector('.review-notes').value.trim();
      if (reviewButton.dataset.action !== 'approved' && notes.length < 5) {
        window.UI?.toast('Add a clear note for this decision.', 'error');
        return;
      }
      try {
        await api.post(`/platform/admin/applications/${reviewButton.dataset.review}/review`, {
          action: reviewButton.dataset.action,
          notes
        });
        window.location.reload();
      } catch (error) {
        window.UI?.toast(error.message || 'The review could not be saved.', 'error');
      }
      return;
    }

    const detailsLink = event.target.closest('[data-application-detail]');
    if (detailsLink) {
      event.preventDefault();
      try {
        const response = await api.get(`/platform/admin/applications/${detailsLink.dataset.applicationDetail}`);
        const application = response.data.application;
        const details = document.querySelector('#applicationDetails');
        let alternativeEvidence = application.alternative_evidence || [];
        if (typeof alternativeEvidence === 'string') {
          try {
            alternativeEvidence = JSON.parse(alternativeEvidence);
          } catch {
            alternativeEvidence = [];
          }
        }
        if (!Array.isArray(alternativeEvidence)) alternativeEvidence = [];
        alternativeEvidence = alternativeEvidence.filter((item) => {
          try {
            return item && new URL(item.url).protocol === 'https:';
          } catch {
            return false;
          }
        });
        details.innerHTML = `
          <h3>Evidence submitted</h3>
          <p>${escapeHtml(application.primary_skill)} · ${escapeHtml(application.education || 'Education not supplied')}</p>
          <div class="document-links"><strong>Alternative evidence</strong>${alternativeEvidence.map((item) => `
            <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">
              ${escapeHtml(item.type || 'Portfolio')} · ${escapeHtml(item.url)}
            </a>`).join('') || '<span>No portfolio or demonstration links supplied.</span>'}</div>
          <div class="document-links">${response.data.documents.map((document) => `
            <a href="/api/platform/documents/${document.id}" target="_blank" rel="noopener">
              ${escapeHtml(document.fileName)} · ${escapeHtml(document.documentType)} · ${escapeHtml(document.courseName || '')}
            </a>`).join('') || '<span>No uploaded documents. Check the applicant’s portfolio links or assessment request.</span>'}</div>`;
        details.hidden = false;
        details.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } catch (error) {
        window.UI?.toast(error.message || 'Evidence details could not be loaded.', 'error');
      }
      return;
    }

    const readButton = event.target.closest('[data-notification-read]');
    if (readButton) {
      try {
        await api.patch(`/platform/notifications/${readButton.dataset.notificationRead}/read`, {});
        readButton.closest('.dashboard-item').classList.remove('notification-unread');
        readButton.remove();
      } catch (error) {
        window.UI?.toast(error.message || 'Notification could not be updated.', 'error');
      }
    }
  });

  document.querySelectorAll('[data-course-request]').forEach((requestForm) => {
    requestForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      try {
        await api.post('/platform/requests', {
          listingId: requestForm.dataset.courseRequest,
          message: requestForm.querySelector('textarea').value.trim()
        });
        window.UI?.toast('Your learning request has been sent.', 'success');
        window.location.reload();
      } catch (error) {
        window.UI?.toast(error.message || 'Your learning request could not be sent.', 'error');
      }
    });
  });

  if (data.learnerProfile) {
    loadTeachers().catch((error) => {
      document.querySelector('#teacherResults').innerHTML = `<p class="dashboard-error">${escapeHtml(error.message)}</p>`;
    });
    loadCourses().catch((error) => {
      document.querySelector('#courseResults').innerHTML = `<p class="dashboard-error">${escapeHtml(error.message)}</p>`;
    });
  }
};

const initialize = async () => {
  await authStore.init();
  if (!authStore.isAuthenticated) {
    window.location.href = '/login.html?redirect=%2Fdashboard.html';
    return;
  }

  try {
    const [dashboardResponse, notificationsResponse, skillsResponse, enrollmentsResponse] = await Promise.all([
      api.get('/platform/dashboard'),
      api.get('/platform/notifications'),
      api.get('/platform/skills'),
      api.get('/platform/enrollments')
    ]);
    const data = dashboardResponse.data;
    data.enrollments = enrollmentsResponse.data.enrollments;
    const categories = skillsResponse.data.categories;
    const notifications = notificationsResponse.data.notifications;
    const welcome = data.accountType === 'admin' ? 'Administrator dashboard' : `Welcome, ${authStore.user.full_name}`;
    let panel = '';
    if (data.accountType === 'admin') {
      panel = await renderAdminPanel();
    } else {
      panel = renderLearnerPanel(data) + renderTeacherPanel(data, categories);
    }

    mount.innerHTML = `
      <header class="dashboard-header" id="overview">
        <div><p class="eyebrow">SKILLCONNECT DASHBOARD</p><h1>${escapeHtml(welcome)}</h1>
          <p class="text-muted">Your progress, requests, and next steps in one place.</p></div>
        ${data.accountType === 'admin' ? '' : '<a href="/pages.html?view=opportunities" class="btn btn-outline">Explore opportunities</a>'}
      </header>
      ${data.accountType === 'none' ? '<div class="verification-panel"><h2>Complete your profile</h2><p>Choose a learner or teacher path to get started.</p><a class="btn btn-primary mt-2" href="/register.html">Finish registration</a></div>' : ''}
      ${panel}
      ${data.accountType === 'admin' ? '' : renderEnrollments(data.enrollments)}
      ${renderRequests(data.requests || [])}
      ${renderNotifications(notifications)}
    `;
    bindInteractions(data);
    if (window.lucide) window.lucide.createIcons();
  } catch (error) {
    mount.innerHTML = `<div class="verification-panel"><h1>Dashboard unavailable</h1><p>${escapeHtml(error.message || 'Please try again.')}</p>
      <button class="btn btn-outline mt-2" type="button" onclick="window.location.reload()">Try again</button></div>`;
  }
};

initialize();