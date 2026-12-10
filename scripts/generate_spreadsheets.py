"""Generate all Excel (.xlsx) academic deliverables with live formulas and validations."""

import json
import os
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.drawing.image import Image as XLImage

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"

HEADER_FILL = PatternFill("solid", fgColor="0F5EA8")
SUB_FILL = PatternFill("solid", fgColor="EAF2FB")
WARN_FILL = PatternFill("solid", fgColor="FEF3C7")
PASS_FILL = PatternFill("solid", fgColor="DCFCE7")
ALT_FILL = PatternFill("solid", fgColor="F6F8FB")
HEADER_FONT = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
BOLD_FONT = Font(name="Calibri", size=11, bold=True, color="152232")
TITLE_FONT = Font(name="Calibri", size=14, bold=True, color="0F5EA8")
THIN_BORDER = Border(
    left=Side(style="thin", color="CBD5E1"),
    right=Side(style="thin", color="CBD5E1"),
    top=Side(style="thin", color="CBD5E1"),
    bottom=Side(style="thin", color="CBD5E1"),
)


def _style_header(ws, row_idx, cols):
    for c in range(1, cols + 1):
        cell = ws.cell(row=row_idx, column=c)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = THIN_BORDER


def _style_data_rows(ws, start_row, end_row, cols):
    for r in range(start_row, end_row + 1):
        for c in range(1, cols + 1):
            cell = ws.cell(row=r, column=c)
            cell.border = THIN_BORDER
            cell.alignment = Alignment(vertical="center", wrap_text=True)
            if r % 2 == 0:
                cell.fill = ALT_FILL


def _autosize(ws, max_w=46):
    for col_idx, col in enumerate(ws.columns, start=1):
        letter = get_column_letter(col_idx)
        longest = 10
        for cell in col:
            if cell.row <= 2 and ws.merged_cells.ranges:
                continue
            val = str(cell.value or "")
            if val.startswith("="):
                val = "FormulaOutput"
            longest = max(longest, min(len(val) + 4, max_w))
        ws.column_dimensions[letter].width = longest


def build_attendance_sheet():
    wb = Workbook()
    ws = wb.active
    ws.title = "Field_Visit_Attendance"
    ws["A1"] = "DSCE Bengaluru - Community / Societal Project (2025 Scheme) | Stakeholder & Field Session Attendance Sheet"
    ws["A1"].font = TITLE_FONT
    ws.merge_cells("A1:G1")
    ws["A2"] = "Project: Hospital Resource Finder | Note: Fill during real hospital/community visits only. Do not fabricate entries."
    ws.merge_cells("A2:G2")

    headers = ["Sl. No.", "Date [FILL]", "Participant / Stakeholder Name [FILL]", "Role (Patient/Attendant/Staff/Driver)", "Locality / Facility", "Session Type (Survey/Interview/Demo)", "Signature / Consent Confirmed"]
    ws.append(headers)
    _style_header(ws, 3, len(headers))

    for i in range(1, 21):
        ws.append([i, "[FILL]", "[FILL]", "[FILL]", "[FILL]", "[FILL]", "[FILL]"])
    _style_data_rows(ws, 4, 23, len(headers))
    _autosize(ws, 34)
    wb.save(DOCS / "02_survey_and_field_instruments" / "attendance_sheet.xlsx")


