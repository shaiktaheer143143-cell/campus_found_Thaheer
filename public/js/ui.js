import { fetchCurrentUser, signOut } from './auth.js';

const CATEGORY_ICONS = {
  Electronics: '💻',
  'Documents & IDs': '🪪',
  'Books & Stationery': '📚',
  'Accessories & Keys': '🔑',
  'Bags & Wallets': '🎒',
  Clothing: '🧥',
  Other: '📦',
};

export function getCategoryIcon(category) {
  return CATEGORY_ICONS[category] || '📦';
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return escapeHtml(dateStr);
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function badgeHtml(kind, text) {
  const safe = escapeHtml(text || kind);
  return `<span class="badge badge-${escapeHtml(kind)}">${safe}</span>`;
}

export function showAlert(container, message, type = 'error') {
  if (!container) return;
  if (!message) {
    container.innerHTML = '';
    return;
  }
  container.innerHTML = `<div class="alert alert-${escapeHtml(type)}" role="alert">${escapeHtml(message)}</div>`;
}

export async function initHeader(activePath = '') {
  const headerEl = document.getElementById('site-header');
  if (!headerEl) return null;

  const user = await fetchCurrentUser();

  const links = [
    { href: '/index.html', label: 'Browse Items', key: 'home' },
    { href: '/report.html', label: 'Report Item', key: 'report' },
  ];

  if (user) {
    links.push({ href: '/dashboard.html', label: 'My Dashboard', key: 'dashboard' });
    if (user.role === 'admin') {
      links.push({ href: '/admin.html', label: 'Admin Portal', key: 'admin' });
    }
  }

  headerEl.innerHTML = `
    <div class="container nav-bar">
      <a href="/index.html" class="brand">
        <span class="brand-mark">SU</span>
        <span>
          Campus Lost &amp; Found
          <span class="brand-sub">Sai University Portal</span>
        </span>
      </a>
      <button type="button" class="nav-toggle" id="nav-toggle" aria-label="Toggle menu" aria-expanded="false">☰</button>
      <nav class="nav-links" id="nav-links" aria-label="Primary navigation">
        ${links
          .map(
            (l) =>
              `<a href="${l.href}" class="nav-link ${activePath === l.key ? 'active' : ''}">${l.label}</a>`
          )
          .join('')}
        ${
          user
            ? `
              <span class="nav-user-pill">${escapeHtml(user.name)}${user.role === 'admin' ? ' · Admin' : ''}</span>
              <button type="button" class="btn btn-outline btn-sm" id="logout-btn">Sign Out</button>
            `
            : `
              <a href="/login.html" class="nav-link ${activePath === 'login' ? 'active' : ''}">Login</a>
              <a href="/register.html" class="btn btn-primary btn-sm">Register</a>
            `
        }
      </nav>
    </div>
  `;

  const toggleBtn = document.getElementById('nav-toggle');
  const navLinks = document.getElementById('nav-links');
  toggleBtn?.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
  });

  document.getElementById('logout-btn')?.addEventListener('click', () => {
    signOut();
  });

  return user;
}

export function renderFooter() {
  const footerEl = document.getElementById('site-footer');
  if (!footerEl) return;
  footerEl.innerHTML = `
    <div class="container footer-inner">
      <span>Sai University · School of Computing and Data Science · Campus Lost &amp; Found Portal</span>
      <span>Web Technology &amp; Internet Programming Project</span>
    </div>
  `;
}

export function renderItemCard(item) {
  const thumb = item.image_url
    ? `<img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" loading="lazy" />`
    : `<div class="item-thumb-placeholder">
         <span class="cat-icon" aria-hidden="true">${getCategoryIcon(item.category)}</span>
         <small>${escapeHtml(item.category)}</small>
       </div>`;

  return `
    <article class="item-card">
      <div class="item-thumb">
        ${thumb}
        <div class="item-thumb-badges">
          ${badgeHtml(item.type, item.type)}
          ${badgeHtml(item.status, item.status)}
        </div>
      </div>
      <div class="item-body">
        <div class="item-category">${escapeHtml(item.category)}</div>
        <h3 class="item-title">${escapeHtml(item.title)}</h3>
        <p class="item-desc">${escapeHtml(item.description)}</p>
        <div class="item-meta">
          <span>📍 ${escapeHtml(item.location)}</span>
          <span>📅 ${formatDate(item.item_date)} · Reported by ${escapeHtml(item.reporter_name || 'Student')}</span>
        </div>
      </div>
      <div class="item-footer">
        <span style="font-size:0.8rem;color:var(--text-soft);">${Number(item.claim_count || 0)} claim(s)</span>
        <a href="/item.html?id=${encodeURIComponent(item.id)}" class="btn btn-outline btn-sm">View &amp; Claim</a>
      </div>
    </article>
  `;
}
