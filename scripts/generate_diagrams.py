"""Generate architecture, design, and Gantt diagrams (PNG + Mermaid source) for docs/."""

from pathlib import Path
import matplotlib.pyplot as plt
import matplotlib.patches as patches
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch

ROOT = Path(__file__).resolve().parent.parent
DIAG_DIR = ROOT / "docs" / "diagrams"
DOCS_DIR = ROOT / "docs"


def _box(ax, x, y, w, h, title, subtitle="", fc="#EAF2FB", ec="#0F5EA8", lw=1.6, title_size=9.5, sub_size=7.8):
    patch = FancyBboxPatch(
        (x, y), w, h,
        boxstyle="round,pad=0.02,rounding_size=0.02",
        facecolor=fc, edgecolor=ec, linewidth=lw
    )
    ax.add_patch(patch)
    if subtitle:
        ax.text(x + w / 2, y + h * 0.65, title, ha="center", va="center", fontsize=title_size, fontweight="bold", color="#152232")
        ax.text(x + w / 2, y + h * 0.30, subtitle, ha="center", va="center", fontsize=sub_size, color="#374151")
    else:
        ax.text(x + w / 2, y + h / 2, title, ha="center", va="center", fontsize=title_size, fontweight="bold", color="#152232")


def _arrow(ax, x1, y1, x2, y2, label="", color="#1F3A5F", style="->"):
    arr = FancyArrowPatch((x1, y1), (x2, y2), arrowstyle=style, mutation_scale=13, linewidth=1.4, color=color)
    ax.add_patch(arr)
    if label:
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        ax.text(mx, my + 0.015, label, ha="center", va="bottom", fontsize=7.5, color=color,
                bbox=dict(boxstyle="round,pad=0.15", fc="white", ec="none", alpha=0.85))


def _setup_canvas(w=11, h=6.5, title=""):
    fig, ax = plt.subplots(figsize=(w, h), dpi=220)
    ax.set_xlim(0, 1)
    ax.set_ylim(0, 1)
    ax.axis("off")
    fig.patch.set_facecolor("white")
    if title:
        ax.text(0.5, 0.96, title, ha="center", va="top", fontsize=13, fontweight="bold", color="#0F5EA8")
    return fig, ax


def draw_architecture():
    fig, ax = _setup_canvas(11, 6.5, "Hospital Resource Finder - System Architecture")
    _box(ax, 0.04, 0.70, 0.25, 0.17, "Patient / Attendant Browser", "React 18 + Vite SPA\nLeaflet Map | i18n | PWA Cache", fc="#E8F5E9", ec="#166534")
    _box(ax, 0.04, 0.40, 0.25, 0.17, "Hospital / Super Admin", "JWT Authenticated Portal\nStatus, Beds, Audit", fc="#FEF3C7", ec="#B45309")
    _box(ax, 0.38, 0.50, 0.27, 0.30, "Express.js REST API (:5000)", "Helmet + CORS + Rate Limit\nexpress-validator | JWT Auth\nHaversine Geo Filter", fc="#EAF2FB", ec="#0F5EA8")
    _box(ax, 0.72, 0.62, 0.23, 0.18, "SQLite (better-sqlite3)", "backend/data/hospitals.db\nWAL Mode + Geo/Status Indexes", fc="#F3E8FF", ec="#6B21A8")
    _box(ax, 0.72, 0.34, 0.23, 0.17, "OpenStreetMap Tiles", "External Map Tile CDN\nNo API Key Required", fc="#F1F5F9", ec="#475569")
    _box(ax, 0.38, 0.14, 0.27, 0.18, "Static Production Bundle", "frontend/dist served by\nExpress + Service Worker", fc="#E0F2FE", ec="#0369A1")

    _arrow(ax, 0.29, 0.78, 0.38, 0.72, "GET /api/hospitals, POST reviews")
    _arrow(ax, 0.29, 0.48, 0.38, 0.58, "PUT status/services (Bearer JWT)")
    _arrow(ax, 0.65, 0.71, 0.72, 0.71, "SQL Queries")
    _arrow(ax, 0.17, 0.70, 0.72, 0.42, "Map Tiles (HTTPS)")
    _arrow(ax, 0.515, 0.50, 0.515, 0.32, "Serves SPA")
    fig.savefig(DIAG_DIR / "architecture.png", bbox_inches="tight")
    plt.close(fig)

    (DIAG_DIR / "architecture.mmd").write_text(
        """flowchart LR
  User["Patient / Attendant Browser (React 18 + Leaflet + PWA)"] -->|HTTPS /api| API["Express.js REST API (:5000)"]
  Admin["Hospital / Super Admin"] -->|JWT Auth /api/admin| API
  API --> DB[("SQLite hospitals.db")]
  User -->|Tiles| OSM["OpenStreetMap Tile Server"]
  API -->|Production| Dist["frontend/dist SPA"]
""",
        encoding="utf-8",
    )


def draw_use_case():
    fig, ax = _setup_canvas(11, 6.8, "Hospital Resource Finder - Use Case Diagram")
    # System boundary
    boundary = patches.Rectangle((0.26, 0.08), 0.48, 0.80, fill=False, edgecolor="#0F5EA8", linewidth=2, linestyle="--")
    ax.add_patch(boundary)
    ax.text(0.50, 0.85, "Hospital Resource Finder System", ha="center", va="center", fontsize=10.5, fontweight="bold", color="#0F5EA8")

    # Actors
    _box(ax, 0.04, 0.62, 0.16, 0.15, "Patient /\nAttendant", "Public User", fc="#E8F5E9", ec="#166534")
    _box(ax, 0.80, 0.62, 0.16, 0.15, "Hospital\nAdmin", "Assigned Hospital", fc="#FEF3C7", ec="#B45309")
    _box(ax, 0.80, 0.24, 0.16, 0.15, "Super\nAdmin", "System Moderator", fc="#F3E8FF", ec="#6B21A8")

    cases = [
        (0.50, 0.75, "Search Nearby Hospitals (GPS / Area)"),
        (0.50, 0.64, "One-Tap Emergency Filter & Call/Directions"),
        (0.50, 0.53, "Filter by Resources & Accessibility"),
        (0.50, 0.42, "View Map, Profile & Submit Review"),
        (0.50, 0.31, "Update Status, Beds & Blood Stock"),
        (0.50, 0.18, "Manage Hospitals, Moderate Reviews & Audit"),
    ]
    for cx, cy, lbl in cases:
        _box(ax, cx - 0.19, cy - 0.04, 0.38, 0.08, lbl, fc="#EAF2FB", ec="#0F5EA8", title_size=8.6)

    for cy in [0.75, 0.64, 0.53, 0.42]:
        _arrow(ax, 0.20, 0.69, 0.31, cy, style="-")
    _arrow(ax, 0.80, 0.69, 0.69, 0.31, style="-")
    _arrow(ax, 0.80, 0.31, 0.69, 0.31, style="-")
    _arrow(ax, 0.80, 0.31, 0.69, 0.18, style="-")
    fig.savefig(DIAG_DIR / "use_case.png", bbox_inches="tight")
    plt.close(fig)

    (DIAG_DIR / "use_case.mmd").write_text(
        """flowchart LR
  P((Patient / Attendant)) --> UC1[Search Nearby Hospitals]
  P --> UC2[One-Tap Emergency Filter]
  P --> UC3[Filter Resources & Accessibility]
  P --> UC4[View Map, Profile & Post Review]
  HA((Hospital Admin)) --> UC5[Update Status, Beds & Blood Stock]
  SA((Super Admin)) --> UC5
  SA --> UC6[Manage Hospitals & Moderate Reviews]
""",
        encoding="utf-8",
    )