def build_work_plan_gantt():
    wb = Workbook()
    ws = wb.active
    ws.title = "Work_Plan_15_Weeks"
    ws["A1"] = "Hospital Resource Finder - 15-Week TLP Work Plan (No Named Members)"
    ws["A1"].font = TITLE_FONT
    ws.merge_cells("A1:F1")

    headers = ["Week", "Phase", "Planned Activity", "Primary Deliverable", "Role Assignment (Functional)", "Completion Status"]
    ws.append(headers)
    _style_header(ws, 2, len(headers))

    rows = [
        (1, "Initiation", "Review course plan, ethics, conduct guidelines, and CIE rubric", "01_course_plan_and_rubric_summary.docx", "All functional roles", "Completed (Doc Ready)"),
        (2, "Problem Discovery", "Community problem identification & topic selection justification", "03_problem_statement_and_objectives.docx", "Research & Documentation", "Completed (Doc Ready)"),
        (3, "Field Prep", "Prepare questionnaire, interview guide, consent note, attendance & CSV analyzer", "02_survey_and_field_instruments/*", "Field & Analysis", "Instruments Ready ([FILL] Field Data)"),
        (4, "Definition", "Formalize problem statement, SMART objectives, assumptions & scope", "03_problem_statement_and_objectives.docx", "Analysis & Architecture", "Completed (Doc Ready)"),
        (5, "Baseline Study", "Compare Google Maps, govt dashboards, hospital sites, 108/112 & aggregators", "04_baseline_analysis.docx", "Research Lead", "Completed (Verify Claims)"),
        (6, "Planning", "Finalize 15-week WBS, Gantt chart, and technical/field risk register", "05_work_plan_gantt.xlsx, gantt.png", "Coordination", "Completed"),
        (7, "Feasibility", "Evaluate technical, economic, operational, social feasibility & 3 alternatives", "06_solution_alternatives.docx", "Architecture & Analysis", "Completed"),
        (8, "System Design", "Produce architecture, use case, ER, DFD 0/1, user flow, sequence diagrams", "07_concept_note_and_design.docx, diagrams/*", "System Design", "Completed"),
        (9, "Technical Analysis", "Measure 500-hospital SQLite latency, sizing & seed service coverage", "08_technical_analysis.xlsx", "Backend & Perf", "Completed (Real Benchmarks)"),
        (10, "Implementation", "Build Express + SQLite backend & React + Leaflet + PWA frontend (Phases 1-3)", "backend/, frontend/", "Full-Stack Engineering", "Completed & Running"),
        (11, "Verification", "Execute Vitest API/UI suites, Playwright E2E screenshots & UAT template", "09_test_plan_and_results.docx, screenshots/*", "QA & Testing", "Automated Done ([FILL] Real UAT)"),
        (12, "Pilot Plan", "Prepare hospital front-desk pilot, consent & free hosting deployment guide", "10_implementation_and_demonstration_plan.docx", "Deployment & Outreach", "Plan Ready ([FILL] Pilot)"),
        (13, "Reporting", "Assemble 40-60 page Project Report with Impact & Sustainability chapter", "12_Project_Report.docx", "Technical Writing", "Draft Ready ([FILL] Field Data)"),
        (14, "Presentation", "Prepare 15-slide presentation with speaker notes & 40-question viva bank", "13_Final_Presentation.pptx, 14_viva_question_bank.docx", "Presentation & Viva", "Completed"),
        (15, "Evaluation", "Finalize CIE score sheet, peer evaluation & rubric self-audit", "15_CIE_score_sheet.xlsx, rubric_self_audit.md", "Coordination & Review", "Template Ready"),
    ]
    for r in rows:
        ws.append(list(r))
    _style_data_rows(ws, 3, 17, len(headers))
    _autosize(ws, 44)

    # Risk Register
    ws2 = wb.create_sheet("Risk_Register")
    ws2["A1"] = "Project Risk Register"
    ws2["A1"].font = TITLE_FONT
    r_headers = ["Risk ID", "Category", "Risk Description", "Likelihood", "Impact", "Mitigation Strategy"]
    ws2.append(r_headers)
    _style_header(ws2, 2, len(r_headers))
    risks = [
        ("R-01", "Data Freshness", "Hospital staff forget to update bed/ICU status, showing stale counts", "High", "High", "Display 'Updated X min ago' and prominent >6h stale warning banner; advise phone verification"),
        ("R-02", "Connectivity / GPS", "Browser geolocation denied or low mobile network in transit", "Medium", "High", "Graceful fallback to Bengaluru center/area presets + Service Worker/localStorage offline cache"),
        ("R-03", "Misuse / Fake Reviews", "Spam or abusive reviews distort hospital ratings", "Medium", "Medium", "1 review/device/hospital/day rule, profanity/HTML filter, report button & super-admin moderation"),
        ("R-04", "Security", "Unauthorized admin attempts to edit another hospital's availability", "Low", "High", "JWT role + hospital_id ownership middleware, bcrypt hashes, helmet, rate-limiting & audit_log"),
        ("R-05", "Field Access", "Limited availability of hospital front-desk staff during survey weeks", "Medium", "Medium", "Carry signed consent note, short 5-minute structured interview guide, and pre-booked slots"),
    ]
    for rk in risks:
        ws2.append(list(rk))
    _style_data_rows(ws2, 3, 7, len(r_headers))
    _autosize(ws2, 46)

    # Gantt Visual Grid
    ws3 = wb.create_sheet("Gantt_Matrix")
    ws3["A1"] = "15-Week Visual Gantt Matrix"
    ws3["A1"].font = TITLE_FONT
    g_headers = ["Week / Task"] + [f"W{w}" for w in range(1, 16)]
    ws3.append(g_headers)
    _style_header(ws3, 2, len(g_headers))
    bar_fill = PatternFill("solid", fgColor="0F5EA8")
    for idx, r in enumerate(rows, start=3):
        ws3.cell(row=idx, column=1, value=f"W{r[0]}: {r[2][:42]}").border = THIN_BORDER
        for w in range(1, 16):
            cell = ws3.cell(row=idx, column=w + 1, value="■" if w == r[0] else "")
            cell.border = THIN_BORDER
            cell.alignment = Alignment(horizontal="center", vertical="center")
            if w == r[0]:
                cell.fill = bar_fill
                cell.font = Font(color="FFFFFF", bold=True)
    ws3.column_dimensions["A"].width = 44
    for w in range(2, 17):
        ws3.column_dimensions[ws3.cell(row=2, column=w).column_letter].width = 5
    gantt_png = DOCS / "gantt.png"
    if gantt_png.exists():
        img = XLImage(str(gantt_png))
        img.width = 760
        img.height = 420
        ws3.add_image(img, "A20")

    wb.save(DOCS / "05_work_plan_gantt.xlsx")


