const listings = {
  explore: {
    eyebrow: 'LEARN SOMETHING NEW',
    title: 'Find your next skill.',
    description: 'Explore practical skills shared by people in your community. Learn at your pace, from people who love what they do.',
    heading: 'Popular skills',
    items: [
      { title: 'Python for curious beginners', type: 'Learn together', category: 'Technology', detail: 'Start with the essentials and build a small project with a friendly peer.', person: 'Maya R.', icon: 'code-2', mode: 'Online' },
      { title: 'Designing with Figma', type: 'Learn together', category: 'Design', detail: 'Get comfortable with layouts, components, and a simple prototype.', person: 'Noah K.', icon: 'pen-tool', mode: 'Online' },
      { title: 'Everyday Spanish conversation', type: 'Learn together', category: 'Languages', detail: 'Practice useful phrases and build confidence through relaxed conversation.', person: 'Lucía G.', icon: 'languages', mode: 'Online' },
      { title: 'Guitar basics, one song at a time', type: 'Learn together', category: 'Music', detail: 'Learn chords, rhythm, and the building blocks of a song.', person: 'Arjun P.', icon: 'music-2', mode: 'In person' },
      { title: 'Portfolio and career storytelling', type: 'Learn together', category: 'Business', detail: 'Tell a clearer story about your work and what you want to do next.', person: 'Avery T.', icon: 'briefcase-business', mode: 'Online' },
      { title: 'Make fresh pasta at home', type: 'Learn together', category: 'Food', detail: 'Learn a few simple techniques and leave with a recipe to try again.', person: 'Elena M.', icon: 'chef-hat', mode: 'In person' }
    ]
  },
  teachers: {
    eyebrow: 'LEARN FROM A PEER',
    title: 'Meet your next teacher.',
    description: 'Find generous people ready to share what they know, one practical lesson at a time.',
    heading: 'Community teachers',
    items: [
      { title: 'Maya R.', type: 'Python & web development', category: 'Technology', detail: 'Patient, project-based sessions for first-time coders.', person: 'Beginner friendly', icon: 'code-2', mode: 'Online' },
      { title: 'Noah K.', type: 'Product and visual design', category: 'Design', detail: 'Learn Figma fundamentals and how to shape a clear design system.', person: '5 years of practice', icon: 'pen-tool', mode: 'Online' },
      { title: 'Lucía G.', type: 'Spanish conversation', category: 'Languages', detail: 'Low-pressure conversation practice for everyday situations.', person: 'Native speaker', icon: 'languages', mode: 'Online' },
      { title: 'Arjun P.', type: 'Guitar', category: 'Music', detail: 'Friendly beginner lessons built around songs you enjoy.', person: 'Weekend musician', icon: 'music-2', mode: 'In person' }
    ]
  },
  learners: {
    eyebrow: 'SHARE WHAT YOU KNOW',
    title: 'Help someone grow.',
    description: 'Meet curious learners, share your experience, and make learning a two-way exchange.',
    heading: 'Learners looking for a guide',
    items: [
      { title: 'Sam is learning front-end development', type: 'Looking for a teacher', category: 'Technology', detail: 'Knows basic HTML and CSS and wants to build a first portfolio.', person: 'Sam D.', icon: 'code-2', mode: 'Online' },
      { title: 'Priya wants to improve her portfolio', type: 'Looking for a teacher', category: 'Design', detail: 'Looking for feedback on case studies and visual storytelling.', person: 'Priya S.', icon: 'palette', mode: 'Online' },
      { title: 'Jordan is practicing Spanish', type: 'Looking for a conversation partner', category: 'Languages', detail: 'Would love a relaxed partner for weekly speaking practice.', person: 'Jordan L.', icon: 'languages', mode: 'Online' },
      { title: 'Casey wants to learn guitar', type: 'Looking for a teacher', category: 'Music', detail: 'Starting from scratch and excited to learn a few favorite songs.', person: 'Casey W.', icon: 'music-2', mode: 'In person' }
    ]
  },
  exchange: {
    eyebrow: 'TEACH ONE. LEARN ONE.',
    title: 'Trade skills, grow together.',
    description: 'Pair what you know with what you want to learn. No money changes hands—just time, curiosity, and shared knowledge.',
    heading: 'Possible skill exchanges',
    items: [
      { title: 'Python ↔ Graphic design', type: 'A balanced skill swap', category: 'Technology', detail: 'Trade beginner coding lessons for a guided introduction to visual design.', person: 'Maya R. + Noah K.', icon: 'repeat-2', mode: 'Online' },
      { title: 'Spanish ↔ Guitar', type: 'A balanced skill swap', category: 'Languages', detail: 'Practice conversation and learn a few favorite guitar chords together.', person: 'Lucía G. + Arjun P.', icon: 'repeat-2', mode: 'Flexible' },
      { title: 'Baking ↔ Photography', type: 'A balanced skill swap', category: 'Food', detail: 'Share a baking session in exchange for tips on taking better photos.', person: 'Elena M. + Taylor B.', icon: 'repeat-2', mode: 'In person' }
    ]
  },
  community: {
    eyebrow: 'A COMMUNITY THAT SHARES',
    title: 'Learning is better together.',
    description: 'Swap ideas, celebrate small wins, and find encouragement from people who are learning right alongside you.',
    heading: 'From the community',
    items: [
      { title: 'What helped you stay consistent while learning?', type: 'Community discussion', category: 'Wellness', detail: 'Share the routines, reminders, or small goals that make practice stick.', person: '18 replies', icon: 'messages-square', mode: 'Discussion' },
      { title: 'Show us what you made this week', type: 'Community showcase', category: 'Design', detail: 'A welcoming space to share a work-in-progress and get kind feedback.', person: '32 projects', icon: 'sparkles', mode: 'Showcase' },
      { title: 'First month of learning Python: my notes', type: 'Community story', category: 'Technology', detail: 'A peer shares the resources and lessons that made the first month easier.', person: '6 min read', icon: 'book-open', mode: 'Story' }
    ]
  }
};

