export const ITEM_TYPES = ['lost', 'found'];

export const ITEM_CATEGORIES = [
  'Electronics',
  'Documents & IDs',
  'Books & Stationery',
  'Accessories & Keys',
  'Bags & Wallets',
  'Clothing',
  'Other',
];

export const ITEM_STATUSES = ['open', 'claimed', 'resolved'];

export const CLAIM_STATUSES = ['pending', 'approved', 'rejected'];

export const CAMPUS_LOCATIONS = [
  'Academic Block A',
  'Academic Block B',
  'Central Library',
  'Computer Lab 2',
  'Student Cafeteria',
  'Sports Complex',
  'Hostel Block',
  'Auditorium',
  'Parking & Main Gate',
  'Other Campus Area',
];

export class AppError extends Error {
  constructor(statusCode, message, details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function parsePositiveInt(value, fieldName = 'ID') {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(400, `Invalid ${fieldName}. Must be a positive integer.`);
  }
  return num;
}

export function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function validateRegisterInput(body = {}) {
  const errors = [];
  const name = cleanText(body.name);
  const email = cleanText(body.email).toLowerCase();
  const student_id = cleanText(body.student_id);
  const password = typeof body.password === 'string' ? body.password : '';

  if (name.length < 2 || name.length > 80) {
    errors.push('Full name must be between 2 and 80 characters.');
  }
  if (!EMAIL_REGEX.test(email)) {
    errors.push('Please provide a valid email address.');
  }
  if (student_id.length > 30) {
    errors.push('Student ID cannot exceed 30 characters.');
  }
  if (password.length < 6 || password.length > 100) {
    errors.push('Password must be between 6 and 100 characters.');
  }

  if (errors.length > 0) {
    throw new AppError(400, errors[0], errors);
  }

  return { name, email, student_id, password };
}

export function validateLoginInput(body = {}) {
  const errors = [];
  const email = cleanText(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (!EMAIL_REGEX.test(email)) {
    errors.push('Please enter a valid email address.');
  }
  if (!password) {
    errors.push('Password is required.');
  }

  if (errors.length > 0) {
    throw new AppError(400, errors[0], errors);
  }

  return { email, password };
}

export function validateItemInput(body = {}) {
  const errors = [];
  const title = cleanText(body.title);
  const type = cleanText(body.type).toLowerCase();
  const category = cleanText(body.category);
  const description = cleanText(body.description);
  const location = cleanText(body.location);
  const item_date = cleanText(body.item_date);
  const image_url = cleanText(body.image_url);

  if (title.length < 3 || title.length > 120) {
    errors.push('Item title must be between 3 and 120 characters.');
  }
  if (!ITEM_TYPES.includes(type)) {
    errors.push(`Listing type must be one of: ${ITEM_TYPES.join(', ')}.`);
  }
  if (!ITEM_CATEGORIES.includes(category)) {
    errors.push(`Category must be one of: ${ITEM_CATEGORIES.join(', ')}.`);
  }
  if (description.length < 10 || description.length > 1000) {
    errors.push('Description must be between 10 and 1000 characters.');
  }
  if (location.length < 2 || location.length > 120) {
    errors.push('Location must be between 2 and 120 characters.');
  }
  if (!DATE_REGEX.test(item_date) || Number.isNaN(Date.parse(item_date))) {
    errors.push('Item date must be a valid date in YYYY-MM-DD format.');
  }
  if (image_url && !/^(\/uploads\/|https?:\/\/)/i.test(image_url)) {
    errors.push('Image URL must start with http://, https://, or /uploads/.');
  }

  if (errors.length > 0) {
    throw new AppError(400, errors[0], errors);
  }

  return { title, type, category, description, location, item_date, image_url };
}

export function validateItemUpdateInput(body = {}) {
  const updates = {};
  const errors = [];

  if (body.title !== undefined) {
    const title = cleanText(body.title);
    if (title.length < 3 || title.length > 120) {
      errors.push('Item title must be between 3 and 120 characters.');
    } else {
      updates.title = title;
    }
  }

  if (body.type !== undefined) {
    const type = cleanText(body.type).toLowerCase();
    if (!ITEM_TYPES.includes(type)) {
      errors.push(`Listing type must be one of: ${ITEM_TYPES.join(', ')}.`);
    } else {
      updates.type = type;
    }
  }

  if (body.category !== undefined) {
    const category = cleanText(body.category);
    if (!ITEM_CATEGORIES.includes(category)) {
      errors.push(`Category must be one of: ${ITEM_CATEGORIES.join(', ')}.`);
    } else {
      updates.category = category;
    }
  }

  if (body.description !== undefined) {
    const description = cleanText(body.description);
    if (description.length < 10 || description.length > 1000) {
      errors.push('Description must be between 10 and 1000 characters.');
    } else {
      updates.description = description;
    }
  }

  if (body.location !== undefined) {
    const location = cleanText(body.location);
    if (location.length < 2 || location.length > 120) {
      errors.push('Location must be between 2 and 120 characters.');
    } else {
      updates.location = location;
    }
  }

  if (body.item_date !== undefined) {
    const item_date = cleanText(body.item_date);
    if (!DATE_REGEX.test(item_date) || Number.isNaN(Date.parse(item_date))) {
      errors.push('Item date must be a valid date in YYYY-MM-DD format.');
    } else {
      updates.item_date = item_date;
    }
  }

  if (body.status !== undefined) {
    const status = cleanText(body.status).toLowerCase();
    if (!ITEM_STATUSES.includes(status)) {
      errors.push(`Status must be one of: ${ITEM_STATUSES.join(', ')}.`);
    } else {
      updates.status = status;
    }
  }

  if (body.image_url !== undefined) {
    const image_url = cleanText(body.image_url);
    if (image_url && !/^(\/uploads\/|https?:\/\/)/i.test(image_url)) {
      errors.push('Image URL must start with http://, https://, or /uploads/.');
    } else {
      updates.image_url = image_url;
    }
  }

  if (errors.length > 0) {
    throw new AppError(400, errors[0], errors);
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(400, 'No valid fields provided for update.');
  }

  return updates;
}

export function validateClaimInput(body = {}) {
  const errors = [];
  const item_id = parsePositiveInt(body.item_id, 'item_id');
  const proof_description = cleanText(body.proof_description);
  const contact_info = cleanText(body.contact_info);

  if (proof_description.length < 10 || proof_description.length > 800) {
    errors.push('Proof of ownership / details must be between 10 and 800 characters.');
  }
  if (contact_info.length < 5 || contact_info.length > 150) {
    errors.push('Contact information must be between 5 and 150 characters.');
  }

  if (errors.length > 0) {
    throw new AppError(400, errors[0], errors);
  }

  return { item_id, proof_description, contact_info };
}

export function validateClaimReviewInput(body = {}) {
  const status = cleanText(body.status).toLowerCase();
  const reviewer_note = cleanText(body.reviewer_note);

  if (!['approved', 'rejected'].includes(status)) {
    throw new AppError(400, 'Review status must be either "approved" or "rejected".');
  }
  if (reviewer_note.length > 400) {
    throw new AppError(400, 'Reviewer note cannot exceed 400 characters.');
  }

  return { status, reviewer_note };
}
