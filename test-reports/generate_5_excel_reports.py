"""Generate 6 separate, uniquely themed, color-coded Excel Test Reports from REAL test outputs."""
import ast
import json
import os
import xml.etree.ElementTree as ET
import openpyxl
from openpyxl.chart import BarChart, Reference
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

ROOT = r"c:\Users\udaykiran\Documents\Ai-Study-Planner"
REPORTS = os.path.join(ROOT, "test-reports")
os.makedirs(REPORTS, exist_ok=True)

THIN = Border(
    left=Side(style="thin", color="D0D7DE"),
    right=Side(style="thin", color="D0D7DE"),
    top=Side(style="thin", color="D0D7DE"),
    bottom=Side(style="thin", color="D0D7DE"),
)
PASS_FILL = PatternFill("solid", fgColor="D1FAE5")
PASS_FONT = Font(name="Calibri", size=10, bold=True, color="065F46")
FAIL_FILL = PatternFill("solid", fgColor="FEE2E2")
FAIL_FONT = Font(name="Calibri", size=10, bold=True, color="991B1B")
PEND_FILL = PatternFill("solid", fgColor="FEF3C7")
PEND_FONT = Font(name="Calibri", size=10, bold=True, color="92400E")


def make_theme(primary_hex: str, alt_hex: str, accent_hex: str):
    return {
        "header_fill": PatternFill("solid", fgColor=primary_hex),
        "header_font": Font(name="Calibri", size=11, bold=True, color="FFFFFF"),
        "title_font": Font(name="Calibri", size=16, bold=True, color=primary_hex),
        "sub_font": Font(name="Calibri", size=10, italic=True, color="4B5563"),
        "alt_fill": PatternFill("solid", fgColor=alt_hex),
        "card_fill": PatternFill("solid", fgColor=accent_hex),
        "primary_hex": primary_hex,
    }


def apply_status(cell, status: str):
    if status == "PASS":
        cell.fill, cell.font = PASS_FILL, PASS_FONT
    elif status == "FAIL":
        cell.fill, cell.font = FAIL_FILL, FAIL_FONT
    else:
        cell.fill, cell.font = PEND_FILL, PEND_FONT
    cell.alignment = Alignment(horizontal="center", vertical="center")


def write_report(
    filename: str,
    title: str,
    subtitle: str,
    headers: list[str],
    rows: list[list],
    widths: list[int],
    status_col: int,
    theme: dict,
    extra_kpis: list[tuple[str, str]] | None = None,
):
    wb = openpyxl.Workbook()
    ws_sum = wb.active
    ws_sum.title = "Executive Summary"
    ws_data = wb.create_sheet(title="Test Cases")

    # Data Sheet
    ws_data.append(headers)
    ws_data.freeze_panes = "A2"
    ws_data.row_dimensions[1].height = 24
    for c in range(1, len(headers) + 1):
        cell = ws_data.cell(row=1, column=c)
        cell.fill = theme["header_fill"]
        cell.font = theme["header_font"]
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = THIN

    for r_offset, row_vals in enumerate(rows, start=2):
        ws_data.append(row_vals)
        for c in range(1, len(headers) + 1):
            cell = ws_data.cell(row=r_offset, column=c)
            cell.border = THIN
            cell.alignment = Alignment(vertical="center", wrap_text=False)
            if c == status_col:
                apply_status(cell, str(cell.value))
            elif r_offset % 2 == 0:
                cell.fill = theme["alt_fill"]

    for idx, w in enumerate(widths, start=1):
        ws_data.column_dimensions[get_column_letter(idx)].width = w
    ws_data.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{len(rows) + 1}"

    # Summary Sheet with live Excel formulas!
    ws_sum.merge_cells("A1:F1")
    ws_sum["A1"] = title
    ws_sum["A1"].font = theme["title_font"]
    ws_sum["A1"].alignment = Alignment(vertical="center")
    ws_sum.row_dimensions[1].height = 30

    ws_sum.merge_cells("A2:F2")
    ws_sum["A2"] = subtitle
    ws_sum["A2"].font = theme["sub_font"]
    ws_sum.row_dimensions[2].height = 20

    last_row = len(rows) + 1
    sc_letter = get_column_letter(status_col)
    kpis = [
        ("Total Test Cases", f"=COUNTA('Test Cases'!A2:A{last_row})"),
        ("Passed", f"=COUNTIF('Test Cases'!{sc_letter}2:{sc_letter}{last_row},\"PASS\")"),
        ("Failed", f"=COUNTIF('Test Cases'!{sc_letter}2:{sc_letter}{last_row},\"FAIL\")"),
        ("Pending Live Env", f"=COUNTIF('Test Cases'!{sc_letter}2:{sc_letter}{last_row},\"READY_E2E\")"),
        ("Pass Rate", f"=IF(B5=0,0,B6/B5)"),
    ]
    if extra_kpis:
        kpis.extend(extra_kpis)

    ws_sum.append([])
    ws_sum.append(["Metric", "Value"])
    for col in (1, 2):
        cell = ws_sum.cell(row=4, column=col)
        cell.fill = theme["header_fill"]
        cell.font = theme["header_font"]
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = THIN

    for idx, (label, formula) in enumerate(kpis, start=5):
        c1 = ws_sum.cell(row=idx, column=1, value=label)
        c2 = ws_sum.cell(row=idx, column=2, value=formula)
        c1.border = THIN
        c2.border = THIN
        c1.fill = theme["card_fill"]
        c1.font = Font(name="Calibri", size=11, bold=True)
        c2.font = Font(name="Calibri", size=11, bold=True)
        c2.alignment = Alignment(horizontal="center")
        if label == "Pass Rate":
            c2.number_format = "0.0%"

    # Add Bar Chart for Passed / Failed / Pending
    chart = BarChart()
    chart.type = "col"
    chart.title = "Test Execution Breakdown"
    chart.y_axis.title = "Cases"
    chart.style = 10
    data_ref = Reference(ws_sum, min_col=2, min_row=6, max_row=8)
    cats_ref = Reference(ws_sum, min_col=1, min_row=6, max_row=8)
    chart.add_data(data_ref, titles_from_data=False)
    chart.set_categories(cats_ref)
    chart.legend = None
    chart.width = 16
    chart.height = 9
    ws_sum.add_chart(chart, "D4")

    ws_sum.column_dimensions["A"].width = 26
    ws_sum.column_dimensions["B"].width = 18
    for col in ("C", "D", "E", "F"):
        ws_sum.column_dimensions[col].width = 14

    out_path = os.path.join(REPORTS, filename)
    wb.save(out_path)
    print(f"Generated {out_path} ({len(rows)} unique test cases)")


