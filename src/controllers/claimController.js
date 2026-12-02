import { getDb } from '../config/db.js';
import {
  AppError,
  parsePositiveInt,
  validateClaimInput,
  validateClaimReviewInput,
} from '../utils/validators.js';

export function createClaim(req, res, next) {
  try {
    const { item_id, proof_description, contact_info } = validateClaimInput(req.body);
    const db = getDb();

    const item = db.prepare('SELECT * FROM items WHERE id = ?').get(item_id);
    if (!item) {
      throw new AppError(404, 'The item you are trying to claim does not exist.');
    }

    if (item.user_id === req.user.id) {
      throw new AppError(400, 'You cannot submit a claim on your own listing.');
    }

    if (item.status === 'resolved') {
      throw new AppError(400, 'This item has already been marked as resolved.');
    }

    const existingPending = db
      .prepare(
        `SELECT id FROM claims
         WHERE item_id = ? AND claimant_id = ? AND status = 'pending'`
      )
      .get(item_id, req.user.id);

    if (existingPending) {
      throw new AppError(409, 'You already have a pending claim for this item.');
    }

    const result = db
      .prepare(
        `INSERT INTO claims (item_id, claimant_id, proof_description, contact_info, status)
         VALUES (?, ?, ?, ?, 'pending')`
      )
      .run(item_id, req.user.id, proof_description, contact_info);

    const claim = db
      .prepare(
        `SELECT c.*, i.title AS item_title, i.type AS item_type, i.status AS item_status
         FROM claims c
         JOIN items i ON i.id = c.item_id
         WHERE c.id = ?`
      )
      .get(Number(result.lastInsertRowid));

    return res.status(201).json({
      success: true,
      message: 'Claim submitted successfully.',
      claim,
    });
  } catch (err) {
    return next(err);
  }
}

export function getMyClaims(req, res, next) {
  try {
    const db = getDb();

    const submitted = db
      .prepare(
        `SELECT
           c.*,
           i.title AS item_title,
           i.type AS item_type,
           i.category AS item_category,
           i.location AS item_location,
           i.status AS item_status,
           owner.name AS item_owner_name,
           reviewer.name AS reviewer_name
         FROM claims c
         JOIN items i ON i.id = c.item_id
         JOIN users owner ON owner.id = i.user_id
         LEFT JOIN users reviewer ON reviewer.id = c.reviewed_by
         WHERE c.claimant_id = ?
         ORDER BY c.created_at DESC, c.id DESC`
      )
      .all(req.user.id);

    const received = db
      .prepare(
        `SELECT
           c.*,
           i.title AS item_title,
           i.type AS item_type,
           i.status AS item_status,
           claimant.name AS claimant_name,
           claimant.email AS claimant_email,
           claimant.student_id AS claimant_student_id
         FROM claims c
         JOIN items i ON i.id = c.item_id
         JOIN users claimant ON claimant.id = c.claimant_id
         WHERE i.user_id = ?
         ORDER BY c.created_at DESC, c.id DESC`
      )
      .all(req.user.id);

    return res.status(200).json({
      success: true,
      submitted,
      received,
    });
  } catch (err) {
    return next(err);
  }
}

export function getClaimsByItem(req, res, next) {
  try {
    const itemId = parsePositiveInt(req.params.itemId, 'item ID');
    const db = getDb();

    const item = db.prepare('SELECT id, user_id, title FROM items WHERE id = ?').get(itemId);
    if (!item) {
      throw new AppError(404, 'Item not found.');
    }

    if (item.user_id !== req.user.id && req.user.role !== 'admin') {
      throw new AppError(403, 'You are not authorized to view claims for this item.');
    }

    const claims = db
      .prepare(
        `SELECT
           c.*,
           u.name AS claimant_name,
           u.email AS claimant_email,
           u.student_id AS claimant_student_id
         FROM claims c
         JOIN users u ON u.id = c.claimant_id
         WHERE c.item_id = ?
         ORDER BY c.created_at DESC, c.id DESC`
      )
      .all(itemId);

    return res.status(200).json({
      success: true,
      claims,
    });
  } catch (err) {
    return next(err);
  }
}

export function reviewClaim(req, res, next) {
  try {
    const claimId = parsePositiveInt(req.params.id, 'claim ID');
    const { status, reviewer_note } = validateClaimReviewInput(req.body);
    const db = getDb();

    const claim = db
      .prepare(
        `SELECT c.*, i.user_id AS item_owner_id, i.status AS item_status
         FROM claims c
         JOIN items i ON i.id = c.item_id
         WHERE c.id = ?`
      )
      .get(claimId);

    if (!claim) {
      throw new AppError(404, 'Claim not found.');
    }

    if (claim.item_owner_id !== req.user.id && req.user.role !== 'admin') {
      throw new AppError(403, 'Only the item reporter or an administrator can review this claim.');
    }

    db.exec('BEGIN');
    try {
      db.prepare(
        `UPDATE claims
         SET status = ?, reviewer_note = ?, reviewed_by = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(status, reviewer_note, req.user.id, claimId);

      if (status === 'approved' && claim.item_status === 'open') {
        db.prepare(
          `UPDATE items SET status = 'claimed', updated_at = datetime('now') WHERE id = ?`
        ).run(claim.item_id);
      }

      db.exec('COMMIT');
    } catch (txErr) {
      db.exec('ROLLBACK');
      throw txErr;
    }

    const updated = db
      .prepare(
        `SELECT
           c.*,
           i.title AS item_title,
           i.status AS item_status,
           u.name AS claimant_name,
           u.email AS claimant_email
         FROM claims c
         JOIN items i ON i.id = c.item_id
         JOIN users u ON u.id = c.claimant_id
         WHERE c.id = ?`
      )
      .get(claimId);

    return res.status(200).json({
      success: true,
      message: `Claim ${status} successfully.`,
      claim: updated,
    });
  } catch (err) {
    return next(err);
  }
}
