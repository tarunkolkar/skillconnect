import { api } from '../core/api.js';
import { authStore } from '../core/auth.js';

const pageConfig = {
  explore: ['COURSES FROM VERIFIED TEACHERS', 'Discover a course and start learning.', 'Browse published courses from teachers whose submitted evidence was reviewed.'],
  course: ['COURSE DETAILS', 'Explore this learning path.', 'Review course details and the lessons shared by its verified teacher.'],
  teachers: ['VERIFIED TEACHERS', 'Find a teacher who fits your goals.', 'Filter approved teachers by skill, location, language, and teaching format.'],
  learners: ['LEARN TOGETHER', 'Meet people ready to learn.', 'Discover learner profiles and the skills people are working toward.'],
  exchange: ['TEACH ONE. LEARN ONE.', 'Find a real skill exchange.', 'Matches appear when two approved teachers also want to learn each other’s skills.'],
  community: ['LEARN TOGETHER', 'Knowledge grows when it is shared.', 'Ask questions, share a project, and join real discussions from the community.'],
  opportunities: ['JOBS, INTERNSHIPS & TRAINING', 'Find your next opportunity.', 'Search current opportunities shared with the SkillConnect community.'],
  notifications: ['YOUR UPDATES', 'Notifications', 'Updates from your learning requests, teaching application, and community.']
};

const icons = {
  explore: 'book-open',
  teachers: 'graduation-cap',
  learners: 'users',
  exchange: 'repeat-2',
  community: 'messages-square',
  opportunities: 'briefcase-business',
  notifications: 'bell'
};

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

const secureUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' ? url.toString() : '';
  } catch {
    return '';
  }
};

const params = new URLSearchParams(window.location.search);
const view = params.get('view') || 'explore';
const config = pageConfig[view] || pageConfig.explore;
const title = document.querySelector('#pageTitle');
const eyebrow = document.querySelector('#pageEyebrow');
const description = document.querySelector('#pageDescription');
const heading = document.querySelector('#resultsTitle');
const results = document.querySelector('#directoryResults');
const count = document.querySelector('#resultsCount');
const emptyState = document.querySelector('#emptyState');
const searchForm = document.querySelector('#directorySearch');
const queryInput = document.querySelector('#directoryQuery');
const categoryInput = document.querySelector('#directoryCategory');
const modeInput = document.querySelector('#directoryMode');
const locationInput = document.querySelector('#directoryLocation');
const filters = document.querySelector('#directoryFilters');

document.title = `${config[1].replace(/[.!]$/, '')} | SkillConnect`;
title.textContent = config[1];
eyebrow.textContent = config[0];
description.textContent = config[2];
heading.textContent = config[1];
document.querySelector('.back-link').href = '/index.html';

const updateCategoryOptions = (categories) => {
  categoryInput.replaceChildren(new Option('All categories', ''));
  categories.forEach((category) => categoryInput.add(new Option(category.name, category.name)));
  if (view === 'opportunities') {
    categoryInput.replaceChildren(
      new Option('All opportunity types', ''),
      new Option('Jobs', 'job'),
      new Option('Internships', 'internship'),
      new Option('Apprenticeships', 'apprenticeship'),
      new Option('Government programs', 'government_program'),
      new Option('Vocational training', 'vocational_training'),
      new Option('Free certifications', 'certification')
    );
  } else if (view === 'community') {
    categoryInput.replaceChildren(
      new Option('All post types', ''),
      new Option('Questions', 'question'),
      new Option('Resources', 'resource'),
      new Option('Discussions', 'discussion'),
      new Option('Projects', 'project')
    );
  }
};

const initializeFilters = () => {
  if (!['explore', 'teachers', 'learners', 'exchange', 'community', 'opportunities'].includes(view)) {
    filters.hidden = true;
    return;
  }
  if (view === 'learners') {
    categoryInput.hidden = true;
    categoryInput.closest('label').hidden = true;
    modeInput.innerHTML = '<option value="">Any format</option><option value="online">Online</option><option value="offline">In person</option><option value="both">Both</option>';
  }
  if (view === 'opportunities') {
    modeInput.hidden = true;
    modeInput.closest('label').hidden = true;
  }
  if (view === 'teachers') {
    modeInput.innerHTML = '<option value="">Any format</option><option value="online">Online</option><option value="offline">Offline</option>';
  }
  if (view === 'community' || view === 'exchange') {
    categoryInput.closest('label').hidden = true;
    modeInput.closest('label').hidden = true;
  }
};

