# CounselTrack Backend

Student Counseling & Guidance Management System — Node.js / Express / MongoDB API for the existing React frontend.

## 1. Project overview

CounselTrack manages college counseling for three roles:

| Role | Capabilities |
|------|----------------|
| **Admin** | Students, counselors, assignments, attendance, appointments, records, reports, feedback, profile, notifications |
| **Counselor** | Assigned students, appointments, sessions, counseling-needed & absent students |
| **Student** | Profile, appointment requests, history, feedback, notifications |

There is **no Super Admin**. Students cannot choose counselors — appointments always go to `assignedCounselor`.

## 2. Technology stack

- Node.js + Express.js
- MongoDB + Mongoose
- JWT + bcryptjs
- Multer + XLSX (Excel/CSV import)
- CORS for the React frontend

## 3. Prerequisites

- Node.js 18+
- MongoDB Atlas or a local MongoDB instance
- npm

## 4. Installation

```bash
cd backend
npm install
cp .env.example .env
# edit MONGO_URI / MONGODB_URI and JWT_SECRET
```

## 5. MongoDB setup

**Atlas:** create a cluster → Network Access (allow your IP) → Database Access → Connect → paste URI:

```
MONGO_URI=mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/counseltrack
```

`MONGODB_URI` is also accepted.

**Local:**

```
MONGO_URI=mongodb://127.0.0.1:27017/counseltrack
```

## 6. Environment variables

| Variable | Description |
|----------|-------------|
| `PORT` | API port (default `5000`) |
| `MONGO_URI` or `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret for signing tokens |
| `JWT_EXPIRES_IN` | e.g. `1d` |
| `FRONTEND_URL` | CORS origin (e.g. `http://localhost:8080`) |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | Seeded admin credentials |
| `ATTENDANCE_THRESHOLD` | Default `75` |

Never commit `.env`.

## 7. Running the backend

```bash
cd backend
npm run seed    # create admin + sample data
npm run dev     # or: npm start
```

Health check: `GET http://localhost:5000/api/health`

Default login after seed:

- **Admin:** `admin` / `admin123`
- **Counselor:** `EMP2001` / `EMP2001` (must change password on first login)
- **Student:** hall ticket / hall ticket (must change password on first login)

## 8. API structure

| Prefix | Purpose |
|--------|---------|
| `/api/auth` | Login, change password, me |
| `/api/admin` | Dashboard aggregations |
| `/api/students` | CRUD + Excel import |
| `/api/counselors` | CRUD + available list |
| `/api/counselor` | Counselor portal |
| `/api/assignments` | Bulk assign / reassign |
| `/api/attendance` | List, import, report, absent-today |
| `/api/appointments` | CRUD + status |
| `/api/counseling` | Session records |
| `/api/reports` | Analytics |
| `/api/feedback` | Feedback + summary |
| `/api/notifications` | Bell notifications |
| `/api/profile` | Profile + password |

Success:

```json
{ "success": true, "message": "...", "data": {} }
```

Error:

```json
{ "success": false, "message": "...", "error": "CODE" }
```

## 9. Authentication

`POST /api/auth/login`

```json
{ "username": "admin", "password": "admin123" }
```

Send header:

```
Authorization: Bearer <token>
```

First login (`isFirstLogin: true`) forces `/change-password` in the frontend.

## 10. Excel upload format

**Students** (`POST /api/students/import`, form field `file`):

| Hall Ticket No | Name | Email | Mobile | Department | Year | Section |

**Attendance** (`POST /api/attendance/import`):

| Hall Ticket | Date | Status |

Status must be `Present` or `Absent`. Allowed: `.xlsx`, `.xls`, `.csv` (max 5MB).

## 11. Database collections

Admin, Counselor, Student, Attendance, Appointment, CounselingSession, Feedback, Notification

Relationships:

- Student.assignedCounselor → Counselor
- Appointment.student / counselor → Student / Counselor
- CounselingSession.student / counselor / appointment
- Feedback.student / counselor / appointment
- Attendance.student → Student

## 12. Postman testing

Import `backend/postman/CounselTrack.postman_collection.json`.

Collection variables:

- `baseUrl` = `http://localhost:5000/api`
- `token` is set automatically by the Login request

## 13. Frontend integration

The existing admin UI uses Axios (`src/lib/api.ts`) against `VITE_API_URL` (default `http://localhost:5000/api`).

```bash
# terminal 1
cd backend && npm run dev

# terminal 2 (repo root)
npm run dev
```

Optional root `.env`:

```
VITE_API_URL=http://localhost:5000/api
```

Open `http://localhost:8080/login`.

## 14. Common errors and solutions

| Issue | Fix |
|-------|-----|
| MongoDB connection failed | Check URI, Atlas IP allowlist, database user password |
| CORS error | Set `FRONTEND_URL` to `http://localhost:8080` |
| 401 Unauthorized | Login again; check Bearer token |
| 403 Forbidden | Wrong role for that route |
| Import fails | Check column headers and `.xlsx` / `.csv` type |
| Duplicate hall ticket | Row skipped; see import `errors` array |

## Business rules

1. No AI — rule-based counseling flags only
2. Admin creates students/counselors (no self-registration)
3. Default passwords = hall ticket / employee ID (hashed)
4. Admin assigns counselors; students never pick counselors
5. Attendance below 75%, 3 consecutive absences, or more than 5 monthly absences → Counseling Needed
6. Repeated missed appointments → Active Case
7. Counselors only see their assigned students
