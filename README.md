# Hospital Resource Finder

A searchable, mobile-first web platform connecting patients and attendants to nearby hospitals and the services they currently offer (**Emergency Department, ICU, Ambulance Services, Blood Bank, Pharmacy**) before leaving home.

Built for the **Community / Societal Project (DSCE Bengaluru, 2025 Scheme)** — aligned with **SDG 3, SDG 9, SDG 11** and **PO5, PO6**.

> **⚠️ Important Safety, Public Data & Privacy Notices**
> - **OFFICIAL PUBLIC SOURCES ONLY**: Seeded hospital, department, and doctor records come strictly from official Bengaluru hospital websites, `bengaluruurban.nic.in`, and OpenStreetMap (`30` hospitals, `147` doctors; see [docs/data_sources.md](docs/data_sources.md)). Unpublished fields (live bed counts, blood stock, missing phones/timings) remain `NULL` and display *"Not listed, please call"*. Top banner states: *"Data collected from official hospital websites on {date}. Timings and availability can change. Call to confirm before travelling."*
> - **NO MEDICAL ADVICE**: Lists facilities and doctor specialties/OPD timings only; displays *"In a life-threatening emergency call 112 or 108 immediately."*
> - **PRESCRIPTION OCR PRIVACY**: Prescription scanning runs **100% inside the browser** using locally bundled `tesseract.js` + `pdfjs-dist` Web Workers (`frontend/public/tesseract/` and `frontend/public/pdfjs/`). Uploaded images/PDFs are **never** uploaded, stored, logged, or cached by the Service Worker (`public/sw.js`), and there is no `prescription_sessions` table. Only user-edited text can optionally be sent to `/api/specialties/detect` for deterministic rule matching.

---

## Prerequisites

- **Node.js 18+** (tested on **Node.js v20.18.0** and **npm 10.8.2**)
- **Python 3.11+** or **`uv`** (only required if regenerating `docs/` via `npm run docs`)
- No paid API keys or cloud logins required (uses OpenStreetMap tiles via Leaflet, local SQLite, and local JWT/bcrypt auth).

> **Windows PATH Note**: If Node.js is installed in a custom folder (e.g. `C:\Users\<user>\node`), prepend it to your PowerShell session before running commands:
> ```powershell
> $env:PATH = "C:\Users\pavan\node;" + $env:PATH
> ```

---

## Quick Start (Acceptance Commands)

From the repository root (`c:\Hospital Resource Finder`):

```bash
npm run install-all     # installs root, backend, and frontend deps (plus copies offline OCR assets)
npm run seed            # creates backend/data/hospitals.db with 30 verified/partial hospitals & 147 doctors
npm run refresh-data    # politely checks official URLs (robots.txt + 2s delay) & prints DB diff summary
npm run dev             # starts backend on :5000 and frontend on :5173
npm test                # runs backend tests (49: 32 API + 17 specialty) and frontend smoke tests (7)
npm run build && npm start   # production build: Express serves frontend/dist on :5000
```

Additional helper commands:

```bash
npm run lint            # ESLint checks across backend and frontend
npm run docs            # generates diagrams, Excel sheets, Word docs, Report, and Presentation
```

---

## Environment Configuration

Copy `.env.example` to `.env` at the repository root if you wish to customize defaults:

```env
PORT=5000
JWT_SECRET=demo-dev-secret-change-in-production-2025
DEFAULT_CITY_LAT=12.9716
DEFAULT_CITY_LNG=77.5946
CORS_ORIGIN=http://localhost:5173
```

If `.env` is absent, the backend logs a startup warning and falls back to safe demo defaults (`PORT=5000`, Bengaluru center `12.9716, 77.5946`).

---

## Default Demo Admin Credentials

> **Security Note:** Change all default passwords and `JWT_SECRET` before any non-demo deployment.

| Role | Email | Password | Assigned Scope |
|---|---|---|---|
| `super_admin` | `admin@demo.local` | `Admin@12345` | All hospitals, doctors, CRUD, review moderation, full audit log |
| `hospital_admin` | `admin.hosp1@demo.local` | `Admin@12345` | Hospital #1 only (`NIMHANS`) |
| `hospital_admin` | `admin.hosp2@demo.local` | `Admin@12345` | Hospital #11 only |
| `hospital_admin` | `admin.hosp3@demo.local` | `Admin@12345` | Hospital #15 only |

---

## Folder Map

