// frontend/js/app.js
import { authStore } from './core/auth.js';
import { UI } from './core/ui.js';
import { Navbar } from './components/Navbar.js';

const renderNavbar = () => {
  document.querySelectorAll('[data-component="navbar"]').forEach(el => new Navbar(el).render());
};

renderNavbar();

const page = document.documentElement.dataset.page || document.body.dataset.page;
if (page === 'home') import('./pages/home.js');
if (page === 'dashboard') import('./pages/dashboard.js');
if (page === 'auth') import('./pages/auth.js');
if (page === 'directory') import('./pages/directory.js');
if (page === 'register') import('./pages/register.js');
if (page === 'password-reset') import('./pages/password-reset.js');

document.body.addEventListener('click', e => {
  if (e.target.matches('[data-logout]')) authStore.logout();
});

authStore.init().then(renderNavbar);

// Make UI globally accessible for inline handlers (optional)
window.UI = UI;