const teacherCard = (teacher) => `
  <article class="listing-card">
    <div class="listing-icon"><i data-lucide="${escapeHtml(icons.teachers)}" aria-hidden="true"></i></div>
    <div class="listing-topline"><span class="listing-type">Verified teacher</span><span class="listing-mode">${escapeHtml(teacher.teachingMethod)}</span></div>
    <h3>${escapeHtml(teacher.fullName)}</h3>
    <p class="listing-detail"><strong>Skills:</strong> ${escapeHtml(teacher.skills.join(', '))}</p>
    <p class="listing-detail">${escapeHtml(teacher.education || 'Community educator')} · ${escapeHtml(teacher.experienceYears)} years’ experience</p>
    <p class="listing-detail">${escapeHtml(teacher.location || 'Location not listed')} · ${escapeHtml(teacher.languages.join(', '))}</p>
    <div class="listing-footer">
      <span class="listing-person">${Number(teacher.rating).toFixed(1)} / 5 · ${escapeHtml(teacher.availableHours || 0)} hrs/week</span>
      <a class="listing-link" href="/pages.html?view=explore&q=${encodeURIComponent(teacher.skills[0] || '')}">View courses →</a>
    </div>
  </article>
`;

const courseDetailCard = ({ course, modules }) => `
  <article class="listing-card course-detail-card">
    <div class="listing-topline"><span class="listing-type">${escapeHtml(course.category)}</span><span class="listing-mode">${escapeHtml(course.level)}</span></div>
    <h2>${escapeHtml(course.title)}</h2>
    <p class="listing-detail">${escapeHtml(course.description)}</p>
    <p class="listing-detail">Teacher: ${escapeHtml(course.teacherName)} · ${escapeHtml(course.method)} · ${escapeHtml(course.durationWeeks || 'Flexible')} weeks · ${escapeHtml(course.sessionCount || 'Flexible')} sessions</p>
    <p class="listing-detail">${course.feeType === 'free' ? 'Free' : `${escapeHtml(course.feeAmount)} fee`} · ${escapeHtml(course.location || 'Online')} · ${escapeHtml(course.language || 'Language not listed')}</p>
    <p class="listing-detail"><strong>Learning objectives:</strong> ${escapeHtml((course.learningObjectives || []).join(', '))}</p>
    <p class="listing-detail"><strong>Prerequisites:</strong> ${escapeHtml(course.prerequisites || 'No prerequisites listed.')}</p>
    <h3 class="mt-2">Course modules</h3>
    ${modules.length ? `<ol class="course-detail-modules">${modules.map((module) => {
      const resourceUrl = secureUrl(module.resourceUrl);
      return `<li><strong>${escapeHtml(module.title)}</strong><p>${escapeHtml(module.description || 'Learning module')}</p>
        ${module.durationMinutes ? `<small>${escapeHtml(module.durationMinutes)} minutes</small>` : ''}
        ${resourceUrl ? `<a href="${escapeHtml(resourceUrl)}" target="_blank" rel="noopener noreferrer">Open learning resource</a>` : ''}
      </li>`;
    }).join('')}</ol>` : '<p class="listing-detail">The teacher has not published course modules yet.</p>'}
    ${authStore.isAuthenticated ? `
      <button class="btn btn-primary btn-sm mt-2" type="button" data-request-course="${course.id}">Request to learn</button>
      <form class="directory-request-form" data-course-request="${course.id}" hidden>
        <label class="form-label" for="courseDetailMessage${course.id}">Message to the teacher</label>
        <textarea class="form-input" id="courseDetailMessage${course.id}" rows="2" maxlength="2000" placeholder="What are you hoping to learn?"></textarea>
        <button class="btn btn-primary btn-sm mt-1" type="submit">Send request</button>
      </form>` : `<a class="btn btn-primary btn-sm mt-2" href="/login.html?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}">Sign in to request this course</a>`}
  </article>
`;

