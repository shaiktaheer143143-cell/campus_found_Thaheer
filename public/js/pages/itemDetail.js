import { api } from '../api.js';
import {
  badgeHtml,
  escapeHtml,
  formatDate,
  getCategoryIcon,
  initHeader,
  renderFooter,
  showAlert,
} from '../ui.js';

const rootEl = document.getElementById('item-detail-root');
const alertBox = document.getElementById('detail-alert');
const itemId = new URLSearchParams(window.location.search).get('id');

let currentUser = null;

async function loadItemDetail() {
  if (!itemId) {
    rootEl.innerHTML = '<div class="panel empty-state">No item ID specified.</div>';
    return;
  }

  try {
    const res = await api.getItem(itemId);
    const { item, claims = [] } = res;
    const isOwner = currentUser && currentUser.id === item.user_id;
    const isAdmin = currentUser && currentUser.role === 'admin';
    const canManage = isOwner || isAdmin;

    const imageBlock = item.image_url
      ? `<img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" />`
      : `<div class="item-thumb-placeholder">
           <span class="cat-icon" style="font-size:3rem;">${getCategoryIcon(item.category)}</span>
           <div>No photo uploaded · ${escapeHtml(item.category)}</div>
         </div>`;

    let rightColumnHtml = '';

    if (canManage) {
      rightColumnHtml = `
        <div class="panel">
          <div class="section-header">
            <h2>Manage Listing &amp; Claims</h2>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:0.6rem;margin-bottom:1.15rem;">
            <a href="/report.html?edit=${encodeURIComponent(item.id)}" class="btn btn-outline btn-sm">Edit Details</a>
            ${
              item.status !== 'resolved'
                ? `<button type="button" class="btn btn-emerald btn-sm" id="mark-resolved-btn">Mark Resolved</button>`
                : `<button type="button" class="btn btn-outline btn-sm" id="reopen-item-btn">Reopen Listing</button>`
            }
            <button type="button" class="btn btn-danger btn-sm" id="delete-item-btn">Delete Item</button>
          </div>

          <h3 style="margin:0 0 0.75rem;font-size:1rem;">Claims Submitted (${claims.length})</h3>
          ${
            claims.length === 0
              ? '<p style="color:var(--text-soft);font-size:0.9rem;">No claims have been submitted for this item yet.</p>'
              : claims
                  .map(
                    (c) => `
                <div class="claim-card">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;margin-bottom:0.45rem;">
                    <strong>${escapeHtml(c.claimant_name)} (${escapeHtml(c.claimant_student_id || 'Student')})</strong>
                    ${badgeHtml(c.status, c.status)}
                  </div>
                  <p style="margin:0 0 0.35rem;font-size:0.88rem;"><strong>Proof:</strong> ${escapeHtml(c.proof_description)}</p>
                  <p style="margin:0 0 0.5rem;font-size:0.84rem;color:var(--text-muted);"><strong>Contact:</strong> ${escapeHtml(c.contact_info)}</p>
                  ${
                    c.reviewer_note
                      ? `<p style="margin:0 0 0.5rem;font-size:0.83rem;color:var(--text-soft);"><strong>Note:</strong> ${escapeHtml(c.reviewer_note)}</p>`
                      : ''
                  }
                  ${
                    c.status === 'pending'
                      ? `
                        <div style="display:flex;gap:0.5rem;flex-wrap:wrap;align-items:center;">
                          <input type="text" placeholder="Optional review note" class="claim-note-input" data-claim-id="${c.id}" style="flex:1;min-width:160px;padding:0.4rem 0.6rem;font-size:0.83rem;" />
                          <button type="button" class="btn btn-emerald btn-sm review-claim-btn" data-claim-id="${c.id}" data-status="approved">Approve</button>
                          <button type="button" class="btn btn-danger btn-sm review-claim-btn" data-claim-id="${c.id}" data-status="rejected">Reject</button>
                        </div>
                      `
                      : ''
                  }
                </div>
              `
                  )
                  .join('')
          }
        </div>
      `;
    } else if (!currentUser) {
      rightColumnHtml = `
        <div class="panel">
          <h2 style="margin-top:0;font-size:1.15rem;">Is this your item?</h2>
          <p style="color:var(--text-muted);font-size:0.92rem;">
            Sign in with your Sai University account to submit a claim and provide ownership proof.
          </p>
          <a href="/login.html?next=${encodeURIComponent(window.location.pathname + window.location.search)}" class="btn btn-primary">
            Sign In to Submit Claim
          </a>
        </div>
      `;
    } else if (item.status === 'resolved') {
      rightColumnHtml = `
        <div class="panel">
          <h2 style="margin-top:0;font-size:1.15rem;">Item Resolved</h2>
          <p style="color:var(--text-muted);font-size:0.92rem;margin-bottom:0;">
            This item has already been recovered and marked as resolved.
          </p>
        </div>
      `;
    } else {
      rightColumnHtml = `
        <div class="panel">
          <h2 style="margin-top:0;font-size:1.15rem;">Submit Recovery Claim</h2>
          <p style="color:var(--text-muted);font-size:0.88rem;margin-bottom:1rem;">
            Provide specific identifying details (serial number, contents, sticker, or ID) so the reporter or admin can verify your claim.
          </p>
          <div id="claim-form-alert"></div>
          <form id="claim-form" novalidate>
            <div class="field" style="margin-bottom:0.85rem;">
              <label for="proof_description">Proof of Ownership / Identifying Details *</label>
              <textarea
                id="proof_description"
                required
                minlength="10"
                placeholder="Describe unique features, contents, or exact spot where you lost/left it..."
              ></textarea>
            </div>
            <div class="field" style="margin-bottom:1rem;">
              <label for="contact_info">Contact Email or Phone *</label>
              <input
                type="text"
                id="contact_info"
                required
                value="${escapeHtml(currentUser.email)}"
                placeholder="Email or phone number for pickup coordination"
              />
            </div>
            <button type="submit" class="btn btn-primary" id="claim-submit-btn">Submit Claim</button>
          </form>
        </div>
      `;
    }

    rootEl.innerHTML = `
      <div class="detail-layout">
        <section class="panel">
          <div class="detail-image-box">${imageBlock}</div>
          <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:1rem;">
            ${badgeHtml(item.type, item.type)}
            ${badgeHtml(item.status, item.status)}
            <span class="badge badge-open">${escapeHtml(item.category)}</span>
          </div>
          <h1 style="margin:0.75rem 0 0.5rem;font-size:1.45rem;">${escapeHtml(item.title)}</h1>
          <p style="margin:0;color:var(--text-muted);">${escapeHtml(item.description)}</p>

          <div class="meta-list">
            <div class="meta-box">
              <small>Campus Location</small>
              <strong>${escapeHtml(item.location)}</strong>
            </div>
            <div class="meta-box">
              <small>Date Reported</small>
              <strong>${formatDate(item.item_date)}</strong>
            </div>
            <div class="meta-box">
              <small>Posted By</small>
              <strong>${escapeHtml(item.reporter_name)}</strong>
            </div>
            <div class="meta-box">
              <small>Total Claims</small>
              <strong>${Number(item.claim_count || 0)}</strong>
            </div>
          </div>
        </section>

        <section>${rightColumnHtml}</section>
      </div>
    `;

    attachDetailHandlers(item);
  } catch (err) {
    rootEl.innerHTML = `<div class="panel empty-state">${escapeHtml(err.message)}</div>`;
  }
}