const standalonePages = {
  profile: {
    eyebrow: 'YOUR SPACE',
    title: 'Your learning profile.',
    description: 'Your profile is where you can share what you know, what you want to learn, and when you’re available.',
    heading: 'Make your profile yours',
    items: [{ title: 'Start with your skills', type: 'A great first step', category: 'Technology', detail: 'Create an account to add skills you can teach and topics you’re excited to learn.', person: 'About you', icon: 'user-round', mode: 'Get started' }]
  },
  settings: {
    eyebrow: 'ACCOUNT PREFERENCES',
    title: 'Your settings.',
    description: 'Sign in to manage your account and keep your learning preferences up to date.',
    heading: 'Account access',
    items: [{ title: 'Sign in to manage your account', type: 'Your account, your way', category: 'Business', detail: 'Account preferences become available after you sign in to SkillConnect.', person: 'Account', icon: 'settings-2', mode: 'Login' }]
  },
  notifications: {
    eyebrow: 'UPDATES',
    title: 'You’re all caught up.',
    description: 'When you have a new session request or community update, you’ll find it here.',
    heading: 'No new notifications',
    items: [{ title: 'Make your first connection', type: 'Your next step', category: 'Languages', detail: 'Explore skills and find a learner, teacher, or exchange partner to connect with.', person: 'Welcome to SkillConnect', icon: 'bell', mode: 'Explore' }]
  },
  meeting: {
    eyebrow: 'YOUR LEARNING SESSION',
    title: 'Ready to learn together?',
    description: 'Your session details and meeting link will appear here when a session has been arranged.',
    heading: 'Session information',
    items: [{ title: 'Python Basics with Ananya Rao', type: 'Upcoming session', category: 'Technology', detail: 'Tomorrow at 5:00 PM · Online. For now, visit your dashboard to review your schedule.', person: 'Scheduled session', icon: 'calendar-days', mode: 'Dashboard' }]
  },
  'forgot-password': {
    eyebrow: 'ACCOUNT HELP',
    title: 'Let’s get you back in.',
    description: 'Password recovery is not available yet. You can return to sign in or create a new account.',
    heading: 'Need a hand?',
    items: [{ title: 'Return to sign in', type: 'Account access', category: 'Business', detail: 'If you remember your password, head back to the login page.', person: 'Sign in', icon: 'key-round', mode: 'Login' }]
  }
};

