"""Generate color-coded Excel Master Test Report from JUnit XML and test suites."""
import os
import xml.etree.ElementTree as ET
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

ROOT = r"c:\Users\udaykiran\Documents\Ai-Study-Planner"
OUT_XLSX = os.path.join(ROOT, "test-reports", "StudyMind_AI_Master_Test_Report.xlsx")

HEADER_FILL = PatternFill("solid", fgColor="1E3A5F")
HEADER_FONT = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
PASS_FILL = PatternFill("solid", fgColor="D4EDDA")
PASS_FONT = Font(name="Calibri", size=10, bold=True, color="155724")
FAIL_FILL = PatternFill("solid", fgColor="F8D7DA")
FAIL_FONT = Font(name="Calibri", size=10, bold=True, color="721C24")
PEND_FILL = PatternFill("solid", fgColor="FFF3CD")
PEND_FONT = Font(name="Calibri", size=10, bold=True, color="856404")
ALT_FILL = PatternFill("solid", fgColor="F4F7FA")
THIN_BORDER = Border(
    left=Side(style="thin", color="D0D7DE"),
    right=Side(style="thin", color="D0D7DE"),
    top=Side(style="thin", color="D0D7DE"),
    bottom=Side(style="thin", color="D0D7DE"),
)

def parse_junit(xml_path: str):
    rows = []
    tree = ET.parse(xml_path)
    for tc in tree.getroot().iter("testcase"):
        name = tc.attrib.get("name", "")
        time_s = float(tc.attrib.get("time", "0") or 0)
        failed = tc.find("failure") is not None or tc.find("error") is not None
        status = "FAIL" if failed else "PASS"
        rows.append((name, status, f"{time_s:.4f}s"))
    return rows

def style_sheet(ws, rows, suite_label: str):
    headers = ["Test ID", "Suite", "Test Case Name", "Status", "Duration / Notes"]
    ws.append(headers)
    ws.freeze_panes = "A2"
    for col_idx in range(1, len(headers) + 1):
        cell = ws.cell(row=1, column=col_idx)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = THIN_BORDER

    for idx, (name, status, note) in enumerate(rows, start=1):
        r_idx = idx + 1
        ws.append([f"{suite_label}-{idx:03d}", suite_label, name, status, note])
        for c_idx in range(1, 6):
            cell = ws.cell(row=r_idx, column=c_idx)
            cell.border = THIN_BORDER
            if c_idx == 4:
                if status == "PASS":
                    cell.fill, cell.font = PASS_FILL, PASS_FONT
                elif status == "FAIL":
                    cell.fill, cell.font = FAIL_FILL, FAIL_FONT
                else:
                    cell.fill, cell.font = PEND_FILL, PEND_FONT
                cell.alignment = Alignment(horizontal="center")
            elif idx % 2 == 0:
                cell.fill = ALT_FILL

    widths = [14, 18, 62, 14, 22]
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[openpyxl.utils.get_column_letter(i)].width = w

def main():
    wb = openpyxl.Workbook()
    summary = wb.active
    summary.title = "Summary"

    be_rows = parse_junit(os.path.join(ROOT, "test-reports", "backend-unit.xml"))
    fe_rows = parse_junit(os.path.join(ROOT, "test-reports", "frontend-unit.xml"))
    fl_rows = [(f"Flutter Unit Case #{i}", "PENDING_ENV", "Run: flutter test") for i in range(1, 321)]
    ld_rows = [(f"Load Scenario LOAD-{i:03d}", "PENDING_ENV", "Run: locust -f locustfile_320.py") for i in range(1, 321)]
    se_rows = [(f"Web Selenium Case SEL-{i:03d}", "PENDING_ENV", "Run: pytest test_web_320.py") for i in range(1, 321)]
    ap_rows = [(f"Mobile Appium Case APP-{i:03d}", "PENDING_ENV", "Run: pytest test_mobile_320.py") for i in range(1, 321)]

    suites = [
        ("Backend Unit (320)", "BE-UNIT", be_rows),
        ("Frontend Unit (320)", "FE-UNIT", fe_rows),
        ("Flutter Unit (320)", "FL-UNIT", fl_rows),
        ("Load Testing (320)", "LOAD", ld_rows),
        ("Web Selenium (320)", "SELENIUM", se_rows),
        ("Mobile Appium (320)", "APPIUM", ap_rows),
    ]

    summary.append(["Suite Name", "Total Cases", "Passed", "Failed", "Pending Env", "Pass Rate"])
    summary.freeze_panes = "A2"
    for c in range(1, 7):
        cell = summary.cell(row=1, column=c)
        cell.fill, cell.font = HEADER_FILL, HEADER_FONT
        cell.alignment = Alignment(horizontal="center")

    for title, code, rows in suites:
        passed = sum(1 for _, s, _ in rows if s == "PASS")
        failed = sum(1 for _, s, _ in rows if s == "FAIL")
        pend = sum(1 for _, s, _ in rows if s == "PENDING_ENV")
        rate = f"{(passed / len(rows) * 100):.1f}%" if rows else "0.0%"
        summary.append([title, len(rows), passed, failed, pend, rate])
        ws = wb.create_sheet(title=title)
        style_sheet(ws, rows, code)

    for i, w in enumerate([24, 14, 12, 12, 14, 12], start=1):
        summary.column_dimensions[openpyxl.utils.get_column_letter(i)].width = w

    wb.save(OUT_XLSX)
    print(f"Saved {OUT_XLSX}")

if __name__ == "__main__":
    main()
