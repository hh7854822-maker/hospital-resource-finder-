"""Shared styling and DSCE 2025 Scheme Word document builder helpers."""

from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_COLOR_INDEX
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn, nsdecls

DSCE_BLUE = RGBColor(15, 94, 168)
DARK_TEXT = RGBColor(21, 34, 50)
MUTED_TEXT = RGBColor(75, 93, 115)


def set_cell_shading(cell, hex_color):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def add_page_number_footer(section, doc_title):
    footer = section.footer
    p = footer.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    run_left = p.add_run(f"DSCE Bengaluru | Community / Societal Project (2025 Scheme) — {doc_title}   |   Page ")
    run_left.font.size = Pt(8.5)
    run_left.font.color.rgb = MUTED_TEXT

    fld_simple = OxmlElement("w:fldSimple")
    fld_simple.set(qn("w:instr"), "PAGE")
    p._p.append(fld_simple)

    run_of = p.add_run(" of ")
    run_of.font.size = Pt(8.5)
    run_of.font.color.rgb = MUTED_TEXT

    fld_numpages = OxmlElement("w:fldSimple")
    fld_numpages.set(qn("w:instr"), "NUMPAGES")
    p._p.append(fld_numpages)


def add_header(section, text):
    header = section.header
    p = header.paragraphs[0]
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    run = p.add_run(text)
    run.font.size = Pt(8.5)
    run.font.color.rgb = MUTED_TEXT


def create_dsce_document(title, subtitle="", doc_code=""):
    doc = Document()
    for section in doc.sections:
        section.top_margin = Inches(0.85)
        section.bottom_margin = Inches(0.85)
        section.left_margin = Inches(0.95)
        section.right_margin = Inches(0.95)
        section.different_first_page_header_footer = True
        add_header(section, f"Hospital Resource Finder — {title}")
        add_page_number_footer(section, doc_code or title)

    normal = doc.styles["Normal"]
    normal.font.name = "Calibri"
    normal.font.size = Pt(11)
    normal.font.color.rgb = DARK_TEXT
    normal.paragraph_format.space_after = Pt(6)
    normal.paragraph_format.line_spacing = 1.15

    for level, size in [(1, 16), (2, 13.5), (3, 11.5)]:
        st = doc.styles[f"Heading {level}"]
        st.font.name = "Calibri"
        st.font.size = Pt(size)
        st.font.bold = True
        st.font.color.rgb = DSCE_BLUE

    # DSCE Standard Title Page (NO team, member, or guide details)
    p1 = doc.add_paragraph()
    p1.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p1.paragraph_format.space_before = Pt(36)
    r1 = p1.add_run("DAYANANDA SAGAR COLLEGE OF ENGINEERING\n")
    r1.bold = True
    r1.font.size = Pt(16)
    r1.font.color.rgb = DSCE_BLUE

    r2 = p1.add_run("Shavige Malleshwara Hills, Kumaraswamy Layout, Bengaluru – 560078\n")
    r2.font.size = Pt(11)
    r2.font.color.rgb = MUTED_TEXT

    r3 = p1.add_run("\nDEPARTMENT OF COMPUTER SCIENCE AND ENGINEERING\n")
    r3.bold = True
    r3.font.size = Pt(13)

    p2 = doc.add_paragraph()
    p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p2.paragraph_format.space_before = Pt(24)
    r4 = p2.add_run("Course: Community / Societal Project (2025 Scheme)\n")
    r4.bold = True
    r4.font.size = Pt(12)

    p3 = doc.add_paragraph()
    p3.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p3.paragraph_format.space_before = Pt(22)
    r5 = p3.add_run("PROJECT TITLE: HOSPITAL RESOURCE FINDER\n")
    r5.bold = True
    r5.font.size = Pt(18)
    r5.font.color.rgb = DSCE_BLUE

    p4 = doc.add_paragraph()
    p4.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p4.paragraph_format.space_before = Pt(14)
    r6 = p4.add_run(f"{title}\n")
    r6.bold = True
    r6.font.size = Pt(14)
    if subtitle:
        r7 = p4.add_run(f"{subtitle}\n")
        r7.font.size = Pt(11.5)
        r7.font.color.rgb = MUTED_TEXT

    p5 = doc.add_paragraph()
    p5.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p5.paragraph_format.space_before = Pt(48)
    r8 = p5.add_run(
        "SDG Alignment: SDG 3 (Good Health and Well-being), SDG 9, SDG 11\n"
        "Program Outcomes: PO5 (Modern Tool Usage), PO6 (The Engineer and Society)\n\n"
        "Academic Year: 2025–2026"
    )
    r8.font.size = Pt(10.5)
    r8.font.color.rgb = MUTED_TEXT

    doc.add_page_break()
    return doc


