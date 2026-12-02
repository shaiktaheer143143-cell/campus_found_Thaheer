import { escapeHtml } from './ui.js';

/**
 * Render grouped vertical bar chart of Lost vs Found items by category.
 */
export function renderCategoryChart(container, byCategory = []) {
  if (!container) return;
  if (!byCategory.length) {
    container.innerHTML = '<div class="empty-state">No category data available.</div>';
    return;
  }

  const width = 620;
  const height = 270;
  const pad = { top: 20, right: 20, bottom: 72, left: 36 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const maxVal = Math.max(
    1,
    ...byCategory.map((c) => Math.max(Number(c.lost || 0), Number(c.found || 0)))
  );

  const groupW = plotW / byCategory.length;
  const barW = Math.min(20, groupW * 0.3);

  const gridLines = [];
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + (plotH * i) / 4;
    const val = Math.round(maxVal * (1 - i / 4));
    gridLines.push(`
      <line x1="${pad.left}" y1="${y}" x2="${width - pad.right}" y2="${y}" stroke="#e2e8f0" stroke-dasharray="3 3" />
      <text x="${pad.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b">${val}</text>
    `);
  }

  const bars = byCategory
    .map((item, idx) => {
      const cx = pad.left + idx * groupW + groupW / 2;
      const lostVal = Number(item.lost || 0);
      const foundVal = Number(item.found || 0);
      const lostH = (lostVal / maxVal) * plotH;
      const foundH = (foundVal / maxVal) * plotH;
      const lostY = pad.top + plotH - lostH;
      const foundY = pad.top + plotH - foundH;
      const shortLabel = item.category.replace(' & ', '/').slice(0, 14);

      return `
        <g>
          <rect x="${cx - barW - 2}" y="${lostY}" width="${barW}" height="${lostH}" rx="4" fill="#f59e0b">
            <title>${escapeHtml(item.category)} - Lost: ${lostVal}</title>
          </rect>
          ${
            lostVal > 0
              ? `<text x="${cx - barW / 2 - 2}" y="${lostY - 5}" text-anchor="middle" font-size="10" font-weight="700" fill="#92400e">${lostVal}</text>`
              : ''
          }
          <rect x="${cx + 2}" y="${foundY}" width="${barW}" height="${foundH}" rx="4" fill="#10b981">
            <title>${escapeHtml(item.category)} - Found: ${foundVal}</title>
          </rect>
          ${
            foundVal > 0
              ? `<text x="${cx + barW / 2 + 2}" y="${foundY - 5}" text-anchor="middle" font-size="10" font-weight="700" fill="#065f46">${foundVal}</text>`
              : ''
          }
          <text x="${cx}" y="${pad.top + plotH + 16}" text-anchor="end" transform="rotate(-24 ${cx} ${pad.top + plotH + 16})" font-size="10.5" fill="#475569">${escapeHtml(shortLabel)}</text>
        </g>
      `;
    })
    .join('');

  container.innerHTML = `
    <div class="chart-svg-wrap">
      <svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Lost and Found Items by Category Chart">
        ${gridLines.join('')}
        <line x1="${pad.left}" y1="${pad.top + plotH}" x2="${width - pad.right}" y2="${pad.top + plotH}" stroke="#cbd5e1" />
        ${bars}
      </svg>
    </div>
    <div class="chart-legend">
      <span class="legend-item"><span class="legend-dot" style="background:#f59e0b;"></span>Lost Items</span>
      <span class="legend-item"><span class="legend-dot" style="background:#10b981;"></span>Found Items</span>
    </div>
  `;
}

/**
 * Render donut chart of item status distribution (Open, Claimed, Resolved).
 */
export function renderStatusDonutChart(container, byStatus = [], recoveryRate = 0) {
  if (!container) return;
  const total = byStatus.reduce((acc, s) => acc + Number(s.count || 0), 0);
  if (total === 0) {
    container.innerHTML = '<div class="empty-state">No status data available.</div>';
    return;
  }

  const colors = {
    open: '#64748b',
    claimed: '#7c3aed',
    resolved: '#0284c7',
  };

  const labels = {
    open: 'Open',
    claimed: 'Claimed',
    resolved: 'Resolved',
  };

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const segments = byStatus
    .filter((s) => s.count > 0)
    .map((s) => {
      const fraction = s.count / total;
      const dash = fraction * circumference;
      const circle = `
        <circle
          cx="95"
          cy="95"
          r="${radius}"
          fill="transparent"
          stroke="${colors[s.status] || '#94a3b8'}"
          stroke-width="24"
          stroke-dasharray="${dash} ${circumference - dash}"
          stroke-dashoffset="${-offset}"
          transform="rotate(-90 95 95)"
        >
          <title>${escapeHtml(labels[s.status] || s.status)}: ${s.count} (${Math.round(fraction * 100)}%)</title>
        </circle>
      `;
      offset += dash;
      return circle;
    })
    .join('');

  container.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:center;gap:1.5rem;flex-wrap:wrap;">
      <svg viewBox="0 0 190 190" width="190" height="190" role="img" aria-label="Item Status Breakdown Donut Chart">
        <circle cx="95" cy="95" r="${radius}" fill="transparent" stroke="#f1f5f9" stroke-width="24" />
        ${segments}
        <text x="95" y="90" text-anchor="middle" font-size="22" font-weight="800" fill="#0f172a">${recoveryRate}%</text>
        <text x="95" y="109" text-anchor="middle" font-size="11" font-weight="600" fill="#64748b">Recovered</text>
      </svg>
      <div style="display:flex;flex-direction:column;gap:0.65rem;min-width:140px;">
        ${byStatus
          .map((s) => {
            const pct = Math.round((s.count / total) * 100);
            return `
              <div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;font-size:0.88rem;">
                <span class="legend-item">
                  <span class="legend-dot" style="background:${colors[s.status] || '#94a3b8'};"></span>
                  ${escapeHtml(labels[s.status] || s.status)}
                </span>
                <strong>${s.count} <span style="color:var(--text-soft);font-weight:500;">(${pct}%)</span></strong>
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;
}

/**
 * Render horizontal bar chart of top campus locations.
 */
export function renderLocationChart(container, byLocation = []) {
  if (!container) return;
  if (!byLocation.length) {
    container.innerHTML = '<div class="empty-state">No location data available.</div>';
    return;
  }

  const maxCount = Math.max(1, ...byLocation.map((l) => Number(l.count || 0)));

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:0.65rem;">
      ${byLocation
        .map((loc) => {
          const pct = Math.round((loc.count / maxCount) * 100);
          return `
            <div>
              <div style="display:flex;justify-content:space-between;font-size:0.84rem;margin-bottom:0.25rem;">
                <span style="font-weight:600;">${escapeHtml(loc.location)}</span>
                <span style="color:var(--text-soft);font-weight:600;">${loc.count} item(s)</span>
              </div>
              <div style="height:10px;background:var(--surface-muted);border-radius:999px;overflow:hidden;">
                <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#1d4ed8,#3b82f6);border-radius:999px;"></div>
              </div>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}