def build_technical_analysis():
    bench_file = Path(os.environ.get("TEMP", "")) / "hrf-e2e" / "bench_results.json"
    if bench_file.exists():
        data = json.loads(bench_file.read_text(encoding="utf-8"))
    else:
        data = {"seedStats": {}, "benchmarks500Hospitals": []}

    wb = Workbook()
    # Sheet 1: Distance Computation
    ws1 = wb.active
    ws1.title = "Distance_Computation"
    ws1["A1"] = "Technical Analysis: Haversine Distance & Bounding-Box Pre-Filter"
    ws1["A1"].font = TITLE_FONT
    ws1.merge_cells("A1:E1")
    d_headers = ["Parameter / Step", "Formula / Value", "Units", "Description", "Implementation Reference"]
    ws1.append(d_headers)
    _style_header(ws1, 2, len(d_headers))
    dist_rows = [
        ("Earth Mean Radius (R)", 6371, "km", "Standard spherical Earth radius used in Haversine calculation", "backend/src/utils/haversine.js"),
        ("Latitude Bounding Delta", "=C4/110.574", "degrees", "SQL bounding-box pre-filter before exact trigonometric distance", "backend/src/routes/hospitals.js"),
        ("Default Search Radius", 25, "km", "Default query radius around origin", "backend/src/routes/hospitals.js"),
        ("Default Origin Lat (Bengaluru)", 12.9716, "deg N", "Fallback when browser geolocation is denied", "backend/src/config.js"),
        ("Default Origin Lng (Bengaluru)", 77.5946, "deg E", "Fallback when browser geolocation is denied", "backend/src/config.js"),
    ]
    for r in dist_rows:
        ws1.append(list(r))
    _style_data_rows(ws1, 3, 7, len(d_headers))
    _autosize(ws1, 44)

    # Sheet 2: Real 500-Hospital Benchmark
    ws2 = wb.create_sheet("Query_Performance_500Hosp")
    ws2["A1"] = "Measured Query Latency Across 500 Hospitals (SQLite WAL + Express + Supertest, 20 runs each)"
    ws2["A1"].font = TITLE_FONT
    ws2.merge_cells("A1:H1")
    b_headers = ["Query Scenario", "Rows Returned", "Min (ms)", "Avg (ms)", "P95 (ms)", "Max (ms)", "Target (<300 ms)", "Status"]
    ws2.append(b_headers)
    _style_header(ws2, 2, len(b_headers))

    benches = data.get("benchmarks500Hospitals", [])
    for idx, b in enumerate(benches, start=3):
        ws2.append([
            b["scenario"],
            b["returned_rows"],
            b["min_ms"],
            b["avg_ms"],
            b["p95_ms"],
            b["max_ms"],
            300,
            f'=IF(E{idx}<G{idx},"PASS","FAIL")',
        ])
    if benches:
        end_r = 2 + len(benches)
        _style_data_rows(ws2, 3, end_r, len(b_headers))
        avg_row = end_r + 1
        ws2.cell(row=avg_row, column=1, value="Overall Mean P95 Across Scenarios").font = BOLD_FONT
        ws2.cell(row=avg_row, column=5, value=f"=AVERAGE(E3:E{end_r})").font = BOLD_FONT
    _autosize(ws2, 40)

    # Sheet 3: Sizing & Capacity
    ws3 = wb.create_sheet("Sizing_and_Capacity")
    ws3["A1"] = "Database Growth & API Capacity Estimates"
    ws3["A1"].font = TITLE_FONT
    s_headers = ["Table / Entity", "Rows per Hospital", "Est. Bytes/Row", "500 Hospitals (KB)", "5,000 Hospitals (KB)"]
    ws3.append(s_headers)
    _style_header(ws3, 2, len(s_headers))
    sizing = [
        ("hospitals", 1, 520),
        ("services", 5, 190),
        ("doctors (avg 5/hosp)", 5, 240),
        ("doctor_timings (avg 10/hosp)", 10, 140),
        ("blood_stock", 8, 96),
        ("accessibility", 7, 48),
        ("reviews (est. 10/hosp)", 10, 220),
        ("audit_log (est. 20/hosp)", 20, 180),
    ]
    for idx, (tbl, rph, bpr) in enumerate(sizing, start=3):
        ws3.append([tbl, rph, bpr, f"=ROUND((B{idx}*C{idx}*500)/1024,2)", f"=ROUND((B{idx}*C{idx}*5000)/1024,2)"])
    tot_r = 3 + len(sizing)
    ws3.append(["Total Estimated Data Payload (KB)", "", "", f"=SUM(D3:D{tot_r-1})", f"=SUM(E3:E{tot_r-1})"])
    ws3.cell(row=tot_r, column=1).font = BOLD_FONT
    ws3.cell(row=tot_r, column=4).font = BOLD_FONT
    ws3.cell(row=tot_r, column=5).font = BOLD_FONT
    _style_data_rows(ws3, 3, tot_r, len(s_headers))
    _autosize(ws3, 36)

    # Sheet 4: Verified Dataset Coverage
    ws4 = wb.create_sheet("Seed_Service_Coverage")
    ws4["A1"] = "Verified Official Dataset Coverage (30 Bengaluru Hospitals & 147 Doctors)"
    ws4["A1"].font = TITLE_FONT
    c_headers = ["Dimension", "Category / Feature", "Count", "Total Hospitals", "Coverage (%)"]
    ws4.append(c_headers)
    _style_header(ws4, 2, len(c_headers))

    stats = data.get("seedStats", {})
    total_h = stats.get("totalHospitals", 30)
    cov_rows = []
    for k, v in stats.get("typeCounts", {}).items():
        cov_rows.append(("Hospital Type", k, v))
    for k, v in stats.get("qualityCounts", {}).items():
        cov_rows.append(("Verification Quality", k, v))
    for k, v in stats.get("serviceCoverage", {}).items():
        cov_rows.append(("Confirmed Service on Official Site", k, v))
    cov_rows.append(("Listed Doctors Total", "doctors", stats.get("totalDoctors", 147)))
    cov_rows.append(("Listed OPD Timing Slots", "doctor_timings", stats.get("totalTimingSlots", 53)))
    cov_rows.append(("Curated Specialty Catalog", "specialties", stats.get("totalSpecialties", 30)))

    for idx, (dim, cat, cnt) in enumerate(cov_rows, start=3):
        ws4.append([dim, cat, cnt, total_h, f"=ROUND((C{idx}/D{idx})*100,1)"])
    if cov_rows:
        _style_data_rows(ws4, 3, 2 + len(cov_rows), len(c_headers))
    _autosize(ws4, 36)

    wb.save(DOCS / "08_technical_analysis.xlsx")


def build_daily_work_log():
    wb = Workbook()
    ws = wb.active
    ws.title = "Daily_Work_Log"
    ws["A1"] = "Hospital Resource Finder - Daily Work Log / Field Diary (10 Marks)"
    ws["A1"].font = TITLE_FONT
    ws.merge_cells("A1:G1")
    ws["A2"] = "IMPORTANT: Date, Hours, and Outcome columns are intentionally blank. Record real entries chronologically; never back-fill dates."
    ws["A2"].fill = WARN_FILL
    ws.merge_cells("A2:G2")

    headers = ["Date", "Week", "Planned Activity (15-Week TLP)", "Hours", "Evidence link/filename", "Outcome", "Remarks"]
    ws.append(headers)
    _style_header(ws, 3, len(headers))

    activities = [
        (1, "Attend orientation; review Community/Societal Project rubric & ethics"),
        (2, "Identify urban healthcare access gap; draft topic selection justification"),
        (3, "Finalize questionnaire, interview guide, consent note & conduct pilot survey"),
        (3, "Conduct stakeholder interviews (hospital front-desk / ambulance drivers)"),
        (4, "Analyze initial field inputs; lock problem statement, SMART objectives & scope"),
        (5, "Benchmark Google Maps, 108/112 helplines, govt & private hospital listings"),
        (6, "Prepare 15-week work plan, Gantt chart, and risk mitigation register"),
        (7, "Evaluate technical/economic/social feasibility and 3 solution alternatives"),
        (8, "Design system architecture, ER schema, DFD 0/1, user flow & sequence diagrams"),
        (9, "Benchmark Haversine geo-queries on 500 hospitals & compute DB sizing"),
        (10, "Develop backend Express + SQLite API and collect 30 official Bengaluru hospitals & 147 doctors"),
        (10, "Develop React + Vite frontend (3-step flow, Leaflet map, browser Tesseract OCR, doctors UI)"),
        (11, "Execute automated Vitest & Playwright E2E tests; conduct real UAT sessions"),
        (12, "Conduct field pilot / awareness demonstration & collect signed attendance/feedback"),
        (13, "Compile Project Report chapters, embed diagrams/screenshots & check citations"),
        (14, "Prepare Final Presentation deck and practice 40-question viva bank"),
        (15, "Perform final rubric self-audit, update CIE score sheet & submit deliverables"),
    ]
    for wk, act in activities:
        ws.append(["", f"Week {wk}", act, "", "", "", "[FILL during execution]"])
    _style_data_rows(ws, 4, 3 + len(activities), len(headers))
    _autosize(ws, 46)

    # Sheet 2: How to maintain the log
    ws2 = wb.create_sheet("How_To_Maintain_Log")
    ws2["A1"] = "One-Page Guide: How to Maintain the Field Diary / Work Log"
    ws2["A1"].font = TITLE_FONT
    guide_lines = [
        ("1. Purpose (10 CIE Marks)", "Demonstrates consistent weekly progress, authentic field engagement, and ethical documentation."),
        ("2. Chronological Entry Rule", "Enter the actual calendar Date and Hours on the day work happens. Never back-fill or invent dates."),
        ("3. Specific Outcomes", "Record concrete outputs (e.g., 'Collected 18 survey forms at Jayanagar; 14/18 reported emergency search delays')."),
        ("4. Evidence Linking", "Reference exact filenames in docs/ (e.g., survey_responses.csv, attendance_sheet.xlsx, pilot_photo_01.jpg)."),
        ("5. Weekly Review", "Keep cumulative hours realistic and verify alignment with the 15-week TLP milestones."),
    ]
    ws2.append(["Guideline", "Instructions"])
    _style_header(ws2, 2, 2)
    for g in guide_lines:
        ws2.append(list(g))
    _style_data_rows(ws2, 3, 7, 2)
    _autosize(ws2, 72)

    wb.save(DOCS / "11_daily_work_log.xlsx")


