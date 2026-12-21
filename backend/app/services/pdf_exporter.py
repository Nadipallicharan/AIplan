"""Reusable ReportLab PDF export utilities for notes, portfolios, and academic reports."""

from __future__ import annotations

import io
from typing import Any

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


def _escape(text: Any) -> str:
    return (
        str(text or "")
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
    )


def _base_styles():
    styles = getSampleStyleSheet()
    styles.add(
        ParagraphStyle(
            name="BrandTitle",
            parent=styles["Title"],
            textColor=colors.HexColor("#1E3A8A"),
            spaceAfter=10,
        )
    )
    styles.add(
        ParagraphStyle(
            name="SectionHeading",
            parent=styles["Heading2"],
            textColor=colors.HexColor("#0F766E"),
            spaceBefore=12,
            spaceAfter=6,
        )
    )
    return styles


def build_notes_pdf(note: dict[str, Any]) -> bytes:
    """Render generated study notes into a clean PDF document."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=2 * cm, leftMargin=2 * cm, topMargin=2 * cm, bottomMargin=2 * cm)
    styles = _base_styles()
    story = [
        Paragraph(_escape(note.get("title", "Study Notes")), styles["BrandTitle"]),
        Paragraph(f"<b>Subject:</b> {_escape(note.get('subject', ''))} | <b>Detail:</b> {_escape(note.get('detail_level', 'structured'))}", styles["Normal"]),
        Spacer(1, 10),
    ]

    if note.get("summary"):
        story.append(Paragraph("Summary", styles["SectionHeading"]))
        story.append(Paragraph(_escape(note["summary"]), styles["Normal"]))

    for section in note.get("structured_notes", []) or []:
        story.append(Paragraph(_escape(section.get("heading", "Section")), styles["SectionHeading"]))
        if section.get("explanation"):
            story.append(Paragraph(_escape(section["explanation"]), styles["Normal"]))
        for bullet in section.get("bullet_points", []) or []:
            story.append(Paragraph(f"• {_escape(bullet)}", styles["Normal"]))

    if note.get("definitions"):
        story.append(Paragraph("Key Definitions", styles["SectionHeading"]))
        for item in note["definitions"]:
            story.append(Paragraph(f"<b>{_escape(item.get('term'))}:</b> {_escape(item.get('definition'))}", styles["Normal"]))

    if note.get("formulas"):
        story.append(Paragraph("Important Formulas", styles["SectionHeading"]))
        for item in note["formulas"]:
            story.append(Paragraph(f"<b>{_escape(item.get('name'))}:</b> {_escape(item.get('expression'))} — {_escape(item.get('description'))}", styles["Normal"]))

    if note.get("key_points"):
        story.append(Paragraph("Key Points", styles["SectionHeading"]))
        for pt in note["key_points"]:
            story.append(Paragraph(f"• {_escape(pt)}", styles["Normal"]))

    if note.get("revision_sheet"):
        story.append(Paragraph("Quick Revision Sheet", styles["SectionHeading"]))
        for rev in note["revision_sheet"]:
            story.append(Paragraph(f"✓ {_escape(rev)}", styles["Normal"]))

    doc.build(story)
    return buffer.getvalue()


def build_portfolio_pdf(portfolio: dict[str, Any], certificates: list[dict[str, Any]]) -> bytes:
    """Render an academic portfolio into a formatted PDF report."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=2 * cm, leftMargin=2 * cm, topMargin=2 * cm, bottomMargin=2 * cm)
    styles = _base_styles()
    story = [
        Paragraph(_escape(portfolio.get("headline") or "Academic Portfolio"), styles["BrandTitle"]),
        Paragraph(_escape(portfolio.get("bio") or ""), styles["Normal"]),
        Spacer(1, 10),
    ]

    if portfolio.get("skills"):
        story.append(Paragraph("Skills", styles["SectionHeading"]))
        story.append(Paragraph(_escape(", ".join(portfolio["skills"])), styles["Normal"]))

    projects = portfolio.get("projects", []) or []
    if projects:
        story.append(Paragraph("Academic Projects", styles["SectionHeading"]))
        for proj in projects:
            story.append(Paragraph(f"<b>{_escape(proj.get('title'))}</b> ({_escape(proj.get('subject') or 'General')})", styles["Heading3"]))
            story.append(Paragraph(_escape(proj.get("description", "")), styles["Normal"]))
            if proj.get("technologies"):
                story.append(Paragraph(f"<i>Tech:</i> {_escape(', '.join(proj['technologies']))}", styles["Normal"]))
            story.append(Spacer(1, 6))

    if certificates:
        story.append(Paragraph("Certificates", styles["SectionHeading"]))
        for cert in certificates:
            story.append(Paragraph(f"• <b>{_escape(cert.get('title', 'Certificate'))}</b> — {_escape(cert.get('issuer', ''))} ({_escape(cert.get('issue_date', ''))})", styles["Normal"]))

    if portfolio.get("achievements"):
        story.append(Paragraph("Achievements", styles["SectionHeading"]))
        for ach in portfolio["achievements"]:
            story.append(Paragraph(f"• {_escape(ach)}", styles["Normal"]))

    doc.build(story)
    return buffer.getvalue()


