import { api } from '../core/api.js';

const status = document.querySelector('#passwordResetStatus');
const forgotForm = document.querySelector('#forgotPasswordForm');
const resetForm = document.querySelector('#resetPasswordForm');

forgotForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = forgotForm.querySelector('button[type="submit"]');
  submit.disabled = true;
  status.textContent = '';
  status.dataset.state = 'error';
  try {
    const response = await api.post('/auth/forgot-password', {
      email: forgotForm.elements.email.value.trim()
    });
    status.textContent = response.message;
    status.dataset.state = 'success';
    forgotForm.reset();
  } catch (error) {
    status.textContent = error.message || 'The reset request could not be completed. Please try again later.';
  } finally {
    submit.disabled = false;
  }
});

resetForm?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const submit = resetForm.querySelector('button[type="submit"]');
  const token = new URLSearchParams(window.location.search).get('token');
  const password = resetForm.elements.password.value;
  if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
    status.textContent = 'This reset link is invalid. Request a new one.';
    return;
  }
  if (password !== document.querySelector('#confirmNewPassword').value) {
    status.textContent = 'The passwords do not match.';
    return;
  }

  submit.disabled = true;
  status.textContent = '';
  status.dataset.state = 'error';
  try {
    const response = await api.post(`/auth/reset-password/${encodeURIComponent(token)}`, { password });
    status.textContent = response.message;
    status.dataset.state = 'success';
    resetForm.reset();
  } catch (error) {
    status.textContent = error.message || 'The reset link may have expired. Request a new one.';
  } finally {
    submit.disabled = false;
  }
});
