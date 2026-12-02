import { api } from '../api.js';
import { requireLogin } from '../auth.js';
import { badgeHtml, escapeHtml, formatDate, initHeader, renderFooter, showAlert } from '../ui.js';

const alertBox = document.getElementById('dashboard-alert');
const myItemsPane = document.getElementById('tab-my-items');
const receivedPane = document.getElementById('tab-received-claims');
const submittedPane = document.getElementById('tab-submitted-claims');

function setupTabs() {
  const buttons = document.querySelectorAll('.tab-btn');
  const panes = {
    'my-items': myItemsPane,
    'received-claims': receivedPane,
    'submitted-claims': submittedPane,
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

function renderMyItems(items) {
  if (!items.length) {
    myItemsPane.innerHTML = `
      <div class="empty-state">
        <p>You have not reported any lost or found items yet.</p>
        <a href="/report.html" class="btn btn-primary btn-sm">Report an Item</a>
      </div>
    `;
    return;
  }

  myItemsPane.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th>Type</th>
            <th>Category</th>
            <th>Location</th>
            <th>Date</th>
            <th>Status</th>
            <th>Claims</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map(
              (item) => `
            <tr>
              <td><a href="/item.html?id=${encodeURIComponent(item.id)}"><strong>${escapeHtml(item.title)}</strong></a></td>
              <td>${badgeHtml(item.type, item.type)}</td>
              <td>${escapeHtml(item.category)}</td>
              <td>${escapeHtml(item.location)}</td>
              <td>${formatDate(item.item_date)}</td>
              <td>${badgeHtml(item.status, item.status)}</td>
              <td>${Number(item.claim_count || 0)} (${Number(item.pending_claim_count || 0)} pending)</td>
              <td>
                <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                  <a href="/report.html?edit=${encodeURIComponent(item.id)}" class="btn btn-outline btn-sm">Edit</a>
                  ${
                    item.status !== 'resolved'
                      ? `<button type="button" class="btn btn-emerald btn-sm resolve-item-btn" data-id="${item.id}">Resolve</button>`
                      : ''
                  }
                  <button type="button" class="btn btn-danger btn-sm delete-item-btn" data-id="${item.id}">Delete</button>
                </div>
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  myItemsPane.querySelectorAll('.resolve-item-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await api.updateItem(btn.dataset.id, { status: 'resolved' });
        showAlert(alertBox, 'Item marked as resolved.', 'success');
        await loadDashboardData();
      } catch (err) {
        showAlert(alertBox, err.message);
      }
    });
  });

  myItemsPane.querySelectorAll('.delete-item-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!window.confirm('Delete this listing permanently?')) return;
      try {
        await api.deleteItem(btn.dataset.id);
        showAlert(alertBox, 'Listing deleted.', 'success');
        await loadDashboardData();
      } catch (err) {
        showAlert(alertBox, err.message);
      }
    });
  });
}

function renderReceivedClaims(claims) {
  if (!claims.length) {
    receivedPane.innerHTML =
      '<div class="empty-state">No one has submitted a claim on your listings yet.</div>';
    return;
  }

  receivedPane.innerHTML = claims
    .map(
      (c) => `
      <div class="claim-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.45rem;">
          <div>
            <a href="/item.html?id=${encodeURIComponent(c.item_id)}"><strong>${escapeHtml(c.item_title)}</strong></a>
            <span style="color:var(--text-soft);font-size:0.84rem;"> · Claimant: ${escapeHtml(c.claimant_name)}</span>
          </div>
          ${badgeHtml(c.status, c.status)}
        </div>
        <p style="margin:0 0 0.35rem;font-size:0.88rem;"><strong>Proof:</strong> ${escapeHtml(c.proof_description)}</p>
        <p style="margin:0 0 0.55rem;font-size:0.84rem;color:var(--text-muted);"><strong>Contact:</strong> ${escapeHtml(c.contact_info)}</p>
        ${
          c.status === 'pending'
            ? `
              <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
                <input type="text" placeholder="Optional note for claimant" class="dash-note-input" data-claim-id="${c.id}" style="flex:1;min-width:180px;padding:0.4rem 0.6rem;font-size:0.83rem;" />
                <button type="button" class="btn btn-emerald btn-sm dash-review-btn" data-id="${c.id}" data-status="approved">Approve</button>
                <button type="button" class="btn btn-danger btn-sm dash-review-btn" data-id="${c.id}" data-status="rejected">Reject</button>
              </div>
            `
            : c.reviewer_note
            ? `<p style="margin:0;font-size:0.83rem;color:var(--text-soft);"><strong>Review Note:</strong> ${escapeHtml(c.reviewer_note)}</p>`
            : ''
        }
      </div>
    `
    )
    .join('');

  receivedPane.querySelectorAll('.dash-review-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const claimId = btn.dataset.id;
      const status = btn.dataset.status;
      const noteEl = receivedPane.querySelector(`.dash-note-input[data-claim-id="${claimId}"]`);
      const reviewer_note = noteEl ? noteEl.value.trim() : '';
      try {
        await api.reviewClaim(claimId, { status, reviewer_note });
        showAlert(alertBox, `Claim ${status} successfully.`, 'success');
        await loadDashboardData();
      } catch (err) {
        showAlert(alertBox, err.message);
      }
    });
  });
}

function renderSubmittedClaims(claims) {
  if (!claims.length) {
    submittedPane.innerHTML = `
      <div class="empty-state">
        <p>You have not submitted any recovery claims yet.</p>
        <a href="/index.html" class="btn btn-outline btn-sm">Browse Listings</a>
      </div>
    `;
    return;
  }

  submittedPane.innerHTML = claims
    .map(
      (c) => `
      <div class="claim-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;margin-bottom:0.45rem;">
          <div>
            <a href="/item.html?id=${encodeURIComponent(c.item_id)}"><strong>${escapeHtml(c.item_title)}</strong></a>
            <span style="color:var(--text-soft);font-size:0.84rem;"> · ${escapeHtml(c.item_location)}</span>
          </div>
          ${badgeHtml(c.status, c.status)}
        </div>
        <p style="margin:0 0 0.35rem;font-size:0.88rem;"><strong>Your Proof:</strong> ${escapeHtml(c.proof_description)}</p>
        <p style="margin:0;font-size:0.83rem;color:var(--text-soft);">
          Submitted on ${formatDate(c.created_at)} · Current item status: ${escapeHtml(c.item_status)}
          ${c.reviewer_note ? ` · Note: ${escapeHtml(c.reviewer_note)}` : ''}
        </p>
      </div>
    `
    )
    .join('');
}

async function loadDashboardData() {
  try {
    const [itemsRes, claimsRes] = await Promise.all([api.getMyItems(), api.getMyClaims()]);
    const myItems = itemsRes.items || [];
    const received = claimsRes.received || [];
    const submitted = claimsRes.submitted || [];

    document.getElementById('u-stat-items').textContent = myItems.length;
    document.getElementById('u-stat-received').textContent = received.length;
    document.getElementById('u-stat-submitted').textContent = submitted.length;
    document.getElementById('u-stat-resolved').textContent = myItems.filter(
      (i) => i.status === 'resolved'
    ).length;

    renderMyItems(myItems);
    renderReceivedClaims(received);
    renderSubmittedClaims(submitted);
  } catch (err) {
    showAlert(alertBox, err.message);
  }
}

async function init() {
  await initHeader('dashboard');
  renderFooter();

  const user = await requireLogin();
  if (!user) return;

  document.getElementById('dashboard-welcome').textContent = `Signed in as ${user.name} (${user.email})`;
  setupTabs();
  await loadDashboardData();
}

init();
