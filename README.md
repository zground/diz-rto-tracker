 # RTO Tracker &nbsp;![version](https://img.shields.io/badge/version-6.1.0-blue)

Personal return-to-office compliance tracker. Logs daily attendance against company RTO policy (Tue/Wed/Thu requirement) and gives a live compliance percentage at a glance. Installable as an app (PWA) on phone and desktop.

Built with Angular 17, Node.js 20+ + Express, and MySQL.

---

## Features

- **Installable app (PWA):** home-screen icon, standalone window, offline app shell, "Check in today" shortcut, update prompt
- Monthly calendar, weekdays only; swipe or tap arrows to change month
- Tap any day to log it as **In Office**, **Business Event**, **Approved Leave**, or mark it a **Holiday**
- **Today** card: one-tap logging with Undo
- **Business Event** (offsite, client visit, company event) counts toward attendance like In Office
- Compliance counted **to date**: future days never lower the percentage
- Approved leaves on Tue–Thu are credited and do not hurt compliance
- Philippine public holidays automatically excluded from expected days
- **Manual holiday entry** — click any weekday in the modal to mark it as a holiday, enter a name/note, and save it directly to the holidays table; existing holidays can be updated or removed the same way
- Summary: compliance ring, attended vs expected, month target, business events, leaves, year-to-date
- Light and dark mode (follows the device)
- Optional GA4 analytics (consent-gated, no personal data) and one optional AdSense slot
- Data persists in MySQL — shared across devices and deployments

---

## RTO Business Rules

| Rule | Detail |
|---|---|
| RTO days | Tuesday, Wednesday, Thursday only |
| Attended | In Office or Business Event, on any weekday |
| Monday / Friday | Attendance is a bonus day (adds to actual, never to expected) |
| Public holidays | Removed from expected days regardless of day |
| Approved absence (Tue–Thu) | Credited — reduces expected days |
| Approved absence (Mon/Fri) | Recorded but no compliance impact |
| To date | Only past days count, plus today once logged. Future months show no % |
| Compliance % | `actualDays / expectedDays × 100` (to date) |

---

## Project Structure

```
rto-tracker/
├── backend/
│   ├── schema.sql            # Fresh-install schema + holiday seed data
│   ├── migrations/           # Run on existing DBs, oldest first
│   ├── test/                 # node:test unit tests (npm test)
│   └── src/
│       ├── index.js          # Express entry point (port 3000)
│       ├── db.js             # MySQL connection pool
│       ├── middleware/auth.js
│       ├── rtoUtils.js       # Compliance calculation logic
│       └── routes/
│           ├── attendance.js
│           ├── holidays.js
│           └── auth.js
│
└── frontend/
    ├── ngsw-config.json      # Service worker (app shell only, never /api)
    └── src/
        ├── manifest.webmanifest
        └── app/
            ├── core/             # interceptor, analytics, PWA, toasts, status meta
            ├── models/rto.models.ts
            ├── services/         # rto.service.ts, auth.service.ts
            └── components/       # calendar (dashboard), sheet, auth screens, ad-slot
```

---

## Local Setup

### Backend

```bash
cd backend
npm install
node src/index.js     # http://localhost:3000
```

Requires Node.js 20+ and a MySQL database. For a fresh database, select it and run `backend/schema.sql` once to create tables and seed Philippine public holidays. For an existing database, run the files in `backend/migrations/` instead. Configure credentials in `backend/.env` (see `.env.example`).

```bash
npm test              # unit tests for the compliance rules
```

### Frontend

```bash
cd frontend
npm install
npx ng serve          # http://localhost:4200
```

The Angular dev server proxies `/api` requests to `http://localhost:3000` via `proxy.conf.json`.

---

## API Reference

| Method | Endpoint | Body / Params | Description |
|--------|----------|---------------|-------------|
| GET | `/api/attendance` | `?year=&month=` | Monthly attendance, holidays, and stats |
| GET | `/api/attendance/ytd` | `?year=&month=` | Year-to-date aggregated RTO stats (Jan–selected month) |
| POST | `/api/attendance/checkin` | `{ date?, status }` | Upsert a record (`IN_OFFICE`, `BUSINESS_EVENT` or `APPROVED_ABSENCE`) |
| DELETE | `/api/attendance/:date` | — | Remove a record by date (`YYYY-MM-DD`) |
| GET | `/api/holidays` | `?year=` | List holidays for a year |
| POST | `/api/holidays` | `{ date, name }` | Add or update a holiday (used by manual holiday entry) |
| DELETE | `/api/holidays/:date` | — | Remove a holiday |
| POST | `/api/auth/register` | `{ fullName, employeeNo, email, password }` | Register a new user |
| POST | `/api/auth/login` | `{ employeeNo, password }` | Login and receive a JWT |
| POST | `/api/auth/forgot-password` | `{ email }` | Send password reset email |
| POST | `/api/auth/reset-password` | `{ token, password }` | Reset password via token |

