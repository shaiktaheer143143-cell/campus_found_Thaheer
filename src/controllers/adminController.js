import { getDb } from '../config/db.js';
import {
  AppError,
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  cleanText,
  parsePositiveInt,
} from '../utils/validators.js';

export function getAdminStats(_req, res, next) {
  try {
    const db = getDb();

    const itemTotals = db
      .prepare(
        `SELECT
           COUNT(*) AS totalItems,
           SUM(CASE WHEN type = 'lost' THEN 1 ELSE 0 END) AS lostItems,
           SUM(CASE WHEN type = 'found' THEN 1 ELSE 0 END) AS foundItems,
           SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS openItems,
           SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) AS claimedItems,
           SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) AS resolvedItems
         FROM items`
      )
      .get();

    const claimTotals = db
      .prepare(
        `SELECT
           COUNT(*) AS totalClaims,
           SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pendingClaims,
           SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approvedClaims,
           SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejectedClaims
         FROM claims`
      )
      .get();

    const userTotals = db.prepare('SELECT COUNT(*) AS totalUsers FROM users').get();

    const rawCategories = db
      .prepare(
        `SELECT
           category,
           COUNT(*) AS total,
           SUM(CASE WHEN type = 'lost' THEN 1 ELSE 0 END) AS lost,
           SUM(CASE WHEN type = 'found' THEN 1 ELSE 0 END) AS found,
           SUM(CASE WHEN status = 'open' THEN 1 ELSE 0 END) AS open,
           SUM(CASE WHEN status = 'claimed' THEN 1 ELSE 0 END) AS claimed,
           SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END) AS resolved
         FROM items
         GROUP BY category`
      )
      .all();

    const categoryMap = new Map(rawCategories.map((row) => [row.category, row]));
    const byCategory = ITEM_CATEGORIES.map((category) => {
      const row = categoryMap.get(category);
      return {
        category,
        total: row?.total || 0,
        lost: row?.lost || 0,
        found: row?.found || 0,
        open: row?.open || 0,
        claimed: row?.claimed || 0,
        resolved: row?.resolved || 0,
      };
    });

    const rawStatuses = db
      .prepare('SELECT status, COUNT(*) AS count FROM items GROUP BY status')
      .all();
    const statusMap = new Map(rawStatuses.map((r) => [r.status, r.count]));
    const byStatus = ITEM_STATUSES.map((status) => ({
      status,
      count: statusMap.get(status) || 0,
    }));

    const byLocation = db
      .prepare(
        `SELECT location, COUNT(*) AS count
         FROM items
         GROUP BY location
         ORDER BY count DESC, location ASC
         LIMIT 8`
      )
      .all();

    const recentTrend = db
      .prepare(
        `SELECT
           item_date AS date,
           SUM(CASE WHEN type = 'lost' THEN 1 ELSE 0 END) AS lost,
           SUM(CASE WHEN type = 'found' THEN 1 ELSE 0 END) AS found
         FROM items
         GROUP BY item_date
         ORDER BY item_date ASC
         LIMIT 14`
      )
      .all();

    const totalItems = itemTotals.totalItems || 0;
    const recoveredItems = (itemTotals.claimedItems || 0) + (itemTotals.resolvedItems || 0);
    const recoveryRate = totalItems > 0 ? Math.round((recoveredItems / totalItems) * 100) : 0;

    return res.status(200).json({
      success: true,
      summary: {
        totalItems,
        lostItems: itemTotals.lostItems || 0,
        foundItems: itemTotals.foundItems || 0,
        openItems: itemTotals.openItems || 0,
        claimedItems: itemTotals.claimedItems || 0,
        resolvedItems: itemTotals.resolvedItems || 0,
        totalClaims: claimTotals.totalClaims || 0,
        pendingClaims: claimTotals.pendingClaims || 0,
        approvedClaims: claimTotals.approvedClaims || 0,
        rejectedClaims: claimTotals.rejectedClaims || 0,
        totalUsers: userTotals.totalUsers || 0,
        recoveryRate,
      },
      byCategory,
      byStatus,
      byLocation,
      recentTrend,
    });
  } catch (err) {
    return next(err);
  }
}

export function getAllAdminItems(_req, res, next) {
  try {
    const db = getDb();
    const items = db
      .prepare(
        `SELECT
           i.*,
           u.name AS reporter_name,
           u.email AS reporter_email,
           u.student_id AS reporter_student_id,
           (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id) AS claim_count,
           (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id AND c.status = 'pending') AS pending_claim_count
         FROM items i
         JOIN users u ON u.id = i.user_id
         ORDER BY i.created_at DESC, i.id DESC`
      )
      .all();

    return res.status(200).json({
      success: true,
      items,
    });
  } catch (err) {
    return next(err);
  }
}

export function getAllAdminClaims(_req, res, next) {
  try {
    const db = getDb();
    const claims = db
      .prepare(
        `SELECT
           c.*,
           i.title AS item_title,
           i.type AS item_type,
           i.status AS item_status,
           claimant.name AS claimant_name,
           claimant.email AS claimant_email,
           claimant.student_id AS claimant_student_id,
           owner.name AS owner_name,
           reviewer.name AS reviewer_name
         FROM claims c
         JOIN items i ON i.id = c.item_id
         JOIN users claimant ON claimant.id = c.claimant_id
         JOIN users owner ON owner.id = i.user_id
         LEFT JOIN users reviewer ON reviewer.id = c.reviewed_by
         ORDER BY c.created_at DESC, c.id DESC`
      )
      .all();

    return res.status(200).json({
      success: true,
      claims,
    });
  } catch (err) {
    return next(err);
  }
}

export function getAllUsers(_req, res, next) {
  try {
    const db = getDb();
    const users = db
      .prepare(
        `SELECT
           u.id,
           u.name,
           u.email,
           u.student_id,
           u.role,
           u.created_at,
           (SELECT COUNT(*) FROM items i WHERE i.user_id = u.id) AS item_count,
           (SELECT COUNT(*) FROM claims c WHERE c.claimant_id = u.id) AS claim_count
         FROM users u
         ORDER BY u.created_at DESC`
      )
      .all();

    return res.status(200).json({
      success: true,
      users,
    });
  } catch (err) {
    return next(err);
  }
}

export function updateAdminItemStatus(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id, 'item ID');
    const status = cleanText(req.body.status).toLowerCase();
    if (!ITEM_STATUSES.includes(status)) {
      throw new AppError(400, `Status must be one of: ${ITEM_STATUSES.join(', ')}.`);
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM items WHERE id = ?').get(id);
    if (!existing) {
      throw new AppError(404, 'Item not found.');
    }

    db.prepare(`UPDATE items SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(
      status,
      id
    );

    const updated = db.prepare('SELECT * FROM items WHERE id = ?').get(id);
    return res.status(200).json({
      success: true,
      message: `Item status updated to "${status}".`,
      item: updated,
    });
  } catch (err) {
    return next(err);
  }
}
