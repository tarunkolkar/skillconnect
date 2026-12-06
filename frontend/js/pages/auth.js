import { authStore } from '../core/auth.js';

const form = document.querySelector('#loginForm');
if (form) {
  const status = document.querySelector('#loginStatus');
  const submit = form.querySelector('button[type="submit"]');
  const password = form.querySelector('#password');

  form.querySelector('.password-toggle')?.addEventListener('click', (event) => {
    const button = event.currentTarget;
    const visible = password.type === 'password';
    password.type = visible ? 'text' : 'password';
    button.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    status.textContent = '';
    status.dataset.state = 'error';
    submit.disabled = true;
    try {
      await authStore.login(form.elements.email.value.trim(), password.value);
      status.textContent = 'Signed in successfully. Redirecting…';
      status.dataset.state = 'success';
      const requestedPath = new URLSearchParams(window.location.search).get('redirect');
      let destination = '/dashboard.html';
      if (requestedPath) {
        const candidate = new URL(requestedPath, window.location.origin);
        if (candidate.origin === window.location.origin) {
          destination = `${candidate.pathname}${candidate.search}${candidate.hash}`;
        }
      }
      window.location.assign(destination);
    } catch (error) {
      status.textContent = error.message || 'Sign in failed. Check your email and password.';
      submit.disabled = false;
    }
  });
}