function attachDetailHandlers(item) {
  const claimForm = document.getElementById('claim-form');
  if (claimForm) {
    claimForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formAlert = document.getElementById('claim-form-alert');
      const proof = document.getElementById('proof_description').value.trim();
      const contact = document.getElementById('contact_info').value.trim();
      const btn = document.getElementById('claim-submit-btn');

      if (proof.length < 10) {
        showAlert(formAlert, 'Proof details must be at least 10 characters.');
        return;
      }
      if (contact.length < 5) {
        showAlert(formAlert, 'Please provide valid contact details.');
        return;
      }

      btn.disabled = true;
      btn.textContent = 'Submitting...';
      try {
        await api.createClaim({
          item_id: item.id,
          proof_description: proof,
          contact_info: contact,
        });
        showAlert(alertBox, 'Your claim has been submitted! Track its status in My Dashboard.', 'success');
        await loadItemDetail();
      } catch (err) {
        showAlert(formAlert, err.message);
        btn.disabled = false;
        btn.textContent = 'Submit Claim';
      }
    });
  }

  document.getElementById('mark-resolved-btn')?.addEventListener('click', async () => {
    try {
      await api.updateItem(item.id, { status: 'resolved' });
      showAlert(alertBox, 'Item marked as resolved.', 'success');
      await loadItemDetail();
    } catch (err) {
      showAlert(alertBox, err.message);
    }
  });

  document.getElementById('reopen-item-btn')?.addEventListener('click', async () => {
    try {
      await api.updateItem(item.id, { status: 'open' });
      showAlert(alertBox, 'Listing reopened.', 'success');
      await loadItemDetail();
    } catch (err) {
      showAlert(alertBox, err.message);
    }
  });

  document.getElementById('delete-item-btn')?.addEventListener('click', async () => {
    if (!window.confirm('Are you sure you want to permanently delete this item listing?')) return;
    try {
      await api.deleteItem(item.id);
      window.location.href = '/dashboard.html';
    } catch (err) {
      showAlert(alertBox, err.message);
    }
  });

  document.querySelectorAll('.review-claim-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const claimId = btn.dataset.claimId;
      const status = btn.dataset.status;
      const noteInput = document.querySelector(`.claim-note-input[data-claim-id="${claimId}"]`);
      const reviewer_note = noteInput ? noteInput.value.trim() : '';
      try {
        await api.reviewClaim(claimId, { status, reviewer_note });
        showAlert(alertBox, `Claim ${status} successfully.`, 'success');
        await loadItemDetail();
      } catch (err) {
        showAlert(alertBox, err.message);
      }
    });
  });
}

async function init() {
  currentUser = await initHeader();
  renderFooter();
  await loadItemDetail();
}

init();
