import { api } from '../api.js';
import { requireLogin } from '../auth.js';
import { initHeader, renderFooter, showAlert } from '../ui.js';

const form = document.getElementById('report-form');
const alertBox = document.getElementById('report-alert');
const typeSelect = document.getElementById('type');
const categorySelect = document.getElementById('category');
const titleInput = document.getElementById('title');
const locationInput = document.getElementById('location');
const locationList = document.getElementById('campus-locations-list');
const dateInput = document.getElementById('item_date');
const descriptionInput = document.getElementById('description');
const imageInput = document.getElementById('image');
const imageUrlInput = document.getElementById('image_url');
const previewWrap = document.getElementById('image-preview-wrap');
const previewImg = document.getElementById('image-preview');
const submitBtn = document.getElementById('report-submit-btn');

const params = new URLSearchParams(window.location.search);
const editId = params.get('edit');
const presetType = params.get('type');

async function loadMetadata() {
  const meta = await api.getMeta();
  meta.categories.forEach((cat) => {
    const opt = document.createElement('option');
    opt.value = cat;
    opt.textContent = cat;
    categorySelect.appendChild(opt);
  });
  meta.locations.forEach((loc) => {
    const opt = document.createElement('option');
    opt.value = loc;
    locationList.appendChild(opt);
  });
}

function updatePreview(src) {
  if (!src) {
    previewWrap.classList.add('hidden');
    previewImg.removeAttribute('src');
    return;
  }
  previewImg.src = src;
  previewWrap.classList.remove('hidden');
}

async function loadEditItem() {
  if (!editId) return;
  document.getElementById('report-page-title').textContent = 'Edit Reported Item';
  submitBtn.textContent = 'Save Changes';

  try {
    const res = await api.getItem(editId);
    const item = res.item;
    typeSelect.value = item.type;
    categorySelect.value = item.category;
    titleInput.value = item.title;
    locationInput.value = item.location;
    dateInput.value = item.item_date;
    descriptionInput.value = item.description;
    if (item.image_url) {
      imageUrlInput.value = item.image_url;
      updatePreview(item.image_url);
    }
  } catch (err) {
    showAlert(alertBox, err.message);
  }
}

async function init() {
  await initHeader('report');
  renderFooter();

  const user = await requireLogin();
  if (!user) return;

  await loadMetadata();

  if (presetType === 'lost' || presetType === 'found') {
    typeSelect.value = presetType;
  }
  dateInput.value = new Date().toISOString().slice(0, 10);

  if (editId) {
    await loadEditItem();
  }

  imageInput.addEventListener('change', () => {
    const file = imageInput.files?.[0];
    if (file) {
      const objectUrl = URL.createObjectURL(file);
      updatePreview(objectUrl);
    }
  });

  imageUrlInput.addEventListener('input', () => {
    if (!imageInput.files?.length) {
      updatePreview(imageUrlInput.value.trim());
    }
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showAlert(alertBox, '');

    const title = titleInput.value.trim();
    const description = descriptionInput.value.trim();
    const location = locationInput.value.trim();
    const itemDate = dateInput.value;

    if (title.length < 3) {
      showAlert(alertBox, 'Item title must be at least 3 characters.');
      return;
    }
    if (location.length < 2) {
      showAlert(alertBox, 'Please specify the campus location.');
      return;
    }
    if (!itemDate) {
      showAlert(alertBox, 'Please select the date.');
      return;
    }
    if (description.length < 10) {
      showAlert(alertBox, 'Please enter a detailed description (at least 10 characters).');
      return;
    }

    const formData = new FormData();
    formData.append('type', typeSelect.value);
    formData.append('category', categorySelect.value);
    formData.append('title', title);
    formData.append('location', location);
    formData.append('item_date', itemDate);
    formData.append('description', description);

    if (imageInput.files?.[0]) {
      formData.append('image', imageInput.files[0]);
    } else if (imageUrlInput.value.trim()) {
      formData.append('image_url', imageUrlInput.value.trim());
    }

    submitBtn.disabled = true;
    submitBtn.textContent = editId ? 'Saving...' : 'Submitting...';

    try {
      const res = editId
        ? await api.updateItem(editId, formData)
        : await api.createItem(formData);
      window.location.href = `/item.html?id=${encodeURIComponent(res.item.id)}`;
    } catch (err) {
      showAlert(alertBox, err.message);
      submitBtn.disabled = false;
      submitBtn.textContent = editId ? 'Save Changes' : 'Submit Report';
    }
  });
}

init();
