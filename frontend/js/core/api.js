// frontend/js/core/api.js
import { UI } from './ui.js';

const API_BASE = '/api';

class ApiClient {
  constructor() {
    this.interceptors = { request: [], response: [] };
  }

  async request(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const config = {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      credentials: 'include', // CRITICAL for HttpOnly Cookies
      ...options
    };
    if (options.body && !(options.body instanceof FormData)) config.body = JSON.stringify(options.body);

    // Request Interceptors
    for (const fn of this.interceptors.request) await fn(config);

    try {
      const res = await fetch(url, config);
      const data = await res.json().catch(() => ({}));
      
      // Response Interceptors
      for (const fn of this.interceptors.response) await fn(data, res);

      if (!res.ok) throw { status: res.status, ...data };
      return data;
    } catch (err) {
      if (err.status === 401 && !endpoint.includes('/auth/')) {
        // Try Refresh Token automatically
        const refreshed = await this.refreshToken();
        if (refreshed) return this.request(endpoint, options); // Retry once
        else { authStore.logout(); window.location.href = '/login.html'; }
      }
      throw err;
    }
  }

  async refreshToken() {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, { method: 'POST', credentials: 'include' });
      return res.ok;
    } catch { return false; }
  }

  get(url, opts) { return this.request(url, { ...opts, method: 'GET' }); }
  post(url, body, opts) { return this.request(url, { ...opts, method: 'POST', body }); }
  put(url, body, opts) { return this.request(url, { ...opts, method: 'PUT', body }); }
  delete(url, opts) { return this.request(url, { ...opts, method: 'DELETE' }); }
  upload(url, formData, opts) { 
    return this.request(url, { ...opts, method: 'POST', body: formData, headers: {} }); // Let browser set Content-Type
  }
}

export const api = new ApiClient();

// Global Error Interceptor
api.interceptors.response.push((data, res) => {
  if (!res.ok && data.message) UI.toast(data.message, 'error');
});