def draw_er_diagram():
    fig, ax = _setup_canvas(12.2, 7.6, "Entity-Relationship (ER) Diagram - SQLite Schema")
    _box(ax, 0.36, 0.64, 0.28, 0.24, "hospitals", "PK id | name, type, area, lat, lng\nphone, open_24x7, status (nullable)\nsource_url, verified_on, data_quality, data_source", fc="#EAF2FB", ec="#0F5EA8", title_size=10, sub_size=7.4)
    _box(ax, 0.03, 0.68, 0.25, 0.19, "services", "PK id | FK hospital_id\ncategory, available, total, free\nsource_url, verified_on, data_quality", fc="#E8F5E9", ec="#166534")
    _box(ax, 0.03, 0.42, 0.25, 0.17, "blood_stock", "PK(hospital_id, blood_group)\nunits (nullable), updated_at\nsource_url, verified_on", fc="#FEE2E2", ec="#C81E1E")
    _box(ax, 0.03, 0.18, 0.25, 0.15, "accessibility", "PK(hospital_id, feature)\navailable (0/1/NULL)", fc="#E0F2FE", ec="#0369A1")
    _box(ax, 0.72, 0.68, 0.25, 0.19, "users", "PK id | email, password_hash\nrole (super/hospital)\nFK hospital_id (nullable)", fc="#FEF3C7", ec="#B45309")
    _box(ax, 0.72, 0.42, 0.25, 0.19, "doctors & doctor_timings", "PK id | FK hospital_id\nname, specialty, qualification\nday_of_week, start_time, end_time", fc="#DCFCE7", ec="#15803D", title_size=9.2, sub_size=7.4)
    _box(ax, 0.36, 0.28, 0.28, 0.20, "reviews", "PK id | FK hospital_id\nFK user_id, device_token\nrating (1-5), comment, reported, hidden", fc="#F3E8FF", ec="#6B21A8")
    _box(ax, 0.72, 0.16, 0.25, 0.18, "audit_log", "PK id | FK user_id\nFK hospital_id, action\ndetails_json, created_at", fc="#F1F5F9", ec="#475569")
    _box(ax, 0.36, 0.06, 0.28, 0.14, "specialties (Catalog, No Patient Rx)", "PK id | name (30 seeded)\nsynonyms_json, keywords_json", fc="#FEF9C3", ec="#A16207", title_size=9.0, sub_size=7.4)

    _arrow(ax, 0.36, 0.77, 0.28, 0.77, "1:N")
    _arrow(ax, 0.36, 0.70, 0.28, 0.50, "1:N")
    _arrow(ax, 0.36, 0.65, 0.28, 0.25, "1:N")
    _arrow(ax, 0.64, 0.77, 0.72, 0.77, "1:N")
    _arrow(ax, 0.64, 0.68, 0.72, 0.52, "1:N")
    _arrow(ax, 0.50, 0.64, 0.50, 0.48, "1:N")
    _arrow(ax, 0.84, 0.68, 0.84, 0.34, "1:N")
    _arrow(ax, 0.64, 0.64, 0.72, 0.27, "1:N")
    fig.savefig(DIAG_DIR / "er_diagram.png", bbox_inches="tight")
    plt.close(fig)

    (DIAG_DIR / "er_diagram.mmd").write_text(
        """erDiagram
  HOSPITALS ||--o{ SERVICES : offers
  HOSPITALS ||--o{ BLOOD_STOCK : stores
  HOSPITALS ||--o{ ACCESSIBILITY : supports
  HOSPITALS ||--o{ DOCTORS : employs
  DOCTORS ||--o{ DOCTOR_TIMINGS : holds_opd_slot
  HOSPITALS ||--o{ REVIEWS : receives
  HOSPITALS ||--o{ USERS : managed_by
  USERS ||--o{ AUDIT_LOG : records
  HOSPITALS ||--o{ AUDIT_LOG : audited_for
  SPECIALTIES {
    int id PK
    string name
    string synonyms_json
    string keywords_json
  }
""",
        encoding="utf-8",
    )


def draw_dfd_level0():
    fig, ax = _setup_canvas(11, 5.5, "Data Flow Diagram - Level 0 (Context Diagram)")
    _box(ax, 0.05, 0.40, 0.21, 0.20, "Patient / Attendant", "External Entity", fc="#E8F5E9", ec="#166534")
    _box(ax, 0.38, 0.36, 0.24, 0.28, "0.0\nHospital Resource\nFinder Platform", "Core System", fc="#EAF2FB", ec="#0F5EA8", lw=2.2)
    _box(ax, 0.74, 0.56, 0.21, 0.18, "Hospital / Super\nAdmin", "External Entity", fc="#FEF3C7", ec="#B45309")
    _box(ax, 0.74, 0.20, 0.21, 0.18, "OpenStreetMap\nTile Service", "External Entity", fc="#F1F5F9", ec="#475569")

    _arrow(ax, 0.26, 0.54, 0.38, 0.54, "Location, Filters, Reviews")
    _arrow(ax, 0.38, 0.44, 0.26, 0.44, "Ranked Hospitals, Status, Map")
    _arrow(ax, 0.74, 0.65, 0.62, 0.56, "Login, Status & Bed Updates")
    _arrow(ax, 0.62, 0.49, 0.74, 0.60, "Dashboard & Audit Trail")
    _arrow(ax, 0.62, 0.40, 0.74, 0.30, "Tile Requests / Map Render")
    fig.savefig(DIAG_DIR / "dfd_level0.png", bbox_inches="tight")
    plt.close(fig)

    (DIAG_DIR / "dfd_level0.mmd").write_text(
        """flowchart LR
  Patient[Patient / Attendant] -->|Search Query & Reviews| System((0.0 Hospital Resource Finder))
  System -->|Ranked Hospitals & Status| Patient
  Admin[Hospital / Super Admin] -->|Updates & Moderation| System
  System -->|Audit & Dashboard| Admin
  System <-->|Map Tiles| OSM[OpenStreetMap]
""",
        encoding="utf-8",
    )