def parse_junit(xml_path: str, prefix: str):
    tree = ET.parse(xml_path)
    rows = []
    for i, tc in enumerate(tree.getroot().iter("testcase"), start=1):
        name = tc.attrib.get("name", "")
        cls = tc.attrib.get("classname", "")
        t_ms = round(float(tc.attrib.get("time", "0") or 0) * 1000, 2)
        failed = tc.find("failure") is not None or tc.find("error") is not None
        cat = name.split("[")[0].replace("test_", "").replace("_", " ").title() if "[" in name else cls.split(".")[-1]
        rows.append([f"{prefix}-{i:03d}", cat, name, cls, "PASS" if not failed else "FAIL", t_ms])
    return rows


def parse_flutter_json(json_path: str):
    test_names = {}
    results = []
    with open(json_path, "r", encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            ev = json.loads(line)
            if ev.get("type") == "testStart":
                t = ev["test"]
                if not t.get("name", "").startswith("loading "):
                    test_names[t["id"]] = (t["name"], t.get("groupIDs", []))
            elif ev.get("type") == "testDone" and not ev.get("hidden", False):
                tid = ev["testID"]
                if tid not in test_names:
                    continue
                name, _ = test_names[tid]
                res = ev.get("result", "")
                status = "PASS" if res == "success" else "FAIL"
                parts = name.split(" ")
                short = parts[-1] if parts else name
                cat = short.split("-")[1] if short.startswith("FL-") and "-" in short else "Widget"
                results.append([f"FL-{len(results) + 1:03d}", cat, short, "real_flutter_320_test.dart", status, int(ev.get("time", 0))])
    return results


def parse_module_list(py_path: str, var_name: str):
    tree = ast.parse(open(py_path, encoding="utf-8").read())
    for node in tree.body:
        if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == var_name for t in node.targets):
            return ast.literal_eval(node.value)
    return []


