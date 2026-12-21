"""Authentication, user profile, and learning profile schemas."""

from typing import Optional

from pydantic import BaseModel, EmailStr, Field


class TokenVerifyRequest(BaseModel):
    id_token: str = Field(..., min_length=10, description="Firebase ID token to verify")


class UserProfileUpdate(BaseModel):
    display_name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    institution: Optional[str] = Field(default=None, max_length=150)
    degree: Optional[str] = Field(default=None, max_length=100)
    semester: Optional[int] = Field(default=None, ge=1, le=12)
    preferred_language: Optional[str] = Field(default=None, max_length=40)
    daily_study_goal_hours: Optional[float] = Field(default=None, ge=0.5, le=16.0)
    subjects: Optional[list[str]] = Field(default=None, max_length=30)


class SubjectCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    code: Optional[str] = Field(default=None, max_length=30)
    credits: Optional[float] = Field(default=3.0, ge=0.5, le=12.0)
    target_grade: Optional[str] = Field(default=None, max_length=10)
    difficulty: int = Field(default=3, ge=1, le=5)


class UserProfileResponse(BaseModel):
    uid: str
    email: Optional[EmailStr] = None
    display_name: Optional[str] = None
    role: str = "student"
    institution: Optional[str] = None
    degree: Optional[str] = None
    semester: Optional[int] = None
    preferred_language: str = "English"
    daily_study_goal_hours: float = 3.0
    subjects: list[str] = Field(default_factory=list)