def build_cie_score_sheet():
    wb = Workbook()
    ws = wb.active
    ws.title = "CIE_Score_Sheet"
    ws["A1"] = "DSCE Bengaluru - Community / Societal Project (2025 Scheme) | CIE Evaluation Sheet (100 Marks)"
    ws["A1"].font = TITLE_FONT
    ws.merge_cells("A1:F1")
    ws["A2"] = "Project Title: Hospital Resource Finder | Pass Criterion: >= 50 / 100 | Note: No team member or guide names recorded."
    ws.merge_cells("A2:F2")

    headers = ["Sl. No.", "CIE Rubric Criterion", "Max Marks", "Awarded Marks", "Percentage (%)", "Evaluator Comments"]
    ws.append(headers)
    _style_header(ws, 3, len(headers))

    criteria = [
        (1, "Problem Definition and Need Assessment", 10),
        (2, "Problem Statement Formulation, Approach and Feasibility", 15),
        (3, "Stakeholder Engagement, Data Collection and Analysis", 15),
        (4, "Implementation and Execution", 20),
        (5, "Impact, Outcome Analysis and Societal Benefit / Sustainability", 15),
        (6, "Daily Work Log / Field Diary", 10),
        (7, "Project Report and Documentation", 10),
        (8, "Presentation, Teamwork and Viva-Voce", 5),
    ]

    for idx, (sl, crit, mx) in enumerate(criteria, start=4):
        ws.append([sl, crit, mx, "", f'=IF(D{idx}="","",ROUND((D{idx}/C{idx})*100,1))', "[Evaluator Comment]"])
        dv = DataValidation(type="decimal", operator="between", formula1="0", formula2=str(mx), allow_blank=True)
        dv.error = f"Marks must be between 0 and {mx}"
        dv.errorTitle = "Invalid Marks"
        ws.add_data_validation(dv)
        dv.add(f"D{idx}")

    tot_row = 12
    ws.append(["", "TOTAL CIE MARKS", "=SUM(C4:C11)", "=SUM(D4:D11)", "=ROUND((D12/C12)*100,1)", '=IF(D12>=50,"PASS (>=50)","BELOW PASS THRESHOLD (<50)")'])
    _style_data_rows(ws, 4, tot_row, len(headers))
    for c in range(1, 7):
        ws.cell(row=tot_row, column=c).font = BOLD_FONT
        ws.cell(row=tot_row, column=c).fill = SUB_FILL

    # Sheet 2: Peer Evaluation (Anonymous Member IDs)
    ws2 = wb.create_sheet("Peer_Evaluation")
    ws2["A1"] = "Individual Contribution Adjustment Sheet (Anonymous Member IDs)"
    ws2["A1"].font = TITLE_FONT
    ws2.merge_cells("A1:F1")
    p_headers = ["Anonymous ID", "Primary Functional Role", "Contribution Factor (0.0 - 1.2)", "Base Team CIE Total", "Adjusted Individual Score", "Remarks"]
    ws2.append(p_headers)
    _style_header(ws2, 2, len(p_headers))
    roles = [
        ("Member 1", "Backend API, SQLite & Security"),
        ("Member 2", "Frontend UI, Map & Accessibility"),
        ("Member 3", "Field Survey, UAT & Outreach"),
        ("Member 4", "Documentation, Testing & Diagrams"),
    ]
    for idx, (mid, role) in enumerate(roles, start=3):
        ws2.append([mid, role, 1.0, "=CIE_Score_Sheet!$D$12", f"=MIN(100,ROUND(C{idx}*D{idx},1))", "[FILL during review]"])
        dv_p = DataValidation(type="decimal", operator="between", formula1="0", formula2="1.2", allow_blank=True)
        ws2.add_data_validation(dv_p)
        dv_p.add(f"C{idx}")
    _style_data_rows(ws2, 3, 6, len(p_headers))
    _autosize(ws2, 34)

    # Sheet 3: Reflection Template
    ws3 = wb.create_sheet("Reflection_Template")
    ws3["A1"] = "Post-Project Reflection Template (Week 15)"
    ws3["A1"].font = TITLE_FONT
    r_headers = ["Reflection Prompt", "Team Response [FILL]"]
    ws3.append(r_headers)
    _style_header(ws3, 2, 2)
    prompts = [
        "Key technical challenge solved during implementation:",
        "Most surprising insight from real patient/hospital stakeholder feedback:",
        "How accessibility and multi-language design improved usability:",
        "What we would improve before a city-wide deployment:",
    ]
    for pr in prompts:
        ws3.append([pr, "[FILL]"])
    _style_data_rows(ws3, 3, 6, 2)
    _autosize(ws3, 64)

    _autosize(ws, 42)
    wb.save(DOCS / "15_CIE_score_sheet.xlsx")


def generate_all():
    build_attendance_sheet()
    build_work_plan_gantt()
    build_technical_analysis()
    build_daily_work_log()
    build_cie_score_sheet()
    print("[XLSX] Generated 5 spreadsheets successfully")


if __name__ == "__main__":
    generate_all()