```text
.
├── package.json                 # Root scripts (install-all, seed, refresh-data, dev, build, start, test, lint, docs)
├── .env.example                 # Environment template
├── backend/
│   ├── data/                    # verified_hospitals.json, raw_cache/, hospitals.db (gitignored)
│   ├── src/
│   │   ├── config.js            # Env loading with safe defaults
│   │   ├── db.js                # 10-table SQLite schema & indexes (better-sqlite3; no prescription_sessions)
│   │   ├── collector.js         # Polite official URL scraper (robots.txt + 2s delay) & refresh diff
│   │   ├── data/specialtiesData.js # 30 curated specialties with synonyms, keywords & routing medicines
│   │   ├── seed.js              # Seeds 30 verified/partial Bengaluru hospitals, 147 doctors, 53 timings, 30 specialties
│   │   ├── server.js            # Express app, Helmet CSP ('wasm-unsafe-eval'), CORS, rate limiters, SPA static serve
│   │   ├── middleware/          # auth.js, errorHandler.js, rateLimiters.js, validate.js
│   │   ├── routes/              # hospitals, doctors, specialties, reviews, auth, status, admin
│   │   └── utils/               # haversine.js (distance, IST hours/doctor availability), specialtyDetector.js
│   └── tests/                   # api.test.js (32 tests) + specialties.test.js (17 tests)
├── frontend/
│   ├── public/                  # manifest.json, sw.js (bypasses /prescription & /api), tesseract/, pdfjs/
│   ├── src/
│   │   ├── api.js               # Fetch wrapper + localStorage offline fallback cache
│   │   ├── locales/             # en.json, kn.json, hi.json
│   │   ├── components/          # DemoBanner (PUBLIC SOURCES), Navbar, SearchBar, PrescriptionBox, ServiceChips, HospitalCard
│   │   ├── pages/               # Home, Results, DoctorResults, MapView, HospitalProfile, Login, AdminDashboard, About
│   │   ├── utils/prescriptionOcr.js # Offline browser Tesseract.js + PDF.js extraction
│   │   └── styles/              # variables.css (high-contrast & large-text modes), main.css
│   └── tests/components.test.jsx # 7 component & prescription UI smoke tests
├── scripts/                     # Python/Node documentation & diagram generators
└── docs/                        # Academic deliverables (01–15), data_sources.md, diagrams/, screenshots/, api.md
```

---

## REST API Overview

Full specification in [docs/api.md](docs/api.md):
- `GET /api/health`
- `GET /api/hospitals?lat&lng&radius&services=&emergency=&open_now=&open_24x7=&accessibility=&sort=&q=`
- `GET /api/hospitals/:id` & `GET /api/hospitals/:id/doctors`
- `GET /api/doctors?specialty=&hospital_id=&lat&lng&radius=&day=&time=&type=&accessibility=&q=`
- `GET /api/specialties`, `GET /api/specialties/features`, `POST /api/specialties/detect`, `POST /api/specialties/detect-ai`
- `GET / POST /api/hospitals/:id/reviews` & `POST /api/reviews/:id/report`
- `POST /api/auth/login` & `GET /api/admin/me`
- `PUT /api/admin/hospitals/:id`, `PUT /api/admin/hospitals/:id/services`, `PUT /api/admin/hospitals/:id/status`
- `POST / PUT / DELETE /api/admin/hospitals/:id/doctors` (`hospital_admin` / `super_admin`)
- `POST / DELETE /api/admin/hospitals` (`super_admin`)
- `GET /api/admin/reviews/reported`, `PATCH /api/admin/reviews/:id/moderate` (`super_admin`), `GET /api/admin/audit`

---

## Screenshots

| Desktop Home | In-Browser Prescription OCR | Doctor Results |
|---|---|---|
| ![Home Desktop](docs/screenshots/home_desktop.png) | ![Prescription OCR](docs/screenshots/prescription_ocr_desktop.png) | ![Doctor Results](docs/screenshots/doctor_results_desktop.png) |

---

## Troubleshooting

1. **Port `5000` or `5173` already in use**:
   - Set `PORT=5050` in `.env` and update `frontend/vite.config.js` proxy target, or stop the conflicting process:
     ```powershell
     Get-NetTCPConnection -LocalPort 5000 | Select-Object OwningProcess
     ```
2. **Native module rebuild for `better-sqlite3` on Windows**:
   - `backend/package.json` pins `better-sqlite3` `11.8.1`, which ships prebuilt Windows x64 binaries for Node 20.
   - If you switch Node major versions (e.g., Node 22) and `better-sqlite3` fails to load, rebuild it from `backend/`:
     ```bash
     npm --prefix backend rebuild better-sqlite3
     ```
     (Requires Visual Studio Build Tools C++ workload + Python if no prebuild exists for your Node ABI.)
3. **Network `ECONNRESET` during `npm run install-all`**:
   - Retry with fewer concurrent sockets: `npm --prefix frontend install --maxsockets=3 --fetch-retries=5`.
4. **Resetting the verified database**:
   - Re-run `npm run seed` at any time to restore the 30-hospital / 147-doctor SQLite state from `backend/data/verified_hospitals.json`, or run `npm run refresh-data` to politely re-check official sources.
