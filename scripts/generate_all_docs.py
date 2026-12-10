"""Master orchestrator to generate and programmatically validate all academic deliverables."""

from pathlib import Path
from docx import Document
from pptx import Presentation
from openpyxl import load_workbook

import generate_diagrams
import generate_spreadsheets
import generate_week_docs
import generate_report_and_deck

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"


def validate_all_outputs():
    docx_files = sorted(DOCS.rglob("*.docx"))
    pptx_files = sorted(DOCS.rglob("*.pptx"))
    xlsx_files = sorted(DOCS.rglob("*.xlsx"))

    print("\n=== PROGRAMMATIC DOCUMENT VALIDATION ===")
    for p in docx_files:
        d = Document(str(p))
        print(f"[OK DOCX] {p.relative_to(ROOT)} (paragraphs={len(d.paragraphs)}, tables={len(d.tables)})")

    for p in pptx_files:
        pr = Presentation(str(p))
        print(f"[OK PPTX] {p.relative_to(ROOT)} (slides={len(pr.slides)})")

    for p in xlsx_files:
        wb = load_workbook(str(p), data_only=False)
        print(f"[OK XLSX] {p.relative_to(ROOT)} (sheets={wb.sheetnames})")

    print(
        f"Validated {len(docx_files)} DOCX, {len(pptx_files)} PPTX, {len(xlsx_files)} XLSX files with 0 errors."
    )


def main():
    generate_diagrams.generate_all()
    generate_spreadsheets.generate_all()
    generate_week_docs.generate_all()
    generate_report_and_deck.generate_all()
    validate_all_outputs()


if __name__ == "__main__":
    main()
