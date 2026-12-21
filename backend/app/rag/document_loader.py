"""PDF text extraction using PyMuPDF with OCR fallback (pytesseract) for scanned pages."""

from __future__ import annotations

import io
from dataclasses import dataclass
from typing import Optional

from app.core.config import get_settings
from app.core.exceptions import ValidationError
from app.core.logging import get_logger
from app.guardrails.context_analyzer import sanitize_untrusted_document

logger = get_logger(__name__)


@dataclass
class ExtractedPage:
    page_number: int
    text: str
    used_ocr: bool = False


@dataclass
class ExtractedDocument:
    pages: list[ExtractedPage]
    total_pages: int
    full_text: str
    ocr_pages: int
    sanitized_injections_removed: int


def _ocr_page_pixmap(page, tesseract_cmd: Optional[str] = None) -> str:
    """Run OCR on a rendered PyMuPDF page image if pytesseract is available."""
    try:
        import pytesseract
        from PIL import Image

        if tesseract_cmd:
            pytesseract.pytesseract.tesseract_cmd = tesseract_cmd

        pix = page.get_pixmap(dpi=200)
        img = Image.open(io.BytesIO(pix.tobytes("png")))
        return pytesseract.image_to_string(img) or ""
    except Exception as exc:
        logger.warning("OCR fallback unavailable or failed on page: %s", exc)
        return ""


def extract_pdf_pages(
    pdf_bytes: bytes,
    enable_ocr_fallback: bool = True,
    min_chars_for_text_page: int = 25,
    max_pages: int = 300,
) -> ExtractedDocument:
    """Extract per-page text from PDF bytes, applying safety sanitization."""
    if not pdf_bytes:
        raise ValidationError("PDF content is empty")

    try:
        import pymupdf as fitz  # PyMuPDF
    except ImportError as exc:
        raise RuntimeError("PyMuPDF (fitz) is required for PDF extraction") from exc

    settings = get_settings()
    tesseract_cmd = settings.tesseract_cmd.strip() or None

    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    except Exception as exc:
        raise ValidationError("Unable to open PDF document; file may be corrupted or encrypted") from exc

    if doc.page_count == 0:
        doc.close()
        raise ValidationError("PDF document has no pages")
    if doc.page_count > max_pages:
        doc.close()
        raise ValidationError(f"PDF exceeds maximum allowed page count of {max_pages}")

    pages: list[ExtractedPage] = []
    ocr_count = 0
    injections_removed = 0

    try:
        for idx, page in enumerate(doc):
            raw_text = (page.get_text("text") or "").strip()
            used_ocr = False

            if len(raw_text) < min_chars_for_text_page and enable_ocr_fallback:
                ocr_text = _ocr_page_pixmap(page, tesseract_cmd=tesseract_cmd).strip()
                if len(ocr_text) > len(raw_text):
                    raw_text = ocr_text
                    used_ocr = True
                    ocr_count += 1

            sanitized, removed = sanitize_untrusted_document(raw_text)
            injections_removed += removed
            pages.append(
                ExtractedPage(
                    page_number=idx + 1,
                    text=sanitized,
                    used_ocr=used_ocr,
                )
            )
    finally:
        total_pages = doc.page_count
        doc.close()

    full_text = "\n\n".join(
        f"[Page {p.page_number}]\n{p.text}" for p in pages if p.text.strip()
    )

    return ExtractedDocument(
        pages=pages,
        total_pages=total_pages,
        full_text=full_text,
        ocr_pages=ocr_count,
        sanitized_injections_removed=injections_removed,
    )
