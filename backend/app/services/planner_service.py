"""Deterministic semester timetable generator and versioned missed-session rescheduler."""

from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta
from typing import Any, Optional

from app.core.exceptions import NotFoundError, ValidationError
from app.database.supabase_client import SupabaseManager, get_supabase_manager
from app.database.repositories.collections import (
    SemesterPlanRepository,
    StudySessionRepository,
    SyllabusRepository,
)
from app.schemas.semester import RescheduleRequest, SemesterGenerateRequest


def _parse_start_minutes(hhmm: str) -> int:
    hours, minutes = hhmm.split(":")
    return int(hours) * 60 + int(minutes)


def _format_minutes(total_minutes: int) -> str:
    wrapped = total_minutes % (24 * 60)
    return f"{wrapped // 60:02d}:{wrapped % 60:02d}"


def build_semester_schedule(request: SemesterGenerateRequest, subjects: list[dict[str, Any]]) -> dict[str, Any]:
    """Generate roadmap, weekly plan, daily timetable, revision & practice sessions, and buffer days."""
    exam_map: dict[str, date] = {entry.subject.lower(): entry.exam_date for entry in request.exam_dates}

    # Flatten topics into schedulable study units
    task_pool: list[dict[str, Any]] = []
    for subj in subjects:
        subj_name = subj.get("name", "General")
        exam_date = exam_map.get(subj_name.lower())
        # A manually entered subject or unit is usable even before syllabus analysis.
        units = subj.get("units") or [{"title": subj_name}]
        for unit in units:
            topics = unit.get("topics") or [{"name": unit.get("title") or subj_name}]
            for topic in topics:
                est_hours = float(topic.get("estimated_hours", 2.0))
                difficulty = int(topic.get("difficulty", 3))
                # Priority score: earlier exam & higher difficulty scheduled earlier
                days_to_exam = (exam_date - request.start_date).days if exam_date else 365
                priority = (difficulty * 10) + max(0, 120 - min(days_to_exam, 120))
                task_pool.append(
                    {
                        "subject": subj_name,
                        "unit": unit.get("title", f"Unit {unit.get('unit_number', 1)}"),
                        "topic": topic.get("name", "Topic"),
                        "difficulty": difficulty,
                        "remaining_minutes": max(30, int(round(est_hours * 60))),
                        "priority": priority,
                        "session_type": "study",
                        "exam_date": exam_date.isoformat() if exam_date else None,
                    }
                )
                # Add a practice session for harder topics (difficulty >= 4)
                if difficulty >= 4:
                    task_pool.append(
                        {
                            "subject": subj_name,
                            "unit": unit.get("title", f"Unit {unit.get('unit_number', 1)}"),
                            "topic": f"Practice: {topic.get('name', 'Topic')}",
                            "difficulty": difficulty,
                            "remaining_minutes": request.session_length_minutes,
                            "priority": priority - 5,
                            "session_type": "practice",
                            "exam_date": exam_date.isoformat() if exam_date else None,
                        }
                    )

    # Sort descending by priority so difficult and exam-urgent topics get prime coverage
    task_pool.sort(key=lambda t: (-t["priority"], -t["difficulty"], t["subject"]))

    # Identify buffer days right before any known exam date
    buffer_dates: set[date] = set()
    for entry in request.exam_dates:
        for offset in range(1, request.buffer_days_before_exam + 1):
            bday = entry.exam_date - timedelta(days=offset)
            if request.start_date <= bday <= request.end_date:
                buffer_dates.add(bday)

    sessions: list[dict[str, Any]] = []
    start_min_default = _parse_start_minutes(request.preferred_start_time)
    session_len = request.session_length_minutes
    break_len = request.break_duration_minutes
    capacity = sum(min(request.daily_availability.hours_for_weekday(d.weekday()) * 60,
                       request.daily_max_hours * 60, 1439 - start_min_default)
                   for i in range((request.end_date-request.start_date).days+1)
                   if (d:=request.start_date+timedelta(days=i)) not in buffer_dates)
    needed = sum(t["remaining_minutes"] for t in task_pool if t["session_type"]=="study")
    strategy = request.strategy
    if strategy=="automatic":
        strategy = "mastery" if capacity>=needed*2 else "high marks" if capacity>=needed else "essentials"
    if strategy=="essentials":
        # Cover core concepts before optional exercises or deeper passes.
        core=[t for t in task_pool if t["session_type"]=="study"]
        first_pass=[{**t,"remaining_minutes":min(30,t["remaining_minutes"])} for t in core]
        for task in core:
            task["remaining_minutes"]-=30
        task_pool=first_pass+[t for t in core if t["remaining_minutes"]>0]+[t for t in task_pool if t["session_type"]=="practice"]
    else:
        task_pool.sort(key=lambda t:t["session_type"]!="study")
    drills=["Recall without notes","Solve a past-paper question","Correct mistakes"]
    if strategy=="mastery":
        drills=["Timed exam set","Explain from memory","Solve an advanced problem","Review errors","Mixed mock exam"]
    drill_index=0

    current_day = request.start_date
    task_idx = 0

    while current_day <= request.end_date:
        available_hours = min(
            request.daily_availability.hours_for_weekday(current_day.weekday()),
            request.daily_max_hours,
        )
        available_minutes = min(1439-start_min_default, int(round(available_hours * 60)))

        if current_day in buffer_dates:
            if available_minutes >= 30:
                sessions.append(
                    {
                        "id": str(uuid.uuid4()),
                        "scheduled_date": current_day.isoformat(),
                        "start_time": _format_minutes(start_min_default),
                        "end_time": _format_minutes(start_min_default + min(available_minutes, session_len)),
                        "duration_minutes": min(available_minutes, session_len),
                        "subject": "All Exam Subjects",
                        "unit": "Exam Preparation",
                        "topic": "Buffer & Light Revision",
                        "session_type": "buffer",
                        "difficulty": 2,
                        "status": "scheduled",
                    }
                )
            current_day += timedelta(days=1)
            continue

        cursor_minutes = start_min_default
        used_minutes = 0

        # Reserve weekly revision slot on preferred revision day
        if (strategy!="essentials" and task_idx<len(task_pool) and current_day.weekday() == request.weekly_revision_day and available_minutes >= session_len
                and any(s["session_type"] == "study" for s in sessions)):
            studied = [s for s in sessions if s["session_type"] == "study"]
            topics = list({(s["subject"],s["topic"]):s for s in studied}.values())
            review = topics[sum(s["session_type"]=="revision" for s in sessions) % len(topics)]
            rev_subject = review["subject"]
            sessions.append(
                {
                    "id": str(uuid.uuid4()),
                    "scheduled_date": current_day.isoformat(),
                    "start_time": _format_minutes(cursor_minutes),
                    "end_time": _format_minutes(cursor_minutes + session_len),
                    "duration_minutes": session_len,
                    "subject": rev_subject,
                    "unit": "Weekly Review",
                    "topic": "Recall and self-test · " + review["topic"],
                    "session_type": "revision",
                    "difficulty": 3,
                    "status": "scheduled",
                }
            )
            cursor_minutes += session_len + break_len
            used_minutes += session_len + break_len

        while task_idx < len(task_pool) and (available_minutes - used_minutes) >= 30:
            task = task_pool[task_idx]
            slot_budget = min(session_len, available_minutes - used_minutes, task["remaining_minutes"])
            if slot_budget < 25 and task["remaining_minutes"] >= 25:
                break

            sessions.append(
                {
                    "id": str(uuid.uuid4()),
                    "scheduled_date": current_day.isoformat(),
                    "start_time": _format_minutes(cursor_minutes),
                    "end_time": _format_minutes(cursor_minutes + slot_budget),
                    "duration_minutes": slot_budget,
                    "subject": task["subject"],
                    "unit": task["unit"],
                    "topic": task["topic"],
                    "session_type": task["session_type"],
                    "difficulty": task["difficulty"],
                    "status": "scheduled",
                }
            )

            task["remaining_minutes"] -= slot_budget
            cursor_minutes += slot_budget + break_len
            used_minutes += slot_budget + break_len

            if task["remaining_minutes"] <= 0:
                task_idx += 1

        if task_idx>=len(task_pool) and available_minutes-used_minutes>=25:
            pool=[t for t in task_pool if t["session_type"]=="study"
                  and (not t["exam_date"] or t["exam_date"]>current_day.isoformat())]
            if pool:
                topic=pool[drill_index%len(pool)]
                activity=drills[(drill_index//len(pool)+drill_index%len(pool))%len(drills)]
                duration=min(available_minutes-used_minutes,session_len if strategy!="mastery" else max(45,session_len))
                sessions.append(dict(id=str(uuid.uuid4()),scheduled_date=current_day.isoformat(),
                    start_time=_format_minutes(cursor_minutes),end_time=_format_minutes(cursor_minutes+duration),
                    duration_minutes=duration,subject=topic["subject"],unit=topic["unit"],
                    topic=activity+" · "+topic["topic"],session_type="practice",difficulty=topic["difficulty"],status="scheduled"))
                drill_index+=1
        current_day += timedelta(days=1)

    unscheduled_topics = [
        {"subject": t["subject"], "topic": t["topic"], "remaining_minutes": t["remaining_minutes"]}
        for t in task_pool[task_idx:]
        if t["remaining_minutes"] > 0
    ]

    # Build weekly summary view
    weekly_plan: dict[str, list[dict[str, Any]]] = {}
    for session in sessions:
        d = date.fromisoformat(session["scheduled_date"])
        week_num = ((d - request.start_date).days // 7) + 1
        weekly_plan.setdefault(f"week_{week_num}", []).append(session)

    # Subject roadmap view
    roadmap: dict[str, dict[str, Any]] = {}
    for session in sessions:
        if session["session_type"] in {"buffer", "revision"}:
            continue
        subj = session["subject"]
        entry = roadmap.setdefault(subj, {"subject": subj, "total_minutes": 0, "sessions": 0, "first_date": session["scheduled_date"], "last_date": session["scheduled_date"]})
        entry["total_minutes"] += session["duration_minutes"]
        entry["sessions"] += 1
        entry["last_date"] = session["scheduled_date"]

    return {
        "strategy":strategy,
        "roadmap": list(roadmap.values()),
        "weekly_plan": weekly_plan,
        "sessions": sessions,
        "buffer_days": sorted(d.isoformat() for d in buffer_dates),
        "unscheduled_topics": unscheduled_topics,
        "total_sessions": len(sessions),
        "total_hours": round(sum(s["duration_minutes"] for s in sessions) / 60.0, 2),
    }


class PlannerService:
    def __init__(self, db: Optional[SupabaseManager] = None) -> None:
        self.db = db or get_supabase_manager()
        self.plans = SemesterPlanRepository(self.db)
        self.sessions = StudySessionRepository(self.db)
        self.syllabuses = SyllabusRepository(self.db)

    def generate_plan(self, owner_id: str, request: SemesterGenerateRequest) -> dict[str, Any]:
        subjects = [s.model_dump() for s in request.subjects]
        for syl_id in request.syllabus_ids:
            syl = self.syllabuses.get_owned_or_404(syl_id, owner_id)
            subjects.extend(syl.get("subjects", []))

        if not subjects:
            raise ValidationError("Add a subject or analyze your syllabus before generating a plan.")

        schedule = build_semester_schedule(request, subjects)
        if not any(s["session_type"] == "study" for s in schedule["sessions"]):
            raise ValidationError("Allow at least 30 minutes on a study day outside your exam buffer.")

        # Stage each version until all its session batches have been persisted.
        previous = self.plans.get_current_for_user(owner_id)
        next_version = int(previous.get("version", 0)) + 1 if previous else 1

        plan_id = str(uuid.uuid4())
        plan_record = self.plans.create(
            {
                "owner_id": owner_id,
                "title": request.title,
                "strategy": schedule["strategy"],
                "version": next_version,
                "previous_plan_id": previous["id"] if previous else None,
                "is_current": False,
                "start_date": request.start_date.isoformat(),
                "end_date": request.end_date.isoformat(),
                "config": request.model_dump(mode="json"),
                "roadmap": schedule["roadmap"],
                "buffer_days": schedule["buffer_days"],
                "unscheduled_topics": schedule["unscheduled_topics"],
                "total_sessions": schedule["total_sessions"],
                "total_hours": schedule["total_hours"],
            },
            doc_id=plan_id,
        )

        session_records = [
            {**s, "owner_id": owner_id, "plan_id": plan_id}
            for s in schedule["sessions"]
        ]
        self.sessions.batch_create(session_records)
        plan_record = self.plans.update(plan_id, {"is_current": True})
        if previous:
            self.plans.update(previous["id"], {"is_current": False})

        return {
            "plan": plan_record,
            "weekly_plan": schedule["weekly_plan"],
            "sessions": session_records,
        }

    def get_current_plan(self, owner_id: str) -> dict[str, Any]:
        plan = self.plans.get_current_for_user(owner_id)
        if not plan:
            raise NotFoundError("No active semester plan found for this user")
        sessions = self.sessions.all_for_plan(owner_id, plan["id"])
        return {"plan": plan, "sessions": sessions}

    def reschedule(self, owner_id: str, request: RescheduleRequest) -> dict[str, Any]:
        """Create a new plan version rescheduling missed sessions while preserving completed work."""
        if request.plan_id:
            current_plan = self.plans.get_owned_or_404(request.plan_id, owner_id)
        else:
            current_plan = self.plans.get_current_for_user(owner_id)
            if not current_plan:
                raise NotFoundError("No active semester plan found to reschedule")

        existing_sessions = self.sessions.all_for_plan(owner_id, current_plan["id"])
        completed_ids = set(request.completed_session_ids)
        missed_ids = set(request.missed_session_ids)

        completed_sessions: list[dict[str, Any]] = []
        pending_sessions: list[dict[str, Any]] = []

        for s in existing_sessions:
            if s["id"] in completed_ids or s.get("status") == "completed":
                completed_sessions.append({**s, "status": "completed"})
            elif s["id"] in missed_ids or s.get("status") == "missed":
                # Keep the topic to reschedule on or after from_date
                pending_sessions.append({**s, "status": "rescheduled"})
            else:
                pending_sessions.append({**s})

        # Sort pending so missed/rescheduled sessions come first by difficulty
        pending_sessions.sort(key=lambda s: (0 if s.get("status") == "rescheduled" else 1, -int(s.get("difficulty", 3))))

        cfg = current_plan.get("config", {})
        daily_avail = cfg.get("daily_availability", {})
        weekday_names = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
        daily_max_hours = float(cfg.get("daily_max_hours", 4.0))
        break_len = int(cfg.get("break_duration_minutes", 15))
        start_default = _parse_start_minutes(cfg.get("preferred_start_time", "18:00"))
        end_date = date.fromisoformat(current_plan["end_date"])
        cursor_date = request.from_date or max(date.today(), date.fromisoformat(current_plan["start_date"]))

        # Redistribute pending sessions starting at cursor_date without touching completed ones
        rescheduled: list[dict[str, Any]] = []
        idx = 0
        while cursor_date <= end_date and idx < len(pending_sessions):
            day_name = weekday_names[cursor_date.weekday()]
            avail_hours = min(float(daily_avail.get(day_name, 2.0)), daily_max_hours)
            avail_minutes = int(round(avail_hours * 60))
            used = 0
            slot_start = start_default

            while idx < len(pending_sessions):
                dur = int(pending_sessions[idx].get("duration_minutes", 60))
                if used + dur > avail_minutes:
                    break
                item = dict(pending_sessions[idx])
                item["id"] = str(uuid.uuid4())
                item["scheduled_date"] = cursor_date.isoformat()
                item["start_time"] = _format_minutes(slot_start)
                item["end_time"] = _format_minutes(slot_start + dur)
                rescheduled.append(item)
                slot_start += dur + break_len
                used += dur + break_len
                idx += 1

            cursor_date += timedelta(days=1)

        # Overflow topics remain flagged as unscheduled if semester window is full
        overflow = [
            {"subject": s.get("subject"), "topic": s.get("topic"), "duration_minutes": s.get("duration_minutes")}
            for s in pending_sessions[idx:]
        ]

        if not rescheduled and not completed_sessions:
            raise ValidationError("No sessions fit. Choose an earlier date or generate a longer plan.")
        new_plan_id = str(uuid.uuid4())
        new_version = int(current_plan.get("version", 1)) + 1

        all_new_sessions = [
            {**s, "id": str(uuid.uuid4()), "plan_id": new_plan_id, "owner_id": owner_id}
            for s in (completed_sessions + rescheduled)
        ]

        new_plan = self.plans.create(
            {
                **{k: v for k, v in current_plan.items() if k not in {"id", "created_at", "updated_at"}},
                "version": new_version,
                "previous_plan_id": current_plan["id"],
                "is_current": False,
                "reschedule_reason": request.reason,
                "preserved_completed_count": len(completed_sessions),
                "rescheduled_count": len(rescheduled),
                "unscheduled_topics": overflow,
                "total_sessions": len(all_new_sessions),
                "total_hours": round(sum(int(s.get("duration_minutes", 0)) for s in all_new_sessions) / 60.0, 2),
            },
            doc_id=new_plan_id,
        )
        self.sessions.batch_create(all_new_sessions)
        new_plan = self.plans.update(new_plan_id, {"is_current": True})
        self.plans.update(current_plan["id"], {"is_current": False})

        return {
            "plan": new_plan,
            "preserved_completed_sessions": len(completed_sessions),
            "rescheduled_sessions": len(rescheduled),
            "overflow_topics": overflow,
            "sessions": all_new_sessions,
        }