def draw_dfd_level1():
    fig, ax = _setup_canvas(12.0, 7.2, "Data Flow Diagram - Level 1 (Hospital Search & Client-Side Prescription OCR)")
    _box(ax, 0.03, 0.72, 0.18, 0.15, "Patient / User", "Location, Filters\nor Local Rx File", fc="#E8F5E9", ec="#166534")
    _box(ax, 0.03, 0.16, 0.18, 0.15, "Hospital Admin", "JWT Auth + Updates", fc="#FEF3C7", ec="#B45309")

    _box(ax, 0.29, 0.74, 0.24, 0.14, "1.0 Geo, Resource\n& Doctor Search", fc="#EAF2FB", ec="#0F5EA8")
    _box(ax, 0.29, 0.53, 0.24, 0.14, "2.0 Browser OCR &\nPOST /specialties/detect", fc="#DCFCE7", ec="#15803D")
    _box(ax, 0.29, 0.34, 0.24, 0.13, "3.0 Review &\nModeration Handler", fc="#EAF2FB", ec="#0F5EA8")
    _box(ax, 0.29, 0.15, 0.24, 0.13, "4.0 Auth, Admin &\nDoctor CRUD", fc="#EAF2FB", ec="#0F5EA8")

    _box(ax, 0.66, 0.74, 0.28, 0.14, "D1: hospitals, services,\ndoctors & doctor_timings", fc="#F3E8FF", ec="#6B21A8")
    _box(ax, 0.66, 0.53, 0.28, 0.14, "D2: specialties (30)\n[NO Rx file/text stored]", fc="#FEF9C3", ec="#A16207")
    _box(ax, 0.66, 0.34, 0.28, 0.13, "D3: reviews", fc="#F3E8FF", ec="#6B21A8")
    _box(ax, 0.66, 0.15, 0.28, 0.13, "D4: users & audit_log", fc="#F3E8FF", ec="#6B21A8")

    _arrow(ax, 0.21, 0.82, 0.29, 0.82, "lat/lng, specialty")
    _arrow(ax, 0.29, 0.76, 0.21, 0.76, "ranked list")
    _arrow(ax, 0.12, 0.72, 0.29, 0.60, "edited text ONLY")
    _arrow(ax, 0.21, 0.74, 0.29, 0.41, "review")
    _arrow(ax, 0.21, 0.22, 0.29, 0.22, "JWT + status/docs")
    _arrow(ax, 0.53, 0.81, 0.66, 0.81, "Read")
    _arrow(ax, 0.53, 0.60, 0.66, 0.60, "Lookup")
    _arrow(ax, 0.53, 0.40, 0.66, 0.40, "Insert/Flag")
    _arrow(ax, 0.53, 0.21, 0.66, 0.21, "Verify/Log")
    _arrow(ax, 0.53, 0.27, 0.66, 0.74, "Update D1")
    fig.savefig(DIAG_DIR / "dfd_level1.png", bbox_inches="tight")
    plt.close(fig)

    (DIAG_DIR / "dfd_level1.mmd").write_text(
        """flowchart LR
  U[Patient Browser - Local Tesseract OCR] -->|lat/lng & filters| P1((1.0 Search Hospitals & Doctors))
  U -->|Edited text ONLY - no file| P2((2.0 Rule-Based Specialty Detector))
  U -->|rating & comment| P3((3.0 Reviews))
  A[Admin] -->|JWT + status/doctors| P4((4.0 Auth & Admin CRUD))
  P1 <--> D1[(D1 Hospitals/Doctors)]
  P2 <--> D2[(D2 Specialties - No Rx Stored)]
  P3 <--> D3[(D3 Reviews)]
  P4 --> D1
  P4 <--> D4[(D4 Users/Audit)]
""",
        encoding="utf-8",
    )


