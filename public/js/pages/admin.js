import { api } from '../api.js';
import { requireAdminUser } from '../auth.js';
import {
  renderCategoryChart,
  renderLocationChart,
  renderStatusDonutChart,
} from '../charts.js';
import { badgeHtml, escapeHtml, formatDate, initHeader, renderFooter, showAlert } from '../ui.js';

const alertBox = document.getElementById('admin-alert');
const itemsPane = document.getElementById('tab-admin-items');
const claimsPane = document.getElementById('tab-admin-claims');
const usersPane = document.getElementById('tab-admin-users');

function setupTabs() {
  const buttons = document.querySelectorAll('.tab-btn');
  const panes = {
    'admin-items': itemsPane,
    'admin-claims': claimsPane,
    'admin-users': usersPane,
  };

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      Object.entries(panes).forEach(([key, el]) => {
        el.classList.toggle('hidden', key !== btn.dataset.tab);
      });
    });
  });
}

function renderAdminItems(items) {
  if (!items.length) {
    itemsPane.innerHTML = '<div class="empty-state">No items found in database.</div>';
    return;
  }

  itemsPane.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Title</th>
            <th>Type</th>
            <th>Category</th>
            <th>Location</th>
            <th>Reporter</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map(
              (item) => `
            <tr>
              <td>#${item.id}</td>
              <td><a href="/item.html?id=${encodeURIComponent(item.id)}"><strong>${escapeHtml(item.title)}</strong></a></td>
              <td>${badgeHtml(item.type, item.type)}</td>
              <td>${escapeHtml(item.category)}</td>
              <td>${escapeHtml(item.location)}</td>
              <td>${escapeHtml(item.reporter_name)}</td>
              <td>
                <select class="admin-status-select" data-id="${item.id}" style="min-width:115px;padding:0.3rem 0.5rem;font-size:0.83rem;">
                  <option value="open" ${item.status === 'open' ? 'selected' : ''}>open</option>
                  <option value="claimed" ${item.status === 'claimed' ? 'selected' : ''}>claimed</option>
                  <option value="resolved" ${item.status === 'resolved' ? 'selected' : ''}>resolved</option>
                </select>
              </td>
              <td>
                <button type="button" class="btn btn-danger btn-sm admin-delete-item" data-id="${item.id}">Delete</button>
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  itemsPane.querySelectorAll('.admin-status-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await api.updateAdminItemStatus(sel.dataset.id, sel.value);
        showAlert(alertBox, `Item #${sel.dataset.id} status updated to "${sel.value}".`, 'success');
        await loadAdminData();
      } catch (err) {
        showAlert(alertBox, err.message);
      }
    });
  });

  itemsPane.querySelectorAll('.admin-delete-item').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!window.confirm(`Delete item #${btn.dataset.id}?`)) return;
      try {
        await api.deleteItem(btn.dataset.id);
        showAlert(alertBox, `Item #${btn.dataset.id} deleted.`, 'success');
        await loadAdminData();
      } catch (err) {
        showAlert(alertBox, err.message);
      }
    });
  });
}