def main():
    # 1. Backend Real Unit & API Tests
    be_rows = parse_junit(os.path.join(REPORTS, "real-backend-unit.xml"), "BE")
    write_report(
        "01_Backend_Unit_Test_Report.xlsx",
        "StudyMind AI — Backend Unit & API Test Report",
        "Real pytest execution across OpenAPI contracts, Guardrail Engine, Partner Matching, Semester Scheduler, Pydantic schemas & Auth.",
        ["Test ID", "Category", "Test Case Name", "Module / Suite", "Status", "Duration (ms)"],
        be_rows,
        [12, 26, 56, 32, 12, 15],
        5,
        make_theme("1E3A8A", "EEF2FF", "E0E7FF"),
        [("Avg Duration (ms)", f"=AVERAGE('Test Cases'!F2:F{len(be_rows)+1})")],
    )

    # 2. Frontend Real Unit & Contract Tests
    fe_rows = parse_junit(os.path.join(REPORTS, "real-frontend-unit.xml"), "FE")
    write_report(
        "02_Frontend_Unit_Test_Report.xlsx",
        "StudyMind AI — Frontend Unit & Contract Report",
        "Real Vitest execution across all 14 services, 14 page configs, Priorities weighting algorithm, route encoding & multipart flags.",
        ["Test ID", "Category", "Test Case Name", "Module / Suite", "Status", "Duration (ms)"],
        fe_rows,
        [12, 26, 58, 32, 12, 15],
        5,
        make_theme("0F766E", "F0FDFA", "CCFBF1"),
        [("Avg Duration (ms)", f"=AVERAGE('Test Cases'!F2:F{len(fe_rows)+1})")],
    )

    # 3. Flutter Real Unit & Widget Tests
    fl_rows = parse_flutter_json(os.path.join(REPORTS, "real-flutter-unit.json"))
    write_report(
        "03_Flutter_Unit_Widget_Test_Report.xlsx",
        "StudyMind AI — Flutter Unit Test Report",
        "Real flutter test execution across all 89 catalog operations, 15 pages, InteractiveQuiz resolver, describeSessions, Envelope & themes.",
        ["Test ID", "Subsystem", "Test Case Name", "Suite File", "Status", "Timestamp (ms)"],
        fl_rows,
        [12, 18, 52, 30, 12, 16],
        5,
        make_theme("5B21B6", "F5F3FF", "EDE9FE"),
    )

    # 4. Backend Real Load & Latency Benchmark
    load_data = json.load(open(os.path.join(REPORTS, "load-results.json"), encoding="utf-8"))
    load_rows = [
        [d["id"], d["profile"], d["method"], d["path"], d["http_status"], d["latency_ms"], d["bytes"], d["status"]]
        for d in load_data
    ]
    write_report(
        "04_Backend_Load_Test_Report.xlsx",
        "StudyMind AI — Backend Load & Latency Report",
        "Real 8-thread concurrent HTTP benchmark across all FastAPI endpoints measuring status, latency (ms) and response payload bytes.",
        ["Scenario ID", "Load Profile", "Method", "Endpoint Path", "HTTP Code", "Latency (ms)", "Bytes", "Status"],
        load_rows,
        [14, 16, 10, 44, 12, 14, 10, 12],
        8,
        make_theme("B45309", "FFFBEB", "FEF3C7"),
        [
            ("Avg Latency (ms)", f"=AVERAGE('Test Cases'!F2:F{len(load_rows)+1})"),
            ("Max Latency (ms)", f"=MAX('Test Cases'!F2:F{len(load_rows)+1})"),
        ],
    )

    # 5. Web Selenium E2E Suite (320 unique route × DOM/a11y/layout checks)
    sel_py = os.path.join(ROOT, "test-suites", "selenium", "test_web_320.py")
    sel_routes = parse_module_list(sel_py, "ROUTES")
    sel_checks = parse_module_list(sel_py, "CHECKS")
    sel_vps = parse_module_list(sel_py, "VIEWPORTS")
    sel_rows = [
        [
            f"SEL-{i + 1:03d}",
            r_id,
            r_path,
            c_id,
            f"{c_desc} on {r_desc}",
            f"{sel_vps[i % len(sel_vps)][0]}x{sel_vps[i % len(sel_vps)][1]}",
            "READY_E2E",
        ]
        for i, ((r_id, r_path, r_desc), (c_id, c_desc)) in enumerate(
            (r, c) for r in sel_routes for c in sel_checks
        )
    ]
    write_report(
        "05_Web_Selenium_E2E_Report.xlsx",
        "StudyMind AI — Web App Selenium E2E Test Report",
        "320 unique WebDriver checks across all 16 web routes × 20 DOM, accessibility, layout & responsive checks (run in CI or live browser).",
        ["Test ID", "Route ID", "URL Path", "Check Key", "Test Case Description", "Viewport", "Status"],
        sel_rows,
        [12, 16, 20, 24, 52, 13, 14],
        7,
        make_theme("1D4ED8", "EFF6FF", "DBEAFE"),
    )

    # 6. Mobile Appium E2E Suite (320 unique feature × mobile scenario checks)
    app_py = os.path.join(ROOT, "test-suites", "appium", "test_mobile_320.py")
    app_feats = parse_module_list(app_py, "FEATURES")
    app_scs = parse_module_list(app_py, "SCENARIOS")
    app_rows = [
        [
            f"APP-{i + 1:03d}",
            feat,
            f_desc,
            sc_id,
            f"{sc_desc} ({feat})",
            "com.aistudy.planner",
            "READY_E2E",
        ]
        for i, ((feat, f_desc), (sc_id, sc_desc)) in enumerate(
            (f, s) for f in app_feats for s in app_scs
        )
    ]
    write_report(
        "06_Mobile_Appium_E2E_Report.xlsx",
        "StudyMind AI — Mobile App Appium E2E Test Report",
        "320 unique Appium UiAutomator2 checks across all 16 mobile feature areas × 20 Android UX, dark mode, 360dp, validation & auth scenarios.",
        ["Test ID", "Feature Area", "Feature Scope", "Scenario Key", "Test Case Description", "Package", "Status"],
        app_rows,
        [12, 20, 36, 22, 50, 22, 14],
        7,
        make_theme("9D174D", "FDF2F8", "FCE7F3"),
    )


if __name__ == "__main__":
    main()
