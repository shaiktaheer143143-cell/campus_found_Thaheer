import fs from 'node:fs';
import path from 'node:path';
import { getDb } from '../config/db.js';
import { env } from '../config/env.js';
import {
  AppError,
  CAMPUS_LOCATIONS,
  ITEM_CATEGORIES,
  ITEM_STATUSES,
  ITEM_TYPES,
  cleanText,
  parsePositiveInt,
  validateItemInput,
  validateItemUpdateInput,
} from '../utils/validators.js';

function escapeLike(str) {
  return str.replace(/[\\%_]/g, '\\$&');
}

function removeUploadedFileIfLocal(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;
  const filename = path.basename(imageUrl);
  const fullPath = path.join(env.rootDir, 'uploads', filename);
  if (fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

export function getItemMetadata(_req, res) {
  return res.status(200).json({
    success: true,
    categories: ITEM_CATEGORIES,
    types: ITEM_TYPES,
    statuses: ITEM_STATUSES,
    locations: CAMPUS_LOCATIONS,
  });
}

export function listItems(req, res, next) {
  try {
    const db = getDb();
    const conditions = [];
    const params = [];

    const q = cleanText(req.query.q || req.query.search);
    const type = cleanText(req.query.type).toLowerCase();
    const category = cleanText(req.query.category);
    const location = cleanText(req.query.location);
    const status = cleanText(req.query.status).toLowerCase();
    const sort = cleanText(req.query.sort).toLowerCase();

    if (q) {
      const pattern = `%${escapeLike(q)}%`;
      conditions.push(
        "(i.title LIKE ? ESCAPE '\\' OR i.description LIKE ? ESCAPE '\\' OR i.location LIKE ? ESCAPE '\\' OR i.category LIKE ? ESCAPE '\\')"
      );
      params.push(pattern, pattern, pattern, pattern);
    }

    if (type) {
      if (!ITEM_TYPES.includes(type)) {
        throw new AppError(400, `Invalid type filter. Allowed: ${ITEM_TYPES.join(', ')}.`);
      }
      conditions.push('i.type = ?');
      params.push(type);
    }

    if (category) {
      if (!ITEM_CATEGORIES.includes(category)) {
        throw new AppError(400, `Invalid category filter.`);
      }
      conditions.push('i.category = ?');
      params.push(category);
    }

    if (location) {
      const locPattern = `%${escapeLike(location)}%`;
      conditions.push("i.location LIKE ? ESCAPE '\\'");
      params.push(locPattern);
    }

    if (status) {
      if (!ITEM_STATUSES.includes(status)) {
        throw new AppError(400, `Invalid status filter. Allowed: ${ITEM_STATUSES.join(', ')}.`);
      }
      conditions.push('i.status = ?');
      params.push(status);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    let orderClause = 'ORDER BY i.item_date DESC, i.id DESC';
    if (sort === 'oldest') {
      orderClause = 'ORDER BY i.item_date ASC, i.id ASC';
    } else if (sort === 'recent_created') {
      orderClause = 'ORDER BY i.created_at DESC, i.id DESC';
    }

    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
    const page = Math.max(Number(req.query.page) || 1, 1);
    const offset = (page - 1) * limit;

    const totalRow = db
      .prepare(`SELECT COUNT(*) AS total FROM items i ${whereClause}`)
      .get(...params);

    const items = db
      .prepare(
        `SELECT
           i.*,
           u.name AS reporter_name,
           u.student_id AS reporter_student_id,
           (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id) AS claim_count,
           (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id AND c.status = 'pending') AS pending_claim_count
         FROM items i
         JOIN users u ON u.id = i.user_id
         ${whereClause}
         ${orderClause}
         LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset);

    return res.status(200).json({
      success: true,
      total: totalRow.total,
      page,
      limit,
      items,
    });
  } catch (err) {
    return next(err);
  }
}

export function getMyItems(req, res, next) {
  try {
    const db = getDb();
    const items = db
      .prepare(
        `SELECT
           i.*,
           (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id) AS claim_count,
           (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id AND c.status = 'pending') AS pending_claim_count
         FROM items i
         WHERE i.user_id = ?
         ORDER BY i.created_at DESC, i.id DESC`
      )
      .all(req.user.id);

    return res.status(200).json({
      success: true,
      items,
    });
  } catch (err) {
    return next(err);
  }
}

export function getItemById(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id, 'item ID');
    const db = getDb();

    const item = db
      .prepare(
        `SELECT
           i.*,
           u.name AS reporter_name,
           u.student_id AS reporter_student_id,
           (SELECT COUNT(*) FROM claims c WHERE c.item_id = i.id) AS claim_count
         FROM items i
         JOIN users u ON u.id = i.user_id
         WHERE i.id = ?`
      )
      .get(id);

    if (!item) {
      throw new AppError(404, 'Item not found.');
    }

    let claims = [];
    if (req.user && (req.user.id === item.user_id || req.user.role === 'admin')) {
      claims = db
        .prepare(
          `SELECT
             c.*,
             u.name AS claimant_name,
             u.email AS claimant_email,
             u.student_id AS claimant_student_id
           FROM claims c
           JOIN users u ON u.id = c.claimant_id
           WHERE c.item_id = ?
           ORDER BY c.created_at DESC`
        )
        .all(id);
    }

    return res.status(200).json({
      success: true,
      item,
      claims,
    });
  } catch (err) {
    return next(err);
  }
}

export function createItem(req, res, next) {
  try {
    const payload = validateItemInput(req.body);
    const imageUrl = req.file ? `/uploads/${req.file.filename}` : payload.image_url;
    const db = getDb();

    const result = db
      .prepare(
        `INSERT INTO items (user_id, title, type, category, description, location, item_date, image_url, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open')`
      )
      .run(
        req.user.id,
        payload.title,
        payload.type,
        payload.category,
        payload.description,
        payload.location,
        payload.item_date,
        imageUrl
      );

    const created = db
      .prepare(
        `SELECT i.*, u.name AS reporter_name, u.student_id AS reporter_student_id
         FROM items i
         JOIN users u ON u.id = i.user_id
         WHERE i.id = ?`
      )
      .get(Number(result.lastInsertRowid));

    return res.status(201).json({
      success: true,
      message: 'Item reported successfully.',
      item: created,
    });
  } catch (err) {
    if (req.file) {
      removeUploadedFileIfLocal(`/uploads/${req.file.filename}`);
    }
    return next(err);
  }
}

export function updateItem(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id, 'item ID');
    const db = getDb();

    const existing = db.prepare('SELECT * FROM items WHERE id = ?').get(id);
    if (!existing) {
      throw new AppError(404, 'Item not found.');
    }

    if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
      throw new AppError(403, 'You are not authorized to modify this item.');
    }

    const bodyForValidation = { ...req.body };
    if (req.file) {
      bodyForValidation.image_url = `/uploads/${req.file.filename}`;
    }

    const updates = validateItemUpdateInput(bodyForValidation);

    if (req.file && existing.image_url && existing.image_url !== updates.image_url) {
      removeUploadedFileIfLocal(existing.image_url);
    }

    const fields = Object.keys(updates);
    const setSql = fields.map((f) => `${f} = ?`).join(', ');
    const values = fields.map((f) => updates[f]);

    db.prepare(
      `UPDATE items SET ${setSql}, updated_at = datetime('now') WHERE id = ?`
    ).run(...values, id);

    const updated = db
      .prepare(
        `SELECT i.*, u.name AS reporter_name, u.student_id AS reporter_student_id
         FROM items i
         JOIN users u ON u.id = i.user_id
         WHERE i.id = ?`
      )
      .get(id);

    return res.status(200).json({
      success: true,
      message: 'Item updated successfully.',
      item: updated,
    });
  } catch (err) {
    if (req.file) {
      removeUploadedFileIfLocal(`/uploads/${req.file.filename}`);
    }
    return next(err);
  }
}

export function deleteItem(req, res, next) {
  try {
    const id = parsePositiveInt(req.params.id, 'item ID');
    const db = getDb();

    const existing = db.prepare('SELECT * FROM items WHERE id = ?').get(id);
    if (!existing) {
      throw new AppError(404, 'Item not found.');
    }

    if (existing.user_id !== req.user.id && req.user.role !== 'admin') {
      throw new AppError(403, 'You are not authorized to delete this item.');
    }

    db.prepare('DELETE FROM items WHERE id = ?').run(id);
    removeUploadedFileIfLocal(existing.image_url);

    return res.status(200).json({
      success: true,
      message: 'Item deleted successfully.',
    });
  } catch (err) {
    return next(err);
  }
}
