import { api, setStoredToken } from '../api.js';
import { fetchCurrentUser } from '../auth.js';
import { initHeader, renderFooter, showAlert } from '../ui.js';

const form = document.getElementById('register-form');
const alertBox = document.getElementById('register-alert');
const submitBtn = document.getElementById('register-submit');

async function init() {
  await initHeader('register');
  renderFooter();

  const existingUser = await fetchCurrentUser();
  if (existingUser) {
    window.location.href = '/dashboard.html';
    return;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showAlert(alertBox, '');

    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const student_id = document.getElementById('student_id').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm_password').value;

    if (name.length < 2) {
      showAlert(alertBox, 'Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showAlert(alertBox, 'Please enter a valid university email address.');
      return;
    }
    if (password.length < 6) {
      showAlert(alertBox, 'Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      showAlert(alertBox, 'Passwords do not match.');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Creating account...';

    try {
      const res = await api.register({ name, email, student_id, password });
      setStoredToken(res.token);
      window.location.href = '/dashboard.html';
    } catch (err) {
      showAlert(alertBox, err.message);
      submitBtn.disabled = false;
      submitBtn.textContent = 'Register Account';
    }
  });
}

init();
