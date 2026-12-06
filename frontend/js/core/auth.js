// frontend/js/core/auth.js
import { api } from './api.js';
import { store } from './store.js';

export const authStore = store({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  initPromise: null,

  async init() {
    if (this.initPromise) return this.initPromise;
    this.initPromise = (async () => {
      try {
        const res = await api.get('/auth/me');
        this.user = res.data.user;
        this.isAuthenticated = true;
      } catch {
        this.user = null;
        this.isAuthenticated = false;
      } finally {
        this.isLoading = false;
      }
    })();
    return this.initPromise;
  },

  async login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    this.user = res.data.user; this.isAuthenticated = true;
    return res;
  },

  async register(data) {
    const res = await api.post('/auth/register', data);
    this.user = res.data.user; this.isAuthenticated = true;
    return res;
  },

  logout() {
    api.post('/auth/logout').finally(() => {
      this.user = null; this.isAuthenticated = false;
      window.location.href = '/login.html';
    });
  },

  updateProfile(data) {
    this.user = { ...this.user, ...data };
  }
});