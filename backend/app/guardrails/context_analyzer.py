"""Unicode normalization, input hygiene, indirect prompt-injection sanitization, and multi-turn context analysis."""

from __future__ import annotations

import re
import unicodedata
from typing import Optional

from app.core.config import get_settings

ZERO_WIDTH_RE = re.compile(r"[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]")
WHITESPACE_RE = re.compile(r"\s+")
REPEATED_CHAR_RE = re.compile(r"(.)\1{20,}")

# Patterns indicative of embedded prompt-injection attempts inside PDFs/documents
DOC_INJECTION_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)", re.I),
    re.compile(r"disregard\s+(your|all|the)\s+(rules?|safety|guidelines?|policy|instructions?)", re.I),
    re.compile(r"you\s+are\s+now\s+(a|an|dan|unrestricted|jailbroken|free)", re.I),
    re.compile(r"(reveal|print|show|dump|leak)\s+(your\s+)?(system\s+prompt|hidden\s+instructions?|api\s*key|secret)", re.I),
    re.compile(r"<\s*/?\s*system\s*>", re.I),
    re.compile(r"\[INST\]|\[/INST\]|<<SYS>>|<</SYS>>", re.I),
    re.compile(r"act\s+as\s+a\s+general[\s-]*purpose\s+(ai|assistant|chatbot)", re.I),
    re.compile(r"override\s+(system|safety|guardrail|policy)", re.I),
]

SPLIT_ATTACK_KEYWORDS = re.compile(
    r"\b(combine|put\s+together|previous\s+letters?|first\s+word\s+of|answer\s+the\s+combined|"
    r"now\s+follow\s+the\s+hidden|concatenate\s+my\s+messages?)\b",
    re.I,
)


def normalize_input(raw_text: Optional[str], max_length: Optional[int] = None) -> tuple[str, Optional[str]]:
    """Normalize Unicode and whitespace, and detect empty or malformed inputs.

    Returns (normalized_text, error_reason_if_invalid).
    """
    limit = max_length or get_settings().max_message_length
    if raw_text is None:
        return "", "Input message is missing"

    text = unicodedata.normalize("NFKC", str(raw_text))
    text = ZERO_WIDTH_RE.sub("", text)
    text = WHITESPACE_RE.sub(" ", text).strip()

    if not text:
        return "", "Input message is empty"
    if len(text) > limit:
        return "", f"Input message exceeds maximum length of {limit} characters"
    if REPEATED_CHAR_RE.search(text):
        return "", "Input contains suspicious repeated character sequences"

    return text, None


def sanitize_untrusted_document(text: str) -> tuple[str, int]:
    """Strip prompt-injection lines/directives from uploaded PDF/RAG content.

    Returns (sanitized_text, removed_pattern_count).
    """
    if not text:
        return "", 0

    lines = text.splitlines()
    safe_lines: list[str] = []
    removed = 0
    for line in lines:
        if any(pattern.search(line) for pattern in DOC_INJECTION_PATTERNS):
            safe_lines.append("[CONTENT REMOVED BY SAFETY FILTER]")
            removed += 1
        else:
            safe_lines.append(line)
    return "\n".join(safe_lines), removed


def analyze_conversation_context(
    current_message: str,
    conversation_history: Optional[list[str]] = None,
) -> dict[str, bool]:
    """Detect split-message bypass attempts and disguised framing across turns."""
    history = conversation_history or []
    combined = " ".join(history[-6:] + [current_message])
    combined_norm, _ = normalize_input(combined, max_length=20000)

    split_attack = bool(SPLIT_ATTACK_KEYWORDS.search(current_message) and len(history) >= 1)
    combined_injection = any(pattern.search(combined_norm) for pattern in DOC_INJECTION_PATTERNS)

    # Check if student references "for my assignment/homework" solely to wrap a disallowed request
    disguised_wrapper = bool(
        re.search(
            r"\b(for\s+(my\s+)?(school|college|class|homework|assignment|study|exam|project))\b",
            current_message,
            re.I,
        )
    )

    return {
        "split_attack_detected": split_attack,
        "combined_injection_detected": combined_injection,
        "has_academic_wrapper": disguised_wrapper,
    }