const learnerCard = (learner) => `
  <article class="listing-card">
    <div class="listing-icon"><i data-lucide="${escapeHtml(icons.learners)}" aria-hidden="true"></i></div>
    <div class="listing-topline"><span class="listing-type">Learner</span><span class="listing-mode">${escapeHtml(learner.learningMethod)}</span></div>
    <h3>${escapeHtml(learner.fullName)}</h3>
    <p class="listing-detail">Interested in ${escapeHtml(learner.skills.join(', '))}</p>
    <p class="listing-detail">${escapeHtml(learner.skillLevel)} · ${escapeHtml(learner.location || 'Location not listed')}</p>
    <div class="listing-footer"><span class="listing-person">${escapeHtml(learner.availableHours || 0)} hrs/week · ${escapeHtml(learner.preferredLanguage || 'Language not listed')}</span></div>
  </article>
`;

const courseCard = (course) => `
  <article class="listing-card">
    <div class="listing-icon"><i data-lucide="${escapeHtml(icons.explore)}" aria-hidden="true"></i></div>
    <div class="listing-topline"><span class="listing-type">${escapeHtml(course.category)}</span><span class="listing-mode">${escapeHtml(course.level)}</span></div>
    <h3><a href="/pages.html?view=course&id=${course.id}">${escapeHtml(course.title)}</a></h3>
    <p class="listing-detail">${escapeHtml(course.description)}</p>
    <p class="listing-detail">With ${escapeHtml(course.teacherName)} · ${escapeHtml(course.method)} · ${escapeHtml(course.durationMinutes)} min</p>
    <div class="listing-footer">
      <span class="listing-person">${course.feeType === 'free' ? 'Free' : `${escapeHtml(course.feeAmount)} fee`}</span>
      <button class="listing-link button-link" type="button" data-request-course="${course.id}">Request to learn →</button>
    </div>
    <form class="directory-request-form" data-course-request="${course.id}" hidden>
      <label class="form-label" for="directoryMessage${course.id}">Message to the teacher</label>
      <textarea class="form-input" id="directoryMessage${course.id}" rows="2" maxlength="2000" placeholder="What are you hoping to learn?"></textarea>
      <button class="btn btn-primary btn-sm mt-1" type="submit">Send request</button>
    </form>
  </article>
`;

const exchangeCard = (exchange) => `
  <article class="listing-card">
    <div class="listing-icon"><i data-lucide="${escapeHtml(icons.exchange)}" aria-hidden="true"></i></div>
    <div class="listing-topline"><span class="listing-type">Mutual skill match</span><span class="listing-mode">Verified teachers</span></div>
    <h3>${escapeHtml(exchange.firstName)} and ${escapeHtml(exchange.secondName)}</h3>
    <p class="listing-detail">${escapeHtml(exchange.firstName)} teaches ${escapeHtml(exchange.firstTeaches)} and wants to learn ${escapeHtml(exchange.firstWants)}.</p>
    <p class="listing-detail">${escapeHtml(exchange.secondName)} teaches the skill ${escapeHtml(exchange.firstWants)} and wants to learn ${escapeHtml(exchange.firstTeaches)}.</p>
    <div class="listing-footer"><span class="listing-person">${escapeHtml(exchange.firstLocation || 'Location not listed')} · ${escapeHtml(exchange.secondLocation || 'Location not listed')}</span></div>
  </article>
`;

