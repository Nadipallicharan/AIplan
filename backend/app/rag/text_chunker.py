"""Meaningful overlapping text chunking with page metadata preserved."""

from __future__ import annotations

from dataclasses import dataclass

from app.rag.document_loader import ExtractedPage


@dataclass
class TextChunk:
    chunk_id: str
    document_id: str
    owner_id: str
    page_number: int
    chunk_index: int
    text: str


def chunk_pages(
    pages: list[ExtractedPage],
    document_id: str,
    owner_id: str,
    chunk_size: int = 800,
    chunk_overlap: int = 120,
) -> list[TextChunk]:
    """Split extracted pages into overlapping chunks while preserving page citations."""
    if chunk_size <= chunk_overlap:
        raise ValueError("chunk_size must be greater than chunk_overlap")

    chunks: list[TextChunk] = []
    chunk_idx = 0

    for page in pages:
        content = page.text.strip()
        if not content:
            continue

        start = 0
        length = len(content)
        while start < length:
            end = min(start + chunk_size, length)
            if end < length:
                # Prefer breaking on paragraph or sentence boundary
                boundary = max(
                    content.rfind("\n\n", start, end),
                    content.rfind(". ", start, end),
                    content.rfind("\n", start, end),
                )
                if boundary > start + chunk_size // 2:
                    end = boundary + 1

            piece = content[start:end].strip()
            if piece:
                chunks.append(
                    TextChunk(
                        chunk_id=f"{document_id}_c{chunk_idx}",
                        document_id=document_id,
                        owner_id=owner_id,
                        page_number=page.page_number,
                        chunk_index=chunk_idx,
                        text=piece,
                    )
                )
                chunk_idx += 1

            if end >= length:
                break
            start = max(end - chunk_overlap, start + 1)

    return chunks
