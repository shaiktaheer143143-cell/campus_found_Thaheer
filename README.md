# Campus Lost and Found Portal — Sai University

Full-stack web application built for **Web Technology and Internet Programming (B.Tech CS)** using HTML5, CSS3, ES6+ JavaScript modules, Node.js, Express.js, and persistent SQLite (`node:sqlite`).

## Features
- **Home & Search/Filter**: Responsive listings grid with keyword search, listing type (`lost`/`found`), category, campus location, status filter, and date sorting.
- **Authentication & Authorization**: JWT authentication (HTTP-only cookie + `Authorization: Bearer` header), `bcryptjs` password hashing, role-based access (`student` vs `admin`).
- **Lost & Found Reporting**: Report items with optional image upload (`multer`, up to 3 MB) or image URL, plus edit/resolve/delete controls for owners and admins.
- **Claim Management**: Submit recovery claims with ownership proof, review incoming claims (`approve`/`reject`), and automatically sync item status.
- **User Dashboard**: Manage personal listings, incoming claims, and submitted claims.
- **Admin Dashboard + Statistics Charts (Custom Feature)**: Interactive SVG charts for Category Breakdown (Lost vs Found), Resolution Status Donut Chart, and Campus Location Hotspots, alongside full item/claim/user management.
- **Pre-seeded Sample Data**: Includes 12 campus items, 4 accounts (1 admin, 3 students), and 4 sample claims.

## Quick Start
```bash
npm install
npm start
```
Open `http://localhost:3000`.

### Demo Accounts
- **Admin**: `admin@saiuniversity.edu.in` / `Password123!`
- **Student**: `aarav.sharma@saiuniversity.edu.in` / `Password123!`

## Running Tests & Postman Collection
- Run automated backend tests:
  ```bash
  npm test
  ```
- Import `postman/Campus_Lost_and_Found.postman_collection.json` into Postman (13 test cases with automated assertions) while the server is running on `http://localhost:3000`.
