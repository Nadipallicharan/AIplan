"""Daily code practice and accepted study connections."""
from datetime import date, datetime, timezone
from typing import Literal
from fastapi import APIRouter
from pydantic import BaseModel, Field
from app.api.v1.studio import User, DB, ok, lock, profile, save, structured, context, Source
from app.core.exceptions import AppException, ValidationError, AuthorizationError
from app.database.repositories.collections import CodingChallengeRepository
from app.services.partner_service import PartnerService, _public_profile_view

router=APIRouter(prefix="/studio", tags=["Practice and connections"])


class Daily(BaseModel):
    day: date
    track: Literal["placement","college"]="placement"
    goal: str | None = Field(None,min_length=3,max_length=140)


class Case(BaseModel):
    input: str = Field(max_length=2000)
    expected_output: str = Field(min_length=1,max_length=2000)


class Problem(BaseModel):
    title: str = Field(min_length=2,max_length=130)
    description: str = Field(min_length=10,max_length=2000)
    input_format: str = Field(max_length=400)
    output_format: str = Field(max_length=400)
    difficulty: Literal["beginner","intermediate","advanced"]
    cases: list[Case] = Field(min_length=3,max_length=6)


class Pair(BaseModel):
    questions: list[Problem] = Field(min_length=2,max_length=2)


def local_pair(day):
    bank=[
        ("Second highest","Print the second largest distinct number, or NONE if it does not exist.",["4","NONE","-2"]),
        ("Distinct count","Count the number of distinct values.",["3","1","3"]),
        ("Positive sum","Sum the strictly positive values. Print 0 if there are none.",["13","6","0"]),
        ("Longest increasing run","Print the length of the longest contiguous strictly increasing run.",["2","1","2"]),
        ("First unique","Print the first number occurring exactly once or NONE.",["4","NONE","-2"]),
        ("Best subarray","Print the largest sum of any nonempty contiguous subarray.",["13","6","-1"]),
        ("Equal pairs","Count pairs of indices i < j with equal values.",["1","3","1"]),
        ("Strict leaders","Count values strictly greater than every value to their right. Include the last.",["1","1","2"]),
    ]
    result=[]
    for i in (day.toordinal()%len(bank),(day.toordinal()+3)%len(bank)):
        title,task,answers=bank[i]
        result.append(dict(title=title,description=task,input_format="One line of 1 to 10000 space-separated integers.",output_format="Print a single answer.",difficulty="intermediate",
            cases=[dict(input=x,expected_output=y) for x,y in zip(["4 2 2 5","2 2 2","-2 -1 -3 -3"],answers)]))
    return result