def build_academic_report_pdf(report: dict[str, Any]) -> bytes:
    """Render a weekly/monthly academic progress report as PDF using ReportLab."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=2 * cm, leftMargin=2 * cm, topMargin=2 * cm, bottomMargin=2 * cm)
    styles = _base_styles()
    metrics = report.get("metrics", {})

    story = [
        Paragraph(f"StudyMind AI — {_escape(report.get('period', 'Academic').title())} Report", styles["BrandTitle"]),
        Paragraph(
            f"<b>Date Range:</b> {_escape(report.get('start_date'))} to {_escape(report.get('end_date'))}",
            styles["Normal"],
        ),
        Spacer(1, 12),
    ]

    summary_rows = [
        ["Metric", "Value"],
        ["Total Study Hours", f"{metrics.get('total_study_hours', 0)} hrs"],
        ["Completed Sessions", str(metrics.get("completed_sessions", 0))],
        ["Missed Sessions", str(metrics.get("missed_sessions", 0))],
        ["Topic Completion Rate", f"{metrics.get('topic_completion_rate', 0)}%"],
        ["Average Assessment Score", f"{metrics.get('average_assessment_score', 'N/A')}"],
        ["Revision Consistency", f"{metrics.get('revision_consistency', 0)}%"],
    ]
    table = Table(summary_rows, colWidths=[9 * cm, 7 * cm])
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1E3A8A")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.whitesmoke, colors.white]),
                ("PADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(table)

    subject_perf = report.get("subject_performance", []) or []
    if subject_perf:
        story.append(Paragraph("Subject-wise Performance", styles["SectionHeading"]))
        rows = [["Subject", "Hours", "Completion %", "Completed / Total"]]
        for entry in subject_perf:
            rows.append(
                [
                    _escape(entry.get("subject", "")),
                    str(entry.get("hours", 0)),
                    f"{entry.get('completion_rate', 0)}%",
                    f"{entry.get('completed', 0)}/{entry.get('total', 0)}",
                ]
            )
        subj_table = Table(rows, colWidths=[6 * cm, 3 * cm, 3.5 * cm, 3.5 * cm])
        subj_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0F766E")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                    ("PADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        story.append(subj_table)

    recommendations = report.get("recommendations", []) or []
    if recommendations:
        story.append(Paragraph("Recommendations for Improvement", styles["SectionHeading"]))
        for rec in recommendations:
            story.append(Paragraph(f"• {_escape(rec)}", styles["Normal"]))

    doc.build(story)
    return buffer.getvalue()