---

## Notes

- Philippine public holidays for 2026 are pre-seeded via `schema.sql`.
- **Manual holiday entry** is per-user (stored in the shared `holidays` table) — any weekday in the calendar modal now has a Holiday button where you can type a holiday name and save it directly.
- The holiday entry form pre-fills the existing name when editing a day already marked as a holiday.

---

## Changelog

### v6.1.0 — December 2026
- **Feature:** "Buy me a coffee" link (buymeacoffee.com/dizwebsolutions) on the login page, in the account sheet and in the footer. Plain link, no third-party widget script; clicks tracked as GA4 `support_click` with the placement.
- **Fix:** The version shown in the account sheet now comes from `package.json` instead of a hard-coded string.

### v6.0.3 — December 2026
- **Fix:** The status label and ring colour now follow the % on the ring, so 22% no longer reads "On track".
- **Change:** Compliance bands are now On track ≥ 85 %, Needs attention 80–84 %, At risk < 80 % (ring and YTD).

### v6.0.2 — December 2026
- **Analytics:** GA4 live on production (`G-LBMPYGD538`, Dizweb Business Platform account), behind the consent banner. Local dev stays off.
- **Fix:** The ring and the "Attended" tile now count every day you log in the month, including days logged ahead, against the month target. Leaves still lower the target. The pace line stays "so far" only.

### v6.0.1 — December 2026
- **Fix:** The ring no longer reads 100% after one logged day. It now shows progress toward the month's target; "On track / At risk" and the new pace line use the to-date figures.
- **Feature:** Holiday kinds (Regular, Special non-working, Local/company) with an occasion icon (🎄 ✝️ 🎖️ 🕯️ …) and the name shown on every screen size. Personal holidays can pick their kind.
- **Ops:** Requires migration `2026-12-02-v6.0.1.sql` (adds `holidays.kind` and classifies existing rows).

### v6.0.0 — December 2026
- **Feature:** Business Event status; counts toward attendance like In Office.
- **Feature:** Installable PWA with a redesigned, app-like UI (bottom sheets, one-tap Today card with Undo, swipe months, dark mode).
- **Fix:** Current-month and YTD compliance are counted to date, so future days no longer drag the % down.
- **Analytics:** GA4 wiring behind consent; off until a Measurement ID is set in `environment*.ts`.
- **Ads:** AdSense script only loads once a real slot ID is set; login-page ad removed.
- **Security:** Password reset signs out other sessions (`users.token_version`); reset tokens stored hashed; stricter input validation; 0 backend audit findings (nodemailer 10, Express 4.22.3).
- **Ops:** Unit tests, CI on pull requests, deploy gated on tests. Requires migration `2026-12-02-v6.0.0.sql`.

### v5.2.0 — October 2026
- Reusable AdSense slot, ads.txt, GitGuardian secret scan, local prod-dump loader, Manila-time "today".

### v5.1.0 — June 2026
- **Feature:** Added YTD (Year-to-Date) compliance widget to the dashboard stats row.
- **Backend:** New `GET /api/attendance/ytd?year=&month=` endpoint aggregates RTO stats from January through the selected month.
- **Frontend:** `YtdData` model, `getYtdData()` service method, and `ytdData` property in the calendar component.
- **UI:** YTD widget displays Jan–current month compliance percentage with color-coded status (green ≥ 90 %, amber ≥ 70 %, red < 70 %). Stats row updated to 6-column grid.

### v5.0.0
- Manual holiday entry per user via calendar day modal.
- Holiday name pre-fill when editing an existing holiday.
- Shared holidays table with per-user attendance.

---

## Email & Password Reset

- The backend supports password reset via email using Nodemailer.
- You must provide valid SMTP credentials in your `.env` file (not included in this repo).
- For production, ensure your environment variables are set and the Node.js server is restarted after changes.
- For security, do not commit or share your SMTP credentials.

---

## Production Deployment

Order matters for releases with a migration:
1. Back up the database.
2. Run the release's file in `backend/migrations/` on the production database.
3. Merge to `main`. The workflow runs the tests, then deploys.

- The project includes a GitHub Actions workflow for CI/CD.
- The backend and frontend are deployed via FTP to your server.
- Sensitive files like `.env` and `db.json` are excluded from deployment for security.
- After deployment, use your hosting control panel or the workflow's restart step to restart the Node.js app.

---

## Troubleshooting

- **500 errors on /api/auth/login or /api/auth/forgot-password:**
  - Check backend logs for details (e.g., SMTP issues, missing environment variables).
  - Ensure `.env` is present and correct on the server.
- **express-rate-limit X-Forwarded-For error:**
  - The backend sets `app.set('trust proxy', 1);` for compatibility with proxies/cPanel.
- **Email not sending:**
  - Double-check SMTP settings and password.
  - Check spam folder.
  - Review backend logs for Nodemailer errors.
