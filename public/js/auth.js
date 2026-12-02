import { api, setStoredToken } from './api.js';

let cachedUser = null;

export async function fetchCurrentUser({ force = false } = {}) {
  if (cachedUser && !force) return cachedUser;
  try {
    const res = await api.getMe();
    cachedUser = res.user;
    return cachedUser;
  } catch {
    cachedUser = null;
    return null;
  }
}

export async function requireLogin(redirectPath = window.location.pathname + window.location.search) {
  const user = await fetchCurrentUser();
  if (!user) {
    window.location.href = `/login.html?next=${encodeURIComponent(redirectPath)}`;
    return null;
  }
  return user;
}

export async function requireAdminUser() {
  const user = await requireLogin();
  if (!user) return null;
  if (user.role !== 'admin') {
    window.location.href = '/dashboard.html';
    return null;
  }
  return user;
}

export async function signOut() {
  try {
    await api.logout();
  } catch {
    // Ignore logout errors
  }
  setStoredToken('');
  cachedUser = null;
  window.location.href = '/index.html';
}
