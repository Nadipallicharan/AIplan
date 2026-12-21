"""Membership-gated single-process room events and peer signaling."""
import asyncio
import json
import time
import uuid
from collections import defaultdict
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from app.core.config import get_settings
from app.database.firebase import get_firebase_manager
from app.database.supabase_client import get_supabase_manager
from app.database.repositories.collections import RoomMemberRepository, StudyRoomRepository, LearningProfileRepository
from app.middleware.rate_limiter import SlidingWindowRateLimiter

router = APIRouter(prefix="/rooms", tags=["Live study"])
peers = defaultdict(dict)
calls = defaultdict(dict)
shared_points = defaultdict(dict)
answer_keys = {}
locks = [asyncio.Lock() for _ in range(64)]
limit = SlidingWindowRateLimiter(240)


async def publish(room, data, target=None):
    for key, (ws, _) in list(peers.get(room,{}).items()):
        if target and key!=target:
            continue
        try:
            await asyncio.wait_for(ws.send_json(data),2)
        except (WebSocketDisconnect, RuntimeError, OSError, asyncio.TimeoutError):
            peers[room].pop(key,None)


async def presence(room):
    scores = [{"name": name, "xp": shared_points[room][key]}
              for key, (_,name) in peers[room].items() if key in shared_points[room]]
    await publish(room,{"kind":"peers","list":{k:n for k,(_,n) in peers[room].items()},
                        "calls":calls[room],"scores":sorted(scores, key=lambda x:-x["xp"])})


@router.websocket("/{room}/live")
async def live(ws:WebSocket,room:str, db=Depends(get_supabase_manager),firebase=Depends(get_firebase_manager)):
    origin=ws.headers.get("origin")
    if origin and origin not in get_settings().cors_origin_list:
        return await ws.close(1008)
    await ws.accept()
    key=uuid.uuid4().hex
    try:
        token=await asyncio.wait_for(ws.receive_text(),10)
        try:
            claims=await asyncio.to_thread(firebase.verify_id_token,token)
        except Exception:
            return await ws.close(1008)
        uid=claims.get("uid") or claims.get("sub")
        rooms=StudyRoomRepository(db)
        members=RoomMemberRepository(db)
        if not uid or not members.get_membership(room,uid):
            return await ws.close(1008)
        data=rooms.get_or_404(room)
        owner=data["owner_id"]==uid
        name=claims.get("name") or "Student"
        peers[room][key]=(ws,name)
        await ws.send_json({"kind":"welcome","id":key,"owner":owner,"state":data.get("live",{})})
        await presence(room)
        expiry=claims.get("exp",time.time()+3600)
        while time.time()<expiry:
            raw=await asyncio.wait_for(ws.receive_text(),max(1,expiry-time.time()))
            if len(raw)>64000 or not limit.allow(uid)[0]:
                return await ws.close(1008)
            event=json.loads(raw)
            if not isinstance(event,dict) or not await asyncio.to_thread(members.get_membership,room,uid):
                return await ws.close(1008)
            kind=event.get("kind")
            if kind=="leaderboard":
                if event.get("value") is True:
                    profile = LearningProfileRepository(db).get_by_id(uid) or {}
                    shared_points[room][key]=sum(e["xp"] for e in profile.get("events",[]))
                else:
                    shared_points[room].pop(key,None)
                await presence(room)
                continue
            if kind=="signal":
                target=event.get("target")
                if isinstance(target,str) and target in peers[room]:
                    await publish(room,{"kind":"signal","from":key,"value":event.get("value")},target)
                continue
            if kind=="call":
                enabled=event.get("value") is True
                if enabled:
                    calls[room][key]={}
                else:
                    calls[room].pop(key,None)
                await publish(room,{"kind":"call","from":key,"enabled":enabled,"calls":calls[room]})
                continue
            if kind=="media" and key in calls[room] and isinstance(event.get("value"),dict):
                calls[room][key]={k:event["value"].get(k) is True for k in ("muted","camera","presenting","hand")}
                await publish(room,{"kind":"media","calls":calls[room]})
                continue
            if kind=="request_mute" and owner:
                target=event.get("target")
                if isinstance(target,str) and target in calls[room]:
                    await publish(room,{"kind":"request_mute"},target)
                continue
            if kind=="reaction" and event.get("value") in ("👏","👍","💡","❤️"):
                await publish(room,{"kind":"reaction","from":key,"value":event["value"]})
                continue
            async with locks[hash(room)%len(locks)]:
                data=rooms.get_or_404(room)
                state=data.get("live",{})
                if uid in state.get("muted",[]) and not owner:
                    continue
                value=event.get("value")
                if kind=="chat" and isinstance(value,str) and value.strip():
                    state["chat"]=[*state.get("chat",[])[-59:],{"name":name,"text":value[:1500],"peer":key}]
                elif kind=="notes" and isinstance(value,str):
                    state["notes"]=value[:12000]
                elif kind=="excerpt" and isinstance(value,dict) and isinstance(value.get("text"),str):
                    state["excerpt"]={"by":name,"text":value["text"][:2500],
                                      "source":str(value.get("source",""))[:180],"comments":[]}
                elif kind=="comment" and state.get("excerpt") and isinstance(value,str) and value.strip():
                    comments=state["excerpt"]["comments"]
                    state["excerpt"]["comments"]=[*comments[-39:],{"name":name,"text":value[:700]}]
                elif kind=="unshare" and owner:
                    state.pop("excerpt",None)
                elif kind=="line" and isinstance(value,list) and 1<=len(value)<=450 and all(isinstance(pt,list) and len(pt)==2 and all(type(n) in (int,float) and 0<=n<=1 for n in pt) for pt in value):
                    state["lines"]=[*state.get("lines",[])[-79:],value]
                elif kind=="clear" and owner:
                    state["lines"]=[]
                elif kind=="timer" and type(value)==int and 0<=value<=90:
                    state["end"]=time.time()+value*60
                elif kind=="poll" and isinstance(value,dict) and isinstance(value.get("question"),str) and isinstance(value.get("options"),list) and 2<=len(value["options"])<=5:
                    state["poll"]={"question":value["question"][:400],"options":[str(x)[:140] for x in value["options"]],"votes":{}}
                    answer_keys.pop(room,None)
                    correct=value.get("correct")
                    if owner and type(correct)==int and 0<=correct<len(value["options"]):
                        answer_keys[room]=correct
                        state["poll"]["quiz"]=True
                elif kind=="reveal" and owner and room in answer_keys and state.get("poll"):
                    state["poll"]["answer"]=answer_keys.pop(room)
                elif kind=="vote" and state.get("poll") and "answer" not in state["poll"] and type(value)==int and 0<=value<len(state["poll"]["options"]):
                    state["poll"]["votes"][key]=value
                elif kind=="moderate" and owner:
                    state["chat"]=[]
                else:
                    continue
                rooms.update(room,{"live":state})
                await publish(room,{"kind":"state","state":state,"by":key,"action":kind})
    except (WebSocketDisconnect,RuntimeError,OSError,ValueError,asyncio.TimeoutError):
        pass
    finally:
        if room in peers:
            peers[room].pop(key,None)
            calls[room].pop(key,None)
            shared_points[room].pop(key,None)
            if peers[room]:
                await presence(room)
            else:
                peers.pop(room,None)
                calls.pop(room,None)
                shared_points.pop(room,None)
                answer_keys.pop(room,None)
