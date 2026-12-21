"""Schemas for syllabus analysis and semester timetable planning."""

from datetime import date
from typing import Optional, Literal

from pydantic import BaseModel, Field, model_validator


class ExtractedTopic(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    difficulty: int = Field(default=3, ge=1, le=5)
    estimated_hours: float = Field(default=2.0, ge=0.5, le=40.0)
    prerequisites: list[str] = Field(default_factory=list)


class ExtractedUnit(BaseModel):
    unit_number: int = Field(..., ge=1)
    title: str = Field(..., min_length=1, max_length=200)
    topics: list[ExtractedTopic] = Field(default_factory=list)


class ExtractedSubject(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    code: Optional[str] = Field(default=None, max_length=30)
    units: list[ExtractedUnit] = Field(default_factory=list)


class SyllabusAnalyzeRequest(BaseModel):
    syllabus_id: Optional[str] = None
    raw_text: Optional[str] = Field(default=None, max_length=100000)
    subject_hint: Optional[str] = Field(default=None, max_length=150)


class SyllabusUpdateRequest(BaseModel):
    subjects: list[ExtractedSubject] = Field(..., min_length=1)
    title: Optional[str] = Field(default=None, max_length=200)


class DailyAvailability(BaseModel):
    monday: float = Field(default=2.0, ge=0.0, le=16.0)
    tuesday: float = Field(default=2.0, ge=0.0, le=16.0)
    wednesday: float = Field(default=2.0, ge=0.0, le=16.0)
    thursday: float = Field(default=2.0, ge=0.0, le=16.0)
    friday: float = Field(default=2.0, ge=0.0, le=16.0)
    saturday: float = Field(default=4.0, ge=0.0, le=16.0)
    sunday: float = Field(default=3.0, ge=0.0, le=16.0)

    def hours_for_weekday(self, weekday: int) -> float:
        mapping = [
            self.monday,
            self.tuesday,
            self.wednesday,
            self.thursday,
            self.friday,
            self.saturday,
            self.sunday,
        ]
        return mapping[weekday % 7]


class ExamDateEntry(BaseModel):
    subject: str = Field(..., min_length=1, max_length=150)
    exam_date: date


class SemesterGenerateRequest(BaseModel):
    strategy: Literal["automatic","essentials","high marks","mastery"] = "automatic"
    title: str = Field(default="Semester Study Plan", max_length=150)
    syllabus_ids: list[str] = Field(default_factory=list)
    subjects: list[ExtractedSubject] = Field(default_factory=list)
    start_date: date
    end_date: date
    daily_availability: DailyAvailability = Field(default_factory=DailyAvailability)
    preferred_start_time: str = Field(default="18:00", pattern=r"^\d{2}:\d{2}$")
    break_duration_minutes: int = Field(default=15, ge=5, le=60)
    daily_max_hours: float = Field(default=4.0, ge=0.5, le=14.0)
    session_length_minutes: int = Field(default=60, ge=25, le=180)
    weekly_revision_day: int = Field(default=6, ge=0, le=6, description="0=Monday .. 6=Sunday")
    buffer_days_before_exam: int = Field(default=2, ge=0, le=14)
    exam_dates: list[ExamDateEntry] = Field(default_factory=list)

    @model_validator(mode="after")
    def validate_dates(self) -> "SemesterGenerateRequest":
        if self.end_date < self.start_date:
            raise ValueError("end_date cannot precede start_date")
        if (self.end_date - self.start_date).days > 365:
            raise ValueError("Semester plan duration cannot exceed 365 days")
        return self


class RescheduleRequest(BaseModel):
    plan_id: Optional[str] = None
    missed_session_ids: list[str] = Field(default_factory=list)
    completed_session_ids: list[str] = Field(default_factory=list)
    from_date: Optional[date] = None
    reason: Optional[str] = Field(default=None, max_length=300)

