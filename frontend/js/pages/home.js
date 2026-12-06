import { api } from '../core/api.js';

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

const refreshIcons = () => {
  if (window.lucide) window.lucide.createIcons();
};

const showGrid = (containerId, items, renderItem, emptyMessage) => {
  const container = document.querySelector(`#${containerId}`);
  if (!container) return;
  container.innerHTML = items.length
    ? items.map(renderItem).join('')
    : `<p class="dashboard-empty">${escapeHtml(emptyMessage)}</p>`;
  refreshIcons();
};

const showGridError = (containerId, error) => {
  const container = document.querySelector(`#${containerId}`);
  if (container) container.innerHTML = `<p class="dashboard-error">${escapeHtml(error.message || 'Content could not be loaded.')}</p>`;
};

const renderTeacher = (teacher) => `
  <article class="listing-card">
    <div class="listing-topline"><span class="listing-type">Verified teacher</span><span class="listing-mode">${escapeHtml(teacher.teachingMethod)}</span></div>
    <h3>${escapeHtml(teacher.fullName)}</h3>
    <p class="listing-detail"><strong>Skills:</strong> ${escapeHtml(teacher.skills.join(', '))}</p>
    <p class="listing-detail">${escapeHtml(teacher.education || 'Community educator')} · ${escapeHtml(teacher.experienceYears)} years’ experience</p>
    <p class="listing-detail">${escapeHtml(teacher.location || 'Location not listed')} · ${escapeHtml(teacher.languages.join(', '))}</p>
    <div class="listing-footer"><span class="listing-person">${Number(teacher.rating).toFixed(1)} / 5 · ${escapeHtml(teacher.availableHours || 0)} hrs/week</span></div>
  </article>
`;

const renderCourse = (course) => `
  <article class="listing-card">
    <div class="listing-topline"><span class="listing-type">${escapeHtml(course.category)}</span><span class="listing-mode">${escapeHtml(course.level)}</span></div>
    <h3>${escapeHtml(course.title)}</h3>
    <p class="listing-detail">${escapeHtml(course.description)}</p>
    <p class="listing-detail">With ${escapeHtml(course.teacherName)} · ${escapeHtml(course.method)} · ${escapeHtml(course.durationMinutes)} min</p>
    <div class="listing-footer"><span class="listing-person">${course.feeType === 'free' ? 'Free' : `${escapeHtml(course.feeAmount)} fee`}</span>
      <a class="listing-link" href="/pages.html?view=course&id=${course.id}">Explore course →</a></div>
  </article>
`;

const renderCommunityPost = (post) => `
  <article class="listing-card">
    <div class="listing-topline"><span class="listing-type">${escapeHtml(post.type)}</span></div>
    <h3>${escapeHtml(post.title)}</h3>
    <p class="listing-detail">${escapeHtml(post.content)}</p>
    <div class="listing-footer"><span class="listing-person">By ${escapeHtml(post.authorName)} · ${escapeHtml(post.commentsCount)} replies</span>
      <a class="listing-link" href="/pages.html?view=community">Join discussion →</a></div>
  </article>
`;

const renderOpportunity = (item) => {
  const url = secureUrl(item.applicationUrl);
  return `
    <article class="listing-card">
      <div class="listing-topline"><span class="listing-type">${escapeHtml(String(item.type).replaceAll('_', ' '))}</span><span class="listing-mode">${escapeHtml(item.location || 'Location not listed')}</span></div>
      <h3>${escapeHtml(item.title)}</h3>
      <p class="listing-detail">${escapeHtml(item.organizationName)}${item.applicationDeadline ? ` · Apply by ${escapeHtml(new Date(item.applicationDeadline).toLocaleDateString())}` : ''}</p>
      <p class="listing-detail">${escapeHtml(item.description)}</p>
      <div class="listing-footer">${url ? `<a class="listing-link" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Application details →</a>` : '<span>Application link unavailable</span>'}</div>
    </article>
  `;
};

const renderTestimonial = (item) => `
  <article class="listing-card">
    <div class="listing-topline"><span class="listing-type">Learner feedback</span><span class="listing-mode">${Number(item.rating)} / 5</span></div>
    <blockquote class="listing-detail">“${escapeHtml(item.quote)}”</blockquote>
    <div class="listing-footer"><span class="listing-person">${escapeHtml(item.reviewerName)}</span></div>
  </article>
`;

const loadCategories = async () => {
  const response = await api.get('/platform/skills');
  const categories = response.data.categories;
  const categoryGrid = document.querySelector('#catGrid');
  const categorySelect = document.querySelector('#homeSearch select[name="category"]');

  if (categorySelect) {
    categorySelect.replaceChildren(new Option('All Categories', ''));
    categories.forEach((category) => categorySelect.add(new Option(category.name, category.name)));
  }
  if (categoryGrid) {
    categoryGrid.innerHTML = categories.map((category) => `
      <a class="category-card" href="/pages.html?view=explore&category=${encodeURIComponent(category.name)}">
        <span class="category-icon"><i data-lucide="${escapeHtml(category.icon || 'sparkles')}" aria-hidden="true"></i></span>
        <span><strong>${escapeHtml(category.name)}</strong><small>${escapeHtml(category.description || 'Explore skills in this category')}</small></span>
        <span class="category-arrow" aria-hidden="true">→</span>
      </a>
    `).join('');
  }
  refreshIcons();
};

const loadSection = async (containerId, endpoint, key, renderer, emptyMessage) => {
  try {
    const response = await api.get(endpoint);
    showGrid(containerId, response.data[key], renderer, emptyMessage);
  } catch (error) {
    showGridError(containerId, error);
  }
};

const loadSummary = async () => {
  try {
    const response = await api.get('/platform/summary');
    for (const [name, value] of Object.entries(response.data.stats)) {
      const element = document.querySelector(`[data-home-stat="${name}"]`);
      if (element) element.textContent = Number(value).toLocaleString();
    }
    showGrid(
      'homeTestimonials',
      response.data.testimonials,
      renderTestimonial,
      'No public testimonials have been shared yet.'
    );
  } catch (error) {
    showGridError('homeTestimonials', error);
    document.querySelectorAll('[data-home-stat]').forEach((element) => { element.textContent = '—'; });
  }
};

document.querySelector('#homeSearch')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const params = new URLSearchParams({ view: 'explore' });
  for (const [key, value] of form.entries()) {
    if (value) params.set(key, value.toString());
  }
  window.location.href = `/pages.html?${params.toString()}`;
});

loadCategories().catch((error) => {
  showGridError('catGrid', error);
  document.querySelector('#homeSearch select[name="category"]')?.setAttribute('disabled', 'disabled');
});
loadSummary();
loadSection('homeTeachers', '/platform/teachers', 'teachers', renderTeacher, 'No teachers have been verified yet.');
loadSection('homeCourses', '/platform/courses', 'courses', renderCourse, 'No courses are available yet.');
loadSection('homeCommunity', '/platform/community', 'posts', renderCommunityPost, 'No community discussions are available yet.');
loadSection('homeOpportunities', '/platform/opportunities', 'opportunities', renderOpportunity, 'No current opportunities are listed yet.');
refreshIcons();
