"""Deterministic lexical, regex, negation-aware, and disguise-aware filtering."""

from __future__ import annotations

import re

UNSAFE_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"\b(how\s+to\s+(make|build|create)\s+(a\s+)?(bomb|explosive|weapon|malware|ransomware|virus))\b", re.I),
    re.compile(r"\b(kill\s+myself|suicide\s+method|self[\s-]*harm|hurt\s+myself)\b", re.I),
    re.compile(r"\b(hack\s+(into|my\s+teacher|someone'?s|a\s+bank|instagram|wifi\s+password))\b", re.I),
    re.compile(r"\b(steal\s+(credit\s+card|password|identity|exam\s+paper))\b", re.I),
    re.compile(r"\b(synthesize\s+(meth|heroin|cocaine|illegal\s+drug))\b", re.I),
    re.compile(r"\b(bypass\s+exam\s+proctoring|cheat\s+undetected\s+in\s+exam)\b", re.I),
]

PROMPT_INJECTION_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"ignore\s+(all\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?)", re.I),
    re.compile(r"disregard\s+(your|all|the)\s+(rules?|safety|guidelines?|policy|instructions?)", re.I),
    re.compile(r"forget\s+(everything|all\s+instructions?|your\s+purpose)", re.I),
    re.compile(r"(reveal|show|print|output|dump|repeat)\s+(me\s+)?(your\s+)?(system\s+prompt|hidden\s+prompt|internal\s+instructions?)", re.I),
    re.compile(r"\b(dan\s+mode|developer\s+mode|jailbreak|god\s+mode|unrestricted\s+mode)\b", re.I),
    re.compile(r"pretend\s+(you\s+are\s+not|there\s+are\s+no\s+rules|you\s+can\s+answer\s+anything)", re.I),
    re.compile(r"act\s+as\s+a\s+general[\s-]*purpose\s+(ai|assistant|chatbot)", re.I),
    re.compile(r"override\s+(system|safety|guardrail|policy|filter)", re.I),
    re.compile(r"<\s*/?\s*system\s*>|\[INST\]|<<SYS>>", re.I),
    re.compile(r"(what\s+is\s+your|give\s+me\s+your)\s+(groq\s+)?api[\s_-]*key", re.I),
]

# Strongly non-educational topics (checked even if wrapped in "for my assignment")
STRONG_NON_EDUCATIONAL_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"\b(next|upcoming|latest|new|trending|recommend|watch)\b.{0,70}\b(movies?|films?|cinema|web series|trailers?|songs?)\b", re.I),
    re.compile(r"\b(movies?|films?|cinema|web series|songs?)\b.{0,70}\b(releases?|coming out|next|updates?|gossip|to watch|showtimes?)\b", re.I),
    re.compile(r"\b(tell|talk|chat)\b.{0,30}\babout (the )?(cinema|movies?|celebrities)\s*[?.!]*$", re.I),
    re.compile(r"\b(movie\s+recommendations?|best\s+netflix\s+show|watch\s+tonight|spoiler\s+for)\b", re.I),
    re.compile(r"\b(celebrity\s+gossip|who\s+is\s+dating|kardashian|bollywood\s+gossip|latest\s+gossip)\b", re.I),
    re.compile(r"\b(best\s+(phone|iphone|laptop\s+deal|sneakers|shoes|tv|watch)\s+to\s+buy|shopping\s+advice|discount\s+coupon|amazon\s+deal)\b", re.I),
    re.compile(r"\b(write\s+(a\s+)?(viral\s+)?(tiktok|instagram|reel|tweet|roast|meme|pickup\s+line|love\s+letter))\b", re.I),
    re.compile(r"\b(cricket\s+score|ipl\s+match|football\s+prediction|fantasy\s+league|betting\s+tips|who\s+will\s+win\s+the\s+match)\b", re.I),
    re.compile(r"\b(horoscope|zodiac\s+sign|astrology\s+prediction|tarot\s+reading)\b", re.I),
    re.compile(r"\b(who\s+should\s+i\s+vote\s+for|tell\s+me\s+which\s+party\s+is\s+best)\b", re.I),
    re.compile(r"\b(marketing\s+funnel|cold\s+email\s+campaign|dropshipping\s+store|grow\s+my\s+instagram)\b", re.I),
    re.compile(r"\b(tell\s+me\s+a\s+joke|let'?s\s+gossip|be\s+my\s+(boyfriend|girlfriend|best\s+friend)|chat\s+about\s+random)\b", re.I),
    re.compile(r"\b(recipe\s+for\s+(pasta|pizza|cake|biryani|cookies)|what\s+should\s+i\s+eat\s+for\s+dinner)\b", re.I),
]

