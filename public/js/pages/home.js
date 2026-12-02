import { api } from '../api.js';
import { initHeader, renderFooter, renderItemCard, showAlert } from '../ui.js';

const filterForm = document.getElementById('filter-form');
const qInput = document.getElementById('filter-q');
const typeSelect = document.getElementById('filter-type');
const categorySelect = document.getElementById('filter-category');
const locationSelect = document.getElementById('filter-location');
const statusSelect = document.getElementById('filter-status');
const sortSelect = document.getElementById('filter-sort');
const resetBtn = document.getElementById('reset-filters-btn');
const itemsGrid = document.getElementById('items-grid');
const resultsCount = document.getElementById('results-count');
const alertBox = document.getElementById('items-alert');

let debounceTimer = null;

async function loadMetadata() {
  try {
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
      opt.textContent = loc;
      locationSelect.appendChild(opt);
    });
  } catch (err) {
    showAlert(alertBox, err.message);
  }
}

async function loadHeroStats() {
  try {
    const res = await api.listItems({ limit: 100 });
    const items = res.items || [];
    document.getElementById('stat-total').textContent = res.total ?? items.length;
    document.getElementById('stat-lost').textContent = items.filter(
      (i) => i.type === 'lost' && i.status === 'open'
    ).length;
    document.getElementById('stat-found').textContent = items.filter(
      (i) => i.type === 'found'
    ).length;
    document.getElementById('stat-resolved').textContent = items.filter(
      (i) => i.status === 'claimed' || i.status === 'resolved'
    ).length;
  } catch {
    // Keep placeholders if stats fail
  }
}

async function loadItems() {
  showAlert(alertBox, '');
  itemsGrid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">Loading campus items...</div>';

  try {
    const params = {
      q: qInput.value,
      type: typeSelect.value,
      category: categorySelect.value,
      location: locationSelect.value,
      status: statusSelect.value,
      sort: sortSelect.value,
      limit: 50,
    };
    const res = await api.listItems(params);
    const items = res.items || [];
    resultsCount.textContent = `Showing ${items.length} of ${res.total} item(s)`;

    if (items.length === 0) {
      itemsGrid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <strong>No matching items found.</strong>
          <p style="margin:0.4rem 0 0;">Try clearing filters or report a new lost/found item.</p>
        </div>
      `;
      return;
    }

    itemsGrid.innerHTML = items.map(renderItemCard).join('');
  } catch (err) {
    itemsGrid.innerHTML = '';
    showAlert(alertBox, err.message);
  }
}

function attachEvents() {
  qInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(loadItems, 240);
  });

  [typeSelect, categorySelect, locationSelect, statusSelect, sortSelect].forEach((el) => {
    el.addEventListener('change', loadItems);
  });

  filterForm.addEventListener('submit', (e) => {
    e.preventDefault();
    loadItems();
  });

  resetBtn.addEventListener('click', () => {
    filterForm.reset();
    loadItems();
  });
}

async function init() {
  await initHeader('home');
  renderFooter();
  attachEvents();
  await Promise.all([loadMetadata(), loadHeroStats(), loadItems()]);
}

init();
