// frontend/js/components/Navbar.js
import { authStore } from '../core/auth.js';
import { api } from '../core/api.js';

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));

export class Navbar {
  constructor(container) { this.container = container; }
  
  render() {
    const isAuth = authStore.isAuthenticated;
    const user = authStore.user;
    
    this.container.innerHTML = `
      <header class="header" role="banner">
        <div class="container header-inner">
          <a href="/index.html" class="logo" aria-label="SkillConnect Home">
            <svg class="logo-icon" viewBox="0 0 32 32" fill="none" width="36" height="36"><rect width="32" height="32" rx="8" fill="var(--primary)"/><path d="M10 16L14 20L22 12" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span>SkillConnect</span>
          </a>
          
          <nav class="nav-desktop" id="navDesktop">
            <a href="/index.html">Home</a>
            <a href="/pages.html?view=explore">Explore Skills</a>
            <a href="/pages.html?view=teachers">Find a Teacher</a>
            <a href="/pages.html?view=learners">Find a Learner</a>
            <a href="/pages.html?view=exchange" class="nav-highlight"><i data-lucide="repeat-2"></i> Skill Exchange</a>
            <a href="/pages.html?view=community">Community</a>
            <a href="/pages.html?view=opportunities">Opportunities</a>
          </nav>

          <div class="header-actions">
            ${!isAuth ? `
              <a href="/login.html" class="btn btn-ghost">Login</a>
              <a href="/register.html" class="btn btn-primary">Get Started</a>
            ` : `
              <div class="dropdown" id="notifDropdown">
                <button class="icon-btn" aria-label="Notifications"><i data-lucide="bell"></i><span class="badge-count" id="notifCount" hidden>0</span></button>
                <div class="dropdown-menu" role="menu" id="notifMenu"><a href="/pages.html?view=notifications">Loading notifications…</a></div>
              </div>
              <div class="dropdown" id="userDropdown">
                <button class="avatar-btn" aria-label="User Menu">
                  <img src="${escapeHtml(user?.profile_image || 'assets/images/default-avatar.png')}" alt="" class="avatar">
                </button>
                <div class="dropdown-menu" role="menu">
                  <div class="dropdown-header">
                    <img src="${escapeHtml(user?.profile_image || 'assets/images/default-avatar.png')}" alt="" class="avatar avatar-sm">
                      <div><strong>${escapeHtml(user?.full_name)}</strong><small>${escapeHtml(user?.email)}</small></div>
                  </div>
                  <hr>
                  <a href="/dashboard.html" role="menuitem"><i data-lucide="layout-dashboard"></i> Dashboard</a>
                  <a href="/pages.html?view=profile" role="menuitem"><i data-lucide="user"></i> My Profile</a>
                  <a href="/pages.html?view=settings" role="menuitem"><i data-lucide="settings"></i> Settings</a>
                  <hr>
                  <button data-logout role="menuitem" class="dropdown-item danger"><i data-lucide="log-out"></i> Logout</button>
                </div>
              </div>
            `}
            <button class="menu-toggle" aria-label="Menu" aria-expanded="false"><i data-lucide="menu"></i></button>
          </div>
        </div>
        
        <nav class="nav-mobile" id="navMobile" hidden>
          <a href="/index.html">Home</a>
          <a href="/pages.html?view=explore">Explore Skills</a>
          <a href="/pages.html?view=teachers">Find a Teacher</a>
          <a href="/pages.html?view=learners">Find a Learner</a>
          <a href="/pages.html?view=exchange">Skill Exchange</a>
          <a href="/pages.html?view=community">Community</a>
          <a href="/pages.html?view=opportunities">Opportunities</a>
          ${!isAuth ? `<div class="mobile-auth"><a href="/login.html" class="btn btn-block btn-outline">Login</a><a href="/register.html" class="btn btn-block btn-primary">Register</a></div>` : `<a href="/dashboard.html" class="btn btn-block">Dashboard</a>`}
        </nav>
      </header>
    `;
    
    // Lucide Icons
    if (window.lucide) lucide.createIcons();
    if (isAuth) this.loadNotifications();
    
    // Mobile Toggle
    const toggle = this.container.querySelector('.menu-toggle');
    const mobileNav = this.container.querySelector('#navMobile');
    toggle?.addEventListener('click', () => {
      const open = mobileNav.hidden;
      mobileNav.hidden = !open;
      toggle.setAttribute('aria-expanded', open);
      toggle.innerHTML = open ? '<i data-lucide="x"></i>' : '<i data-lucide="menu"></i>';
      if (window.lucide) lucide.createIcons();
    });
    
    // Dropdowns (Delegated)
    this.container.onclick = e => {
      const dd = e.target.closest('.dropdown');
      if (dd) {
        dd.classList.toggle('open');
        // Close others
        this.container.querySelectorAll('.dropdown').forEach(d => { if(d !== dd) d.classList.remove('open'); });
      } else {
        this.container.querySelectorAll('.dropdown').forEach(d => d.classList.remove('open'));
      }
    };
  }

  async loadNotifications() {
    const badge = this.container.querySelector('#notifCount');
    const menu = this.container.querySelector('#notifMenu');
    try {
      const response = await api.get('/platform/notifications');
      const notifications = response.data.notifications;
      const unreadCount = notifications.filter((notification) => !notification.isRead).length;
      badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
      badge.hidden = unreadCount === 0;
      menu.innerHTML = `${notifications.slice(0, 3).map((notification) => `
        <a href="/pages.html?view=notifications" role="menuitem">
          <strong>${escapeHtml(notification.title)}</strong>
          <small>${escapeHtml(notification.body || '')}</small>
        </a>`).join('') || '<a href="/pages.html?view=notifications">You’re all caught up</a>'}
        <a href="/pages.html?view=notifications">View all notifications</a>`;
    } catch (error) {
      menu.innerHTML = `<a href="/pages.html?view=notifications">${escapeHtml(error.message || 'Notifications could not be loaded.')}</a>`;
    }
  }
}