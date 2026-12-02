import bcrypt from 'bcryptjs';
import { getDb } from '../config/db.js';

export const SAMPLE_USERS = [
  {
    name: 'Campus Admin',
    email: 'admin@saiuniversity.edu.in',
    student_id: 'SAI-ADMIN-01',
    password: 'Password123!',
    role: 'admin',
  },
  {
    name: 'Aarav Sharma',
    email: 'aarav.sharma@saiuniversity.edu.in',
    student_id: 'SCDS2025014',
    password: 'Password123!',
    role: 'student',
  },
  {
    name: 'Priya Nair',
    email: 'priya.nair@saiuniversity.edu.in',
    student_id: 'SCDS2025032',
    password: 'Password123!',
    role: 'student',
  },
  {
    name: 'Rohan Verma',
    email: 'rohan.verma@saiuniversity.edu.in',
    student_id: 'SCDS2025058',
    password: 'Password123!',
    role: 'student',
  },
];

export const SAMPLE_ITEMS = [
  {
    userIndex: 1,
    title: 'Silver MacBook Air M2 Charger (67W)',
    type: 'lost',
    category: 'Electronics',
    description: 'White USB-C braided cable attached to a 67W Apple power adapter with a small blue sticker near the prongs.',
    location: 'Academic Block A - Room 204',
    item_date: '2026-11-24',
    status: 'open',
  },
  {
    userIndex: 2,
    title: 'Sai University Student ID Card - K. Meenakshi',
    type: 'found',
    category: 'Documents & IDs',
    description: 'Found near the Central Library self-checkout kiosk inside a transparent lanyard holder.',
    location: 'Central Library',
    item_date: '2026-11-25',
    status: 'claimed',
  },
  {
    userIndex: 3,
    title: 'Sony WH-1000XM5 Wireless Headphones (Black)',
    type: 'lost',
    category: 'Electronics',
    description: 'Matte black over-ear headphones in a dark grey fabric hard case. Left behind after Web Technology lab session.',
    location: 'Computer Lab 2',
    item_date: '2026-11-23',
    status: 'open',
  },
  {
    userIndex: 1,
    title: 'Blue Wildcraft Laptop Backpack',
    type: 'found',
    category: 'Bags & Wallets',
    description: 'Navy blue backpack containing a spiral notebook and water bottle. Handed over to security desk.',
    location: 'Student Cafeteria',
    item_date: '2026-11-22',
    status: 'open',
  },
  {
    userIndex: 2,
    title: 'Introduction to Algorithms (CLRS 4th Edition)',
    type: 'lost',
    category: 'Books & Stationery',
    description: 'Hardcover textbook with yellow sticky tabs on Chapters 4 and 15 and name written inside the front cover.',
    location: 'Central Library',
    item_date: '2026-11-20',
    status: 'open',
  },
  {
    userIndex: 3,
    title: 'Honda Activa Keychain with Brass Tag',
    type: 'found',
    category: 'Accessories & Keys',
    description: 'Single two-wheeler key attached to a circular leather and brass SaiU keychain.',
    location: 'Parking & Main Gate',
    item_date: '2026-11-26',
    status: 'open',
  },
  {
    userIndex: 1,
    title: 'Casio fx-991EX Scientific Calculator',
    type: 'found',
    category: 'Electronics',
    description: 'Black ClassWiz calculator left on the second row desk after Discrete Mathematics quiz.',
    location: 'Academic Block B - Lecture Hall 1',
    item_date: '2026-11-21',
    status: 'resolved',
  },
  {
    userIndex: 2,
    title: 'Brown Leather Bi-Fold Wallet',
    type: 'lost',
    category: 'Bags & Wallets',
    description: 'Slim brown wallet containing metro card and ₹450 cash. Possibly dropped near the basketball court benches.',
    location: 'Sports Complex',
    item_date: '2026-11-25',
    status: 'open',
  },
  {
    userIndex: 3,
    title: 'Grey Zippered Hoodie (Size M)',
    type: 'found',
    category: 'Clothing',
    description: 'Charcoal grey cotton hoodie left on the auditorium front-row seats after the tech talk.',
    location: 'Auditorium',
    item_date: '2026-11-19',
    status: 'open',
  },
  {
    userIndex: 1,
    title: 'Matte Black Milton Thermosteel Flask (1L)',
    type: 'lost',
    category: 'Other',
    description: '1-litre insulated steel bottle with slight dent at the bottom and a "CS Club" decal.',
    location: 'Hostel Block',
    item_date: '2026-11-24',
    status: 'open',
  },
  {
    userIndex: 2,
    title: 'SanDisk Ultra 64GB USB-C Flash Drive',
    type: 'found',
    category: 'Electronics',
    description: 'Silver dual-connector USB drive plugged into workstation #14 in the DBMS lab.',
    location: 'Computer Lab 2',
    item_date: '2026-11-26',
    status: 'open',
  },
  {
    userIndex: 3,
    title: 'Ray-Ban Rectangular Prescription Glasses',
    type: 'lost',
    category: 'Accessories & Keys',
    description: 'Dark tortoiseshell frames inside a black hard spectacles case.',
    location: 'Student Cafeteria',
    item_date: '2026-11-22',
    status: 'resolved',
  },
];

