const categories = [
  { name: 'Technology', icon: 'code-2', description: 'Build practical digital skills' },
  { name: 'Design', icon: 'palette', description: 'Bring creative ideas to life' },
  { name: 'Languages', icon: 'languages', description: 'Connect across cultures' },
  { name: 'Music', icon: 'music-2', description: 'Learn, play, and make music' },
  { name: 'Business', icon: 'briefcase-business', description: 'Grow your career and ideas' },
  { name: 'Wellness', icon: 'heart-pulse', description: 'Make time for healthy habits' }
];

const categoryGrid = document.querySelector('#catGrid');
const categorySelect = document.querySelector('#homeSearch select[name="category"]');
if (categorySelect) {
  categorySelect.innerHTML += categories.map(category =>
    `<option value="${category.name}">${category.name}</option>`
  ).join('');
}

if (categoryGrid) {
  categoryGrid.innerHTML = categories.map(category => `
    <a class="category-card" href="/pages.html?view=explore&category=${encodeURIComponent(category.name)}">
      <span class="category-icon"><i data-lucide="${category.icon}"></i></span>
      <span><strong>${category.name}</strong><small>${category.description}</small></span>
      <span class="category-arrow" aria-hidden="true">→</span>
    </a>
  `).join('');
}

document.querySelector('#homeSearch')?.addEventListener('submit', event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const params = new URLSearchParams();
  for (const [key, value] of form.entries()) {
    if (value) params.set(key === 'q' ? 'q' : key, value.toString());
  }
  window.location.href = `/pages.html?view=explore&${params.toString()}`;
});

if (window.lucide) window.lucide.createIcons();