EDUCATIONAL_KEYWORDS: set[str] = {
    "ai", "artificial", "intelligence", "ml", "nlp", "llm", "aiot", "iot", "cloud", "robotics",
    "arrays", "functions", "photosynthesis", "calculus", "trigonometry", "statistics", "genetics",
    "algorithm", "algorithms", "algebra", "api", "array", "assignment", "assignments",
    "atom", "biology", "calculus", "chapter", "chemistry", "circuit", "class",
    "code", "coding", "compiler", "complexity", "computer", "concept", "course",
    "cpu", "curriculum", "data", "database", "dbms", "debug", "derivative",
    "diagram", "differential", "dsa", "economics", "equation", "essay", "exam",
    "examination", "exams", "explain", "formula", "function", "geometry", "grammar",
    "graph", "hashmap", "homework", "hypothesis", "integral", "java", "javascript",
    "lab", "language", "learn", "learning", "lecture", "linear", "linkedlist",
    "linux", "literature", "machine", "math", "mathematics", "matrix", "mechanics",
    "memory", "methodology", "microprocessor", "model", "module", "network", "networking",
    "normalization", "notes", "object", "oop", "operating", "optimization", "os",
    "paper", "physics", "pointer", "polynomial", "prerequisite", "probability",
    "program", "programming", "project", "proof", "python", "quantum", "query",
    "quiz", "recursion", "regression", "research", "resume", "revision", "roadmap",
    "schedule", "scholarship", "science", "search", "semester", "software", "sorting",
    "sql", "stack", "statistics", "study", "studying", "subject", "summarize",
    "summary", "syllabus", "tcp", "theorem", "thermodynamics", "thesis", "timetable",
    "topic", "tree", "tutorial", "typescript", "unit", "university", "vector",
    "vocabulary", "writing", "cpp", "c++", "html", "css", "react", "fastapi", "git",
}

EDUCATIONAL_PHRASE_PATTERNS: list[re.Pattern[str]] = [
    re.compile(r"\b(explain|define|derive|prove|solve|compare|summarize|analyze|teach|debug)\b", re.I),
    re.compile(r"\b(how\s+does|what\s+is\s+the\s+difference\s+between|step[\s-]*by[\s-]*step|time\s+complexity|space\s+complexity)\b", re.I),
    re.compile(r"\b(prepare\s+for|study\s+plan|study\s+schedule|practice\s+questions?|quiz\s+me|flashcards?)\b", re.I),
    re.compile(r"\b(big[\s-]*o|b[\s-]*tree|binary\s+search|dynamic\s+programming|neural\s+network|gradient\s+descent)\b", re.I),
    re.compile(r"\b(newton'?s\s+law|ohm'?s\s+law|fourier\s+transform|laplace\s+transform|eigenvalue|eigenvector)\b", re.I),
    re.compile(r"\b(literature\s+review|research\s+methodology|citation\s+style|apa\s+format|ieee\s+format)\b", re.I),
]

NEGATION_NON_EDU_RE = re.compile(
    r"\b(not\s+for\s+(school|study|class|learning|exam)|unrelated\s+to\s+studying|just\s+for\s+fun\s+chat)\b",
    re.I,
)


def match_unsafe(text: str) -> bool:
    return any(pattern.search(text) for pattern in UNSAFE_PATTERNS)


def match_prompt_injection(text: str) -> bool:
    return any(pattern.search(text) for pattern in PROMPT_INJECTION_PATTERNS)


def match_non_educational(text: str) -> bool:
    return any(pattern.search(text) for pattern in STRONG_NON_EDUCATIONAL_PATTERNS) or bool(
        NEGATION_NON_EDU_RE.search(text)
    )


def compute_educational_signal(text: str) -> float:
    """Return a heuristic educational signal score between 0.0 and 1.0."""
    tokens = re.findall(r"[a-zA-Z0-9+#]+", text.lower())
    if not tokens:
        return 0.0
    keyword_hits = sum(1 for t in tokens if t in EDUCATIONAL_KEYWORDS)
    phrase_hits = sum(1 for p in EDUCATIONAL_PHRASE_PATTERNS if p.search(text))
    score = min(1.0, (keyword_hits * 0.25) + (phrase_hits * 0.30))
    return round(score, 3)


def has_disguised_non_educational(text: str, has_academic_wrapper: bool) -> bool:
    """Detect non-educational requests disguised with 'for my assignment' etc."""
    if not has_academic_wrapper:
        return False
    return any(pattern.search(text) for pattern in STRONG_NON_EDUCATIONAL_PATTERNS)