/**
 * Populate database with default users, 12 sample items, and sample claims if empty.
 */
export function seedIfEmpty(db = getDb()) {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount > 0) {
    return { seeded: false, message: 'Database already contains data.' };
  }

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, student_id, password_hash, role)
    VALUES (?, ?, ?, ?, ?)
  `);

  const userIds = SAMPLE_USERS.map((u) => {
    const hash = bcrypt.hashSync(u.password, 10);
    const result = insertUser.run(u.name, u.email, u.student_id, hash, u.role);
    return Number(result.lastInsertRowid);
  });

  const insertItem = db.prepare(`
    INSERT INTO items (user_id, title, type, category, description, location, item_date, image_url, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const itemIds = SAMPLE_ITEMS.map((item) => {
    const ownerId = userIds[item.userIndex];
    const result = insertItem.run(
      ownerId,
      item.title,
      item.type,
      item.category,
      item.description,
      item.location,
      item.item_date,
      '',
      item.status
    );
    return Number(result.lastInsertRowid);
  });

  const insertClaim = db.prepare(`
    INSERT INTO claims (item_id, claimant_id, proof_description, contact_info, status, reviewer_note, reviewed_by)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  // Sample claims: pending, approved (matches claimed/resolved items), and rejected
  insertClaim.run(
    itemIds[1],
    userIds[1],
    'ID number ends with 409 and has blue SaiU lanyard clip.',
    'aarav.sharma@saiuniversity.edu.in | +91 98400 11223',
    'approved',
    'Verified student photo at library helpdesk.',
    userIds[0]
  );

  insertClaim.run(
    itemIds[3],
    userIds[3],
    'Has a physics lab manual inside the front pocket and a keychain attached to zipper.',
    'rohan.verma@saiuniversity.edu.in | +91 98400 44556',
    'pending',
    '',
    null
  );

  insertClaim.run(
    itemIds[6],
    userIds[2],
    'Initials P.N. scratched lightly on the inside of the sliding cover.',
    'priya.nair@saiuniversity.edu.in | +91 98400 77889',
    'approved',
    'Confirmed initials on cover and returned.',
    userIds[1]
  );

  insertClaim.run(
    itemIds[5],
    userIds[1],
    'Thought it might be my locker key, has two keys.',
    'aarav.sharma@saiuniversity.edu.in',
    'rejected',
    'Found item is a single Honda Activa key, not two locker keys.',
    userIds[3]
  );

  return {
    seeded: true,
    users: userIds.length,
    items: itemIds.length,
    claims: 4,
  };
}

// Allow running directly via `node src/db/seed.js`
if (process.argv[1] && process.argv[1].endsWith('seed.js')) {
  const result = seedIfEmpty();
  console.log('Seed result:', result);
}
