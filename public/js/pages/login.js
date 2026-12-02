import { api, setStoredToken } from '../api.js';
import { fetchCurrentUser } from '../auth.js';
import { initHeader, renderFooter, showAlert } from '../ui.js';

const form = document.getElementById('login-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const alertBox = document.getElementById('login-alert');
const submitBtn = document.getElementById('login-submit');

async function init() {
  await initHeader('login');
  renderFooter();

  const existingUser = await fetchCurrentUser();
  if (existingUser) {
    window.location.href = existingUser.role === 'admin' ? '/admin.html' : '/dashboard.html';
    return;
  }

  document.getElementById('fill-student-btn')?.addEventListener('click', () => {
    emailInput.value = 'aarav.sharma@saiuniversity.edu.in';
    passwordInput.value = 'Password123!';
  });

  document.getElementById('fill-admin-btn')?.addEventListener('click', () => {
    emailInput.value = 'admin@saiuniversity.edu.in';
    passwordInput.value = 'Password123!';
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showAlert(alertBox, '');

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email || !password) {
      showAlert(alertBox, 'Please enter both your email address and password.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';

    try {
      const res = await api.login({ email, password });
      setStoredToken(res.token);
      const nextParam = new URLSearchParams(window.location.search).get('next');
      if (nextParam && nextParam.startsWith('/')) {
        window.location.href = nextParam;
      } else {
        window.location.href = res.user.role === 'admin' ? '/admin.html' : '/dashboard.html';
      }
    } catch (err) {
      showAlert(alertBox, err.message);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
    }
  });
}

init();