def add_toc_block(doc, sections_list):
    doc.add_heading("Table of Contents", level=1)
    note = doc.add_paragraph()
    r = note.add_run(
        "Note: Right-click the Word TOC field below and choose 'Update Field' after filling [FILL] sections to refresh exact page numbers."
    )
    r.italic = True
    r.font.size = Pt(9.5)
    r.font.color.rgb = MUTED_TEXT

    p_toc = doc.add_paragraph()
    fld = OxmlElement("w:fldSimple")
    fld.set(qn("w:instr"), 'TOC \\o "1-3" \\h \\z \\u')
    p_toc._p.append(fld)

    # Also render a crisp structured TOC outline table so it is immediately readable in any viewer
    table = doc.add_table(rows=1, cols=2)
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    hdr = table.rows[0].cells
    hdr[0].text = "Section"
    hdr[1].text = "Topic"
    for c in hdr:
        set_cell_shading(c, "0F5EA8")
        for run in c.paragraphs[0].runs:
            run.bold = True
            run.font.color.rgb = RGBColor(255, 255, 255)
    for num, topic in sections_list:
        row = table.add_row().cells
        row[0].text = str(num)
        row[1].text = str(topic)
    doc.add_page_break()


def add_fill_paragraph(doc, prefix, fill_text):
    p = doc.add_paragraph()
    if prefix:
        r0 = p.add_run(prefix)
        r0.bold = True
    r = p.add_run(f"[FILL: {fill_text}]")
    r.bold = True
    r.font.highlight_color = WD_COLOR_INDEX.YELLOW
    return p


def add_styled_table(doc, headers, rows, caption=None, highlight_fill=True):
    if caption:
        cap = doc.add_paragraph()
        rc = cap.add_run(caption)
        rc.bold = True
        rc.font.size = Pt(10)
        rc.font.color.rgb = DSCE_BLUE

    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    hdr_cells = table.rows[0].cells
    for idx, h in enumerate(headers):
        hdr_cells[idx].text = str(h)
        set_cell_shading(hdr_cells[idx], "0F5EA8")
        for run in hdr_cells[idx].paragraphs[0].runs:
            run.bold = True
            run.font.size = Pt(9.5)
            run.font.color.rgb = RGBColor(255, 255, 255)

    for r_idx, row_vals in enumerate(rows):
        row_cells = table.add_row().cells
        bg = "F6F8FB" if r_idx % 2 == 1 else "FFFFFF"
        for c_idx, val in enumerate(row_vals):
            text = str(val)
            p = row_cells[c_idx].paragraphs[0]
            run = p.add_run(text)
            run.font.size = Pt(9.5)
            if highlight_fill and "[FILL" in text:
                run.font.highlight_color = WD_COLOR_INDEX.YELLOW
                run.bold = True
            set_cell_shading(row_cells[c_idx], bg)
    doc.add_paragraph()
    return table


def add_figure(doc, image_path: Path, caption: str, width_inches=6.0):
    if not image_path.exists():
        add_fill_paragraph(doc, "Missing Figure: ", f"{image_path.name} ({caption})")
        return
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(str(image_path), width=Inches(width_inches))
    cap = doc.add_paragraph()
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = cap.add_run(caption)
    r.italic = True
    r.font.size = Pt(9.5)
    r.font.color.rgb = MUTED_TEXT


def add_ieee_references(doc, refs):
    doc.add_heading("References (IEEE Style)", level=1)
    for idx, ref in enumerate(refs, start=1):
        p = doc.add_paragraph()
        p.add_run(f"[{idx}] {ref}")