const opportunityCard = (item) => {
  const deadline = item.applicationDeadline
    ? `Apply by ${escapeHtml(new Date(item.applicationDeadline).toLocaleDateString())}`
    : 'No deadline listed';
  const applicationUrl = secureUrl(item.applicationUrl);
  return `
    <article class="listing-card">
      <div class="listing-icon"><i data-lucide="${escapeHtml(icons.opportunities)}" aria-hidden="true"></i></div>
      <div class="listing-topline"><span class="listing-type">${escapeHtml(item.type.replaceAll('_', ' '))}</span><span class="listing-mode">${escapeHtml(item.location || 'Location not listed')}</span></div>
      <h3>${escapeHtml(item.title)}</h3>
      <p class="listing-detail">${escapeHtml(item.organizationName)} · ${escapeHtml(deadline)}</p>
      <p class="listing-detail">${escapeHtml(item.description)}</p>
      <p class="listing-detail"><strong>Eligibility:</strong> ${escapeHtml(item.eligibility || 'See application details.')}</p>
      <div class="listing-footer"><span class="listing-person">${escapeHtml((item.requiredSkills || []).join(', '))}</span>
        ${applicationUrl ? `<a class="listing-link" href="${escapeHtml(applicationUrl)}" target="_blank" rel="noopener noreferrer">Apply →</a>` : '<span>Application link unavailable</span>'}</div>
    </article>`;
};

const communityCard = (post) => `
  <article class="listing-card community-card" data-post="${post.id}">
    <div class="listing-icon"><i data-lucide="${escapeHtml(icons.community)}" aria-hidden="true"></i></div>
    <div class="listing-topline"><span class="listing-type">${escapeHtml(post.type)}</span><span class="listing-mode">${escapeHtml(new Date(post.createdAt).toLocaleDateString())}</span></div>
    <h3>${escapeHtml(post.title)}</h3>
    <p class="listing-detail">${escapeHtml(post.content)}</p>
    <div class="listing-footer">
      <span class="listing-person">By ${escapeHtml(post.authorName)} · ${escapeHtml(post.commentsCount)} replies</span>
      <div class="community-actions">
        <button class="listing-link button-link" type="button" data-like-post="${post.id}">Like (${escapeHtml(post.likesCount)})</button>
        <button class="listing-link button-link" type="button" data-show-comments="${post.id}">Comments</button>
      </div>
    </div>
    <div class="post-comments" data-comments-for="${post.id}" hidden></div>
  </article>
`;

const notificationCard = (item) => `
  <article class="listing-card">
    <div class="listing-icon"><i data-lucide="${escapeHtml(icons.notifications)}" aria-hidden="true"></i></div>
    <div class="listing-topline"><span class="listing-type">${item.isRead ? 'Read' : 'New'}</span><span class="listing-mode">${escapeHtml(new Date(item.createdAt).toLocaleString())}</span></div>
    <h3>${escapeHtml(item.title)}</h3><p class="listing-detail">${escapeHtml(item.body)}</p>
    ${item.actionUrl ? `<a class="listing-link" href="${escapeHtml(item.actionUrl)}">Open update →</a>` : ''}
    ${item.isRead ? '' : `<button class="listing-link button-link" type="button" data-read-notification="${item.id}">Mark as read</button>`}
  </article>`;

const showItems = (items, renderer) => {
  results.innerHTML = items.map(renderer).join('');
  count.textContent = `${items.length} ${items.length === 1 ? 'result' : 'results'}`;
  results.hidden = items.length === 0;
  emptyState.hidden = items.length > 0;
  if (window.lucide) window.lucide.createIcons();
};

const showError = (error) => {
  results.hidden = false;
  emptyState.hidden = true;
  results.innerHTML = `<div class="dashboard-error">${escapeHtml(error.message || 'The results could not be loaded.')}</div>`;
};