function renderAdminClaims(claims) {
  if (!claims.length) {
    claimsPane.innerHTML = '<div class="empty-state">No claims have been submitted yet.</div>';
    return;
  }

  claimsPane.innerHTML = claims
    .map(
      (c) => `
      <div class="claim-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.45rem;">
          <div>
            <strong>Claim #${c.id}</strong> on
            <a href="/item.html?id=${encodeURIComponent(c.item_id)}"><strong>${escapeHtml(c.item_title)}</strong></a>
            <span style="color:var(--text-soft);font-size:0.84rem;"> · By ${escapeHtml(c.claimant_name)} (${escapeHtml(c.claimant_email)})</span>
          </div>
          ${badgeHtml(c.status, c.status)}
        </div>
        <p style="margin:0 0 0.35rem;font-size:0.88rem;"><strong>Proof:</strong> ${escapeHtml(c.proof_description)}</p>
        <p style="margin:0 0 0.55rem;font-size:0.83rem;color:var(--text-muted);"><strong>Contact:</strong> ${escapeHtml(c.contact_info)} · Item Owner: ${escapeHtml(c.owner_name)}</p>
        ${
          c.status === 'pending'
            ? `
              <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
                <input type="text" placeholder="Admin review note" class="admin-note-input" data-claim-id="${c.id}" style="flex:1;min-width:180px;padding:0.4rem 0.6rem;font-size:0.83rem;" />
                <button type="button" class="btn btn-emerald btn-sm admin-review-btn" data-id="${c.id}" data-status="approved">Approve</button>
                <button type="button" class="btn btn-danger btn-sm admin-review-btn" data-id="${c.id}" data-status="rejected">Reject</button>
              </div>
            `
            : c.reviewer_note
            ? `<p style="margin:0;font-size:0.83rem;color:var(--text-soft);"><strong>Reviewer Note:</strong> ${escapeHtml(c.reviewer_note)}</p>`
            : ''
        }
      </div>
    `
    )
    .join('');

  claimsPane.querySelectorAll('.admin-review-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const claimId = btn.dataset.id;
      const status = btn.dataset.status;
      const noteEl = claimsPane.querySelector(`.admin-note-input[data-claim-id="${claimId}"]`);
      const reviewer_note = noteEl ? noteEl.value.trim() : '';
      try {
        await api.reviewClaim(claimId, { status, reviewer_note });
        showAlert(alertBox, `Claim #${claimId} marked ${status}.`, 'success');
        await loadAdminData();
      } catch (err) {
        showAlert(alertBox, err.message);
      }
    });
  });
}

function renderAdminUsers(users) {
  if (!users.length) {
    usersPane.innerHTML = '<div class="empty-state">No registered users.</div>';
    return;
  }

  usersPane.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Email</th>
            <th>Student ID</th>
            <th>Role</th>
            <th>Items Reported</th>
            <th>Claims Made</th>
            <th>Joined</th>
          </tr>
        </thead>
        <tbody>
          ${users
            .map(
              (u) => `
            <tr>
              <td>#${u.id}</td>
              <td><strong>${escapeHtml(u.name)}</strong></td>
              <td>${escapeHtml(u.email)}</td>
              <td>${escapeHtml(u.student_id || '—')}</td>
              <td>${badgeHtml(u.role === 'admin' ? 'claimed' : 'open', u.role)}</td>
              <td>${u.item_count}</td>
              <td>${u.claim_count}</td>
              <td>${formatDate(u.created_at)}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function loadAdminData() {
  try {
    const [statsRes, itemsRes, claimsRes, usersRes] = await Promise.all([
      api.getAdminStats(),
      api.getAdminItems(),
      api.getAdminClaims(),
      api.getAdminUsers(),
    ]);

    const s = statsRes.summary;
    document.getElementById('a-stat-total').textContent = s.totalItems;
    document.getElementById('a-stat-open').textContent = s.openItems;
    document.getElementById('a-stat-pending').textContent = s.pendingClaims;
    document.getElementById('a-stat-rate').textContent = `${s.recoveryRate}%`;
    document.getElementById('a-stat-users').textContent = s.totalUsers;

    renderCategoryChart(document.getElementById('chart-category'), statsRes.byCategory);
    renderStatusDonutChart(
      document.getElementById('chart-status'),
      statsRes.byStatus,
      s.recoveryRate
    );
    renderLocationChart(document.getElementById('chart-locations'), statsRes.byLocation);

    renderAdminItems(itemsRes.items || []);
    renderAdminClaims(claimsRes.claims || []);
    renderAdminUsers(usersRes.users || []);
  } catch (err) {
    showAlert(alertBox, err.message);
  }
}

async function init() {
  await initHeader('admin');
  renderFooter();

  const user = await requireAdminUser();
  if (!user) return;

  setupTabs();
  document.getElementById('refresh-admin-btn')?.addEventListener('click', loadAdminData);
  await loadAdminData();
}

init();