def draw_user_flow():
    fig, ax = _setup_canvas(11.8, 6.4, "Dual-Entry User Flow: Resource Search & Local Prescription Scanner")
    _box(ax, 0.03, 0.68, 0.20, 0.20, "Path A: Location Search", "GPS / Bengaluru Preset\nSelect 5 Resources\nor One-Tap Emergency", fc="#EAF2FB", ec="#0F5EA8")
    _box(ax, 0.28, 0.68, 0.21, 0.20, "Ranked Hospitals & Map", "30s Auto-Refresh\nOSM Pins + Verified Sources\n'Not listed, please call'", fc="#E8F5E9", ec="#166534")

    _box(ax, 0.03, 0.36, 0.24, 0.20, "Path B: Upload or Type Rx", "Single Home Box (JPG/PNG/PDF\nor Typed Text) -> Local OCR\n+ Detect Immediately (Zero Stored)", fc="#FEF3C7", ec="#B45309")
    _box(ax, 0.32, 0.36, 0.36, 0.20, "Direct Doctor Results (/doctors)", "Chip: Detected: Specialty (why?) [Change]\nCollapsible Extracted Text | Auto 25km Fallback\nOPD Timings, Available Now, Call & Directions", fc="#DCFCE7", ec="#15803D")

    _box(ax, 0.74, 0.52, 0.22, 0.22, "Action Before Travel", "Call Desk (tel:)\nOSM/Google Directions\nFull Profile & Doctors", fc="#FEE2E2", ec="#C81E1E")
    _box(ax, 0.22, 0.10, 0.56, 0.16, "Accessibility, Safety & Privacy Guardrails", "7 Accessibility Filters | High Contrast | Large Text | EN/KN/HI | Offline Cache | Call 112 / 108 Notice", fc="#F1F5F9", ec="#475569")

    _arrow(ax, 0.23, 0.78, 0.28, 0.78)
    _arrow(ax, 0.49, 0.78, 0.74, 0.66)
    _arrow(ax, 0.27, 0.46, 0.32, 0.46)
    _arrow(ax, 0.68, 0.46, 0.74, 0.58)
    _arrow(ax, 0.50, 0.26, 0.50, 0.36, "Applies to Both Flows", style="<->")
    fig.savefig(DIAG_DIR / "user_flow.png", bbox_inches="tight")
    plt.close(fig)

    (DIAG_DIR / "user_flow.mmd").write_text(
        """flowchart LR
  H[Home] --> A1[Path A: Location + 5 Resources / Emergency]
  H --> B1[Path B: Upload or Type Prescription -> Local OCR & Detect]
  A1 --> R1[Ranked Hospitals + Map View]
  B1 --> D1[Doctors & OPD Timings /doctors + Detected Chip & Collapsible Text]
  R1 --> P[Hospital Profile, Call Desk & Directions]
  D1 --> P
""",
        encoding="utf-8",
    )


def draw_sequence():
    fig, ax = _setup_canvas(11, 6.8, "Sequence Diagram - Search & Live Admin Status Reflection")
    lifelines = [
        (0.12, "Patient Browser"),
        (0.38, "Express API"),
        (0.64, "SQLite DB"),
        (0.88, "Hospital Admin"),
    ]
    for lx, name in lifelines:
        _box(ax, lx - 0.09, 0.82, 0.18, 0.08, name, fc="#EAF2FB", ec="#0F5EA8", title_size=9)
        ax.plot([lx, lx], [0.10, 0.82], linestyle="--", color="#64748B", linewidth=1.2)

    steps = [
        (0.12, 0.38, 0.74, "1. GET /api/hospitals?lat=...&emergency=true"),
        (0.38, 0.64, 0.66, "2. Query bounding box + services + status"),
        (0.64, 0.38, 0.58, "3. Hospital rows + counts"),
        (0.38, 0.12, 0.50, "4. JSON sorted by Haversine distance (<300 ms)"),
        (0.88, 0.38, 0.40, "5. PUT /api/admin/hospitals/:id/status (JWT)"),
        (0.38, 0.64, 0.32, "6. UPDATE hospitals + INSERT audit_log"),
        (0.38, 0.88, 0.24, "7. 200 OK (updated status_updated_at)"),
        (0.12, 0.38, 0.15, "8. 30s poll fetches latest status & badge"),
    ]
    for x1, x2, y, lbl in steps:
        _arrow(ax, x1, y, x2, y, lbl)

    fig.savefig(DIAG_DIR / "sequence_diagram.png", bbox_inches="tight")
    plt.close(fig)

    (DIAG_DIR / "sequence_diagram.mmd").write_text(
        """sequenceDiagram
  participant P as Patient Browser
  participant A as Express API
  participant D as SQLite DB
  participant H as Hospital Admin
  P->>A: GET /api/hospitals?lat=...&emergency=true
  A->>D: Query bounding box + services
  D-->>A: Matching rows
  A-->>P: Sorted JSON results
  H->>A: PUT /api/admin/hospitals/:id/status (JWT)
  A->>D: UPDATE hospitals & INSERT audit_log
  A-->>H: 200 OK
  P->>A: 30s Polling Refresh
  A-->>P: Updated status badge
""",
        encoding="utf-8",
    )