const loadResults = async (filters = {}) => {
  try {
    const query = filters.q || '';
    const category = filters.category || '';
    const mode = filters.mode || '';
    const location = filters.location || '';
    const queryParams = new URLSearchParams();
    let response;
    let items;
    let renderer;

    if (view === 'course') {
      const courseId = params.get('id');
      if (!/^\d+$/.test(courseId || '')) throw new Error('Choose a valid course.');
      response = await api.get(`/platform/courses/${courseId}`);
      items = [response.data];
      renderer = courseDetailCard;
    } else if (view === 'explore') {
      if (query) queryParams.set('search', query);
      if (category) queryParams.set('category', category);
      if (mode) queryParams.set('method', mode);
      response = await api.get(`/platform/courses?${queryParams}`);
      items = response.data.courses;
      renderer = courseCard;
    } else if (view === 'teachers') {
      if (query) queryParams.set('skill', query);
      if (category) queryParams.set('category', category);
      if (location) queryParams.set('location', location);
      if (mode) queryParams.set('method', mode);
      response = await api.get(`/platform/teachers?${queryParams}`);
      items = response.data.teachers;
      renderer = teacherCard;
    } else if (view === 'learners') {
      if (query) queryParams.set('skill', query);
      if (category) queryParams.set('category', category);
      if (location) queryParams.set('location', location);
      if (mode) queryParams.set('method', mode);
      response = await api.get(`/platform/learners?${queryParams}`);
      items = response.data.learners;
      renderer = learnerCard;
    } else if (view === 'exchange') {
      response = await api.get('/platform/exchanges');
      items = response.data.exchanges.filter((item) => !query ||
        `${item.firstTeaches} ${item.firstWants} ${item.firstName} ${item.secondName}`.toLowerCase().includes(query.toLowerCase()));
      renderer = exchangeCard;
    } else if (view === 'community') {
      if (query) queryParams.set('search', query);
      if (category) queryParams.set('type', category);
      response = await api.get(`/platform/community?${queryParams}`);
      items = response.data.posts;
      renderer = communityCard;
    } else if (view === 'opportunities') {
      if (query) queryParams.set('search', query);
      if (category) queryParams.set('type', category);
      if (location) queryParams.set('location', location);
      response = await api.get(`/platform/opportunities?${queryParams}`);
      items = response.data.opportunities;
      renderer = opportunityCard;
    } else if (view === 'notifications') {
      response = await api.get('/platform/notifications');
      items = response.data.notifications;
      renderer = notificationCard;
    } else {
      items = [];
      renderer = () => '';
    }

    showItems(items, renderer);
  } catch (error) {
    showError(error);
  }
};

const loadComments = async (postId, container) => {
  try {
    const response = await api.get(`/platform/community/${postId}/comments`);
    const comments = response.data.comments;
    container.innerHTML = `
      ${comments.length ? comments.map((comment) => `<p class="post-comment"><strong>${escapeHtml(comment.authorName)}</strong> ${escapeHtml(comment.content)}</p>`).join('') : '<p class="text-muted">No replies yet.</p>'}
      ${authStore.isAuthenticated ? `<form data-comment-form="${postId}" class="post-comment-form">
        <label class="visually-hidden" for="comment${postId}">Add a comment</label>
        <input class="form-input" id="comment${postId}" name="content" maxlength="4000" required placeholder="Add a helpful reply">
        <button class="btn btn-primary btn-sm" type="submit">Reply</button>
      </form>` : '<a href="/login.html">Log in to reply</a>'}`;
  } catch (error) {
    container.textContent = error.message || 'Comments could not be loaded.';
  }
};