const routeParams = new URLSearchParams(window.location.search);
const view = routeParams.get('view') || 'explore';
const page = listings[view] || standalonePages[view] || listings.explore;
const title = document.querySelector('#pageTitle');
const eyebrow = document.querySelector('#pageEyebrow');
const description = document.querySelector('#pageDescription');
const heading = document.querySelector('#resultsTitle');
const results = document.querySelector('#directoryResults');
const resultsCount = document.querySelector('#resultsCount');
const emptyState = document.querySelector('#emptyState');
const form = document.querySelector('#directorySearch');
const queryInput = document.querySelector('#directoryQuery');
const categoryInput = document.querySelector('#directoryCategory');
const modeInput = document.querySelector('#directoryMode');

document.title = `${page.title.replace(/[.!]$/, '')} | SkillConnect`;
title.textContent = page.title;
eyebrow.textContent = page.eyebrow;
description.textContent = page.description;
heading.textContent = page.heading;

if (routeParams.has('q')) queryInput.value = routeParams.get('q');
if (routeParams.has('category')) categoryInput.value = routeParams.get('category');
if (routeParams.has('mode')) modeInput.value = routeParams.get('mode') === 'online' ? 'Online' : routeParams.get('mode') === 'offline' ? 'In person' : routeParams.get('mode');

const destinationFor = (item) => {
  if (view === 'notifications') return '/pages.html?view=explore';
  if (view === 'meeting') return '/dashboard.html';
  if (view === 'forgot-password' || view === 'settings') return '/login.html';
  if (view === 'profile') return '/register.html';
  if (view === 'community') return '/register.html';
  if (view === 'learners') return '/pages.html?view=community';
  if (view === 'exchange') return '/register.html?mode=exchange';
  return '/register.html?mode=learn';
};

function renderItems() {
  const query = queryInput.value.trim().toLowerCase();
  const category = categoryInput.value;
  const matches = page.items.filter(item => {
    const text = `${item.title} ${item.type} ${item.category} ${item.detail} ${item.person}`.toLowerCase();
    return (!query || text.includes(query)) && (!category || item.category === category) && (!modeInput.value || item.mode === modeInput.value);
  });

  results.innerHTML = matches.map(item => `
    <article class="listing-card">
      <div class="listing-icon"><i data-lucide="${item.icon}" aria-hidden="true"></i></div>
      <div class="listing-topline"><span class="listing-type">${item.type}</span><span class="listing-mode">${item.mode}</span></div>
      <h3>${item.title}</h3>
      <p class="listing-detail">${item.detail}</p>
      <div class="listing-footer">
        <span class="listing-person"><i data-lucide="user-round" aria-hidden="true"></i>${item.person}</span>
        <a class="listing-link" href="${destinationFor(item)}" aria-label="Connect about ${item.title}">Connect <span aria-hidden="true">→</span></a>
      </div>
    </article>
  `).join('');
  resultsCount.textContent = `${matches.length} ${matches.length === 1 ? 'option' : 'options'}`;
  results.hidden = matches.length === 0;
  emptyState.hidden = matches.length > 0;
  if (window.lucide) window.lucide.createIcons();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const params = new URLSearchParams({ view });
  if (queryInput.value.trim()) params.set('q', queryInput.value.trim());
  if (categoryInput.value) params.set('category', categoryInput.value);
  if (modeInput.value) params.set('mode', modeInput.value);
  window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`);
  renderItems();
});

document.querySelector('#clearSearch').addEventListener('click', () => {
  queryInput.value = '';
  categoryInput.value = '';
  modeInput.value = '';
  window.history.replaceState({}, '', `${window.location.pathname}?view=${encodeURIComponent(view)}`);
  renderItems();
});

renderItems();