def draw_gantt():
    tasks = [
        ("W1: Course Plan, Ethics & Rubric Alignment", 1, 1, "#0F5EA8"),
        ("W2: Community Problem ID & Topic Justification", 2, 1, "#0F5EA8"),
        ("W3: Preliminary Survey Kit & Field Instruments", 3, 1, "#0F5EA8"),
        ("W4: Problem Statement, SMART Objectives & Scope", 4, 1, "#0F5EA8"),
        ("W5: Literature & Baseline Comparison Study", 5, 1, "#1D4ED8"),
        ("W6: Work Plan, Risk Register & Gantt Baseline", 6, 1, "#1D4ED8"),
        ("W7: Feasibility & Solution Alternatives Matrix", 7, 1, "#1D4ED8"),
        ("W8: System Design (ER, DFD, Architecture, Flow)", 8, 1, "#166534"),
        ("W9: Technical Analysis & 500-Hospital Benchmarks", 9, 1, "#166534"),
        ("W10: Full-Stack App Implementation (Phases 1-3)", 10, 1, "#166534"),
        ("W11: Automated Testing, E2E & Refinement Log", 11, 1, "#B45309"),
        ("W12: Implementation & Pilot Demonstration Plan", 12, 1, "#B45309"),
        ("W13: Draft Project Report & Impact Analysis", 13, 1, "#6B21A8"),
        ("W14: Final Presentation Deck & Viva Preparation", 14, 1, "#6B21A8"),
        ("W15: CIE Score Sheet, Audit & Final Submission", 15, 1, "#C81E1E"),
    ]
    fig, ax = plt.subplots(figsize=(11, 6.2), dpi=220)
    y_pos = list(range(len(tasks)))[::-1]
    for idx, (label, start, dur, color) in enumerate(tasks):
        y = y_pos[idx]
        ax.barh(y, dur, left=start - 0.5, height=0.62, color=color, edgecolor="#1E293B", linewidth=0.6)
        ax.text(start + 0.6, y, f"Week {start}", va="center", ha="left", fontsize=7.5, color="#1E293B", fontweight="bold")

    ax.set_yticks(y_pos)
    ax.set_yticklabels([t[0] for t in tasks], fontsize=8.5)
    ax.set_xticks(range(1, 16))
    ax.set_xticklabels([f"W{w}" for w in range(1, 16)], fontsize=8.5)
    ax.set_xlim(0.3, 16.4)
    ax.grid(axis="x", linestyle="--", alpha=0.4)
    ax.set_title("15-Week TLP Work Plan Gantt Chart - Hospital Resource Finder", fontsize=12, fontweight="bold", color="#0F5EA8", pad=12)
    plt.tight_layout()
    fig.savefig(DOCS_DIR / "gantt.png", bbox_inches="tight")
    plt.close(fig)


def generate_all():
    DIAG_DIR.mkdir(parents=True, exist_ok=True)
    draw_architecture()
    draw_use_case()
    draw_er_diagram()
    draw_dfd_level0()
    draw_dfd_level1()
    draw_user_flow()
    draw_sequence()
    draw_gantt()
    print("[DIAGRAMS] Generated 7 diagrams + gantt.png")


if __name__ == "__main__":
    generate_all()