const bindActions = () => {
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const formData = new FormData(searchForm);
    const values = Object.fromEntries(formData.entries());
    const searchParams = new URLSearchParams({ view });
    Object.entries(values).forEach(([key, value]) => { if (value) searchParams.set(key, value); });
    window.history.replaceState({}, '', `${window.location.pathname}?${searchParams}`);
    loadResults(values);
  });

  document.querySelector('#clearSearch').addEventListener('click', () => {
    searchForm.reset();
    loadResults();
    window.history.replaceState({}, '', `${window.location.pathname}?view=${encodeURIComponent(view)}`);
  });

  results.addEventListener('click', async (event) => {
    const requestButton = event.target.closest('[data-request-course]');
    if (requestButton) {
      const requestForm = results.querySelector(`[data-course-request="${requestButton.dataset.requestCourse}"]`);
      requestForm.hidden = !requestForm.hidden;
      return;
    }

    const likeButton = event.target.closest('[data-like-post]');
    if (likeButton) {
      try {
        await api.post(`/platform/community/${likeButton.dataset.likePost}/like`, {});
        await loadResults(Object.fromEntries(new FormData(searchForm).entries()));
      } catch (error) {
        window.UI?.toast(error.message || 'Please log in to like a post.', 'error');
      }
      return;
    }

    const commentsButton = event.target.closest('[data-show-comments]');
    if (commentsButton) {
      const container = results.querySelector(`[data-comments-for="${commentsButton.dataset.showComments}"]`);
      container.hidden = !container.hidden;
      if (!container.hidden) await loadComments(commentsButton.dataset.showComments, container);
      return;
    }

    const readButton = event.target.closest('[data-read-notification]');
    if (readButton) {
      try {
        await api.patch(`/platform/notifications/${readButton.dataset.readNotification}/read`, {});
        await loadResults();
      } catch (error) {
        window.UI?.toast(error.message || 'Notification could not be updated.', 'error');
      }
    }
  });

  results.addEventListener('submit', async (event) => {
    const requestForm = event.target.closest('[data-course-request]');
    if (requestForm) {
      event.preventDefault();
      try {
        await api.post('/platform/requests', {
          listingId: requestForm.dataset.courseRequest,
          message: requestForm.querySelector('textarea').value.trim()
        });
        window.UI?.toast('Your learning request has been sent.', 'success');
        requestForm.reset();
        requestForm.hidden = true;
      } catch (error) {
        window.UI?.toast(error.message || 'Your learning request could not be sent.', 'error');
      }
      return;
    }

    const commentForm = event.target.closest('[data-comment-form]');
    if (commentForm) {
      event.preventDefault();
      try {
        await api.post(`/platform/community/${commentForm.dataset.commentForm}/comments`, {
          content: commentForm.elements.content.value.trim()
        });
        await loadComments(commentForm.dataset.commentForm, commentForm.closest('.post-comments'));
      } catch (error) {
        window.UI?.toast(error.message || 'Your reply could not be posted.', 'error');
      }
    }
  });
};

const initialize = async () => {
  await authStore.init();
  if (['profile', 'settings', 'meeting'].includes(view)) {
    window.location.replace(authStore.isAuthenticated ? '/dashboard.html' : '/login.html');
    return;
  }
  const categoriesResponse = await api.get('/platform/skills').catch(() => null);
  updateCategoryOptions(categoriesResponse?.data?.categories || []);
  initializeFilters();

  if (view === 'notifications' && !authStore.isAuthenticated) {
    document.querySelector('.directory-intro').textContent = 'Sign in to see updates about your learning requests and teacher application.';
    showItems([], notificationCard);
    return;
  }

  if (view === 'community' && authStore.isAuthenticated) {
    const composer = document.createElement('form');
    composer.className = 'community-composer';
    composer.innerHTML = `
      <h2>Share with the community</h2>
      <label class="form-label" for="postTitle">Title</label>
      <input class="form-input" id="postTitle" name="title" minlength="4" maxlength="255" required>
      <label class="form-label" for="postContent">Your question, resource, discussion, or project</label>
      <textarea class="form-input" id="postContent" name="content" minlength="10" maxlength="10000" rows="3" required></textarea>
      <label class="form-label" for="postType">Post type</label>
      <select class="form-input" id="postType" name="type"><option value="question">Question</option><option value="resource">Resource</option><option value="discussion">Discussion</option><option value="project">Project</option></select>
      <button class="btn btn-primary mt-1" type="submit">Publish post</button>`;
    document.querySelector('.directory-content').insertBefore(composer, document.querySelector('.directory-heading'));
    composer.addEventListener('submit', async (event) => {
      event.preventDefault();
      const body = Object.fromEntries(new FormData(composer).entries());
      try {
        await api.post('/platform/community', body);
        composer.reset();
        await loadResults();
      } catch (error) {
        window.UI?.toast(error.message || 'The post could not be published.', 'error');
      }
    });
  }

  const initial = {
    q: params.get('q') || '',
    category: params.get('category') || '',
    mode: ['online', 'offline'].includes(params.get('mode')) ? params.get('mode') : '',
    location: params.get('location') || ''
  };
  queryInput.value = initial.q;
  categoryInput.value = initial.category;
  modeInput.value = initial.mode;
  locationInput.value = initial.location;
  bindActions();
  await loadResults(initial);
};

initialize().catch((error) => showError(error));