@router.post("/daily")
async def daily(payload:Daily,user:User,db:DB):
    if abs((payload.day-date.today()).days)>1:
        raise ValidationError("Check your device date.")
    repo=CodingChallengeRepository(db)
    async with lock(user.uid):
        record=profile(db,user.uid)
        college=payload.track=="college"
        goal_key="college_goal" if college else "coding_goal"
        batch_key="college_daily" if college else "daily_set"
        goal=(payload.goal or record.get(goal_key) or ("First year programming practical exam" if college else "Placement interview preparation")).strip()
        if len(goal)<3:
            raise ValidationError("Describe a role or skill.")
        day=payload.day.isoformat()
        last=record.get(batch_key,{})
        if last.get("day")==day and last.get("goal")==goal:
            return ok(last)
        topics=["arrays and prefix sums","strings and maps","two pointers","sorting and binary search","stacks and queues","greedy algorithms","dynamic programming"]
        if college:
            topics=["conditionals","loops","functions","arrays","strings","recursion","matrices"]
        topic=topics[payload.day.toordinal()%len(topics)]
        material=context(Source(topic=("College programming exam for " if college else "Coding interview for ")+goal),user,db)
        prompt=("Write two original programming challenges appropriate for the target role. "
                "Do not claim they are real employer questions. One warm up and one harder. "
                "Both must work in Python, C, Java and C++ using standard input and output. "
                "Return JSON {questions:[{title,description,input_format,output_format,difficulty,cases:[{input,expected_output}]}]}. "
                "Use beginner, intermediate or advanced. Include 4 distinct verified small cases per question as strings. "
                "Exactly one deterministic output per input. No solutions. "
                f"Daily theme {topic} on {day}. Avoid repeating {[x['title'] for x in last.get('items',[])]}.\n"+material)
        if college:
            prompt=prompt.replace("target role","college syllabus and practical exam")
        generated=True
        try:
            problems=(await structured(prompt,Pair))["questions"]
            if problems[0]["title"]==problems[1]["title"]:
                raise ValidationError("Duplicate question")
        except AppException:
            from app.services.problem_bank import BANK
            bank=[v for v in BANK.values() if v["track"]==payload.track]
            items=[{k:v for k,v in bank[(payload.day.toordinal()+offset)%len(bank)].items()
                    if k!="hidden_test_cases"} for offset in (0,5)]
            result=dict(day=day,goal=goal,items=items,generated=False)
            save(db,user.uid,**{batch_key:result,goal_key:goal})
            return ok(result)
        items=[]
        for q in problems:
            cases=q.pop("cases")
            q["examples"]=[{"input":cases[0]["input"],"output":cases[0]["expected_output"]}]
            saved=repo.create({**q,"owner_id":user.uid,"topic":topic if generated else "Arrays","hidden_test_cases":cases[1:]})
            items.append({**q,"id":saved["id"]})
        result=dict(day=day,goal=goal,items=items,generated=generated)
        save(db,user.uid,**{batch_key:result,goal_key:goal})
        return ok(result)


@router.get("/connections")
def connections(user:User,db:DB):
    service=PartnerService(db)
    items=[]
    for field,other in [("requester_id","recipient_id"),("recipient_id","requester_id")]:
        rows,_=service.matches.list_where([(field,"==",user.uid)],limit=100)
        for row in rows:
            if row["status"] not in ("pending","accepted"):
                continue
            person=service.profiles.get_by_id(row[other])
            if person:
                items.append(dict(id=row["id"],partner=_public_profile_view(person),incoming=field=="recipient_id",
                                  status=row["status"],message=row.get("message","")))
    return ok({"items":items,"profile":service.profiles.get_by_id(user.uid)})


def match_for(service,uid,match):
    row=service.matches.get_or_404(match)
    if uid not in (row["requester_id"],row["recipient_id"]):
        raise AuthorizationError("This conversation is private.")
    return row


@router.get("/connections/{match}")
def messages(match:str,user:User,db:DB):
    row=match_for(PartnerService(db),user.uid,match)
    if row["status"]!="accepted":
        raise AuthorizationError("Connect first.")
    return ok({"items":[{"mine":x["author"]==user.uid,"text":x["text"],"sent":x["sent"]} for x in row.get("discussion",[])]})


class Post(BaseModel):
    text:str=Field(min_length=1,max_length=2000)


@router.post("/connections/{match}")
async def post(match:str,payload:Post,user:User,db:DB):
    service=PartnerService(db)
    async with lock(match):
        row=match_for(service,user.uid,match)
        if row["status"]!="accepted":
            raise AuthorizationError("Connect first.")
        if not payload.text.strip():
            raise ValidationError("Write a message first.")
        entry=dict(author=user.uid,text=payload.text.strip(),sent=datetime.now(timezone.utc).isoformat())
        service.matches.update(match,{"discussion":[*row.get("discussion",[])[-99:],entry]})
    return ok({"sent":True})


@router.delete("/connections/{match}")
async def dismiss(match:str,user:User,db:DB):
    service=PartnerService(db)
    async with lock(match):
        row=match_for(service,user.uid,match)
        if row["status"]!="pending":
            raise ValidationError("Only pending invitations can be dismissed.")
        service.matches.delete(match)
    return ok({"removed":True})
