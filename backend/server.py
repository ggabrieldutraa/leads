from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
import secrets
from datetime import datetime, timezone, timedelta
from typing import List, Optional

import bcrypt
import jwt
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, status
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr, ConfigDict


# ============ Setup ============
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="NINJA CRM API")
api_router = APIRouter(prefix="/api")

JWT_ALGORITHM = "HS256"
JWT_SECRET = os.environ["JWT_SECRET"]
STAGES = ["prospeccao", "contato", "proposta", "negociacao", "fechado", "perdido"]


# ============ Helpers ============
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))


def create_access_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + timedelta(hours=12),
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def create_refresh_token(user_id: str) -> str:
    payload = {
        "sub": user_id,
        "exp": datetime.now(timezone.utc) + timedelta(days=7),
        "type": "refresh",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def set_auth_cookies(response: Response, access: str, refresh: str):
    response.set_cookie("access_token", access, httponly=True, secure=True, samesite="none", max_age=43200, path="/")
    response.set_cookie("refresh_token", refresh, httponly=True, secure=True, samesite="none", max_age=604800, path="/")


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Não autenticado")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Token inválido")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="Usuário não encontrado")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ============ Models ============
class UserPublic(BaseModel):
    id: str
    email: str
    name: str
    role: str
    created_at: str


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    name: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class LeadCreate(BaseModel):
    name: str
    email: Optional[str] = ""
    phone: Optional[str] = ""
    company: Optional[str] = ""
    value: float = 0.0
    stage: str = "prospeccao"
    referrer_name: Optional[str] = ""
    referral_paid: bool = False
    notes: Optional[str] = ""


class LeadUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    value: Optional[float] = None
    stage: Optional[str] = None
    referrer_name: Optional[str] = None
    referral_paid: Optional[bool] = None
    notes: Optional[str] = None
    owner_id: Optional[str] = None


class NoteCreate(BaseModel):
    content: str


class TaskCreate(BaseModel):
    title: str
    description: Optional[str] = ""
    due_date: str  # ISO
    lead_id: Optional[str] = None
    assignee_id: Optional[str] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    due_date: Optional[str] = None
    completed: Optional[bool] = None
    lead_id: Optional[str] = None
    assignee_id: Optional[str] = None


# ============ Auth Endpoints ============
@api_router.post("/auth/register")
async def register(payload: RegisterRequest, response: Response):
    email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    user = {
        "id": str(uuid.uuid4()),
        "email": email,
        "password_hash": hash_password(payload.password),
        "name": payload.name.strip(),
        "role": "member",
        "created_at": now_iso(),
    }
    await db.users.insert_one(user)
    access = create_access_token(user["id"], user["email"])
    refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, refresh)
    user.pop("password_hash")
    user.pop("_id", None)
    return user


@api_router.post("/auth/login")
async def login(payload: LoginRequest, response: Response, request: Request):
    email = payload.email.lower().strip()
    ip = request.client.host if request.client else "unknown"
    identifier = f"{ip}:{email}"
    attempt = await db.login_attempts.find_one({"identifier": identifier})
    if attempt and attempt.get("locked_until"):
        if datetime.fromisoformat(attempt["locked_until"]) > datetime.now(timezone.utc):
            raise HTTPException(status_code=429, detail="Muitas tentativas. Tente novamente em 15 minutos.")

    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        count = (attempt.get("count", 0) if attempt else 0) + 1
        update = {"identifier": identifier, "count": count}
        if count >= 5:
            update["locked_until"] = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
        await db.login_attempts.update_one({"identifier": identifier}, {"$set": update}, upsert=True)
        raise HTTPException(status_code=401, detail="Email ou senha inválidos")

    await db.login_attempts.delete_one({"identifier": identifier})
    access = create_access_token(user["id"], user["email"])
    refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, refresh)
    user.pop("password_hash")
    user.pop("_id", None)
    return user


@api_router.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    response.delete_cookie("refresh_token", path="/")
    return {"ok": True}


@api_router.get("/auth/me")
async def me(user: dict = Depends(get_current_user)):
    return user


@api_router.post("/auth/refresh")
async def refresh_token(request: Request, response: Response):
    rt = request.cookies.get("refresh_token")
    if not rt:
        raise HTTPException(status_code=401, detail="Sem refresh token")
    try:
        payload = jwt.decode(rt, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Token inválido")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="Usuário não encontrado")
        access = create_access_token(user["id"], user["email"])
        response.set_cookie("access_token", access, httponly=True, secure=True, samesite="none", max_age=43200, path="/")
        return {"ok": True}
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")


# ============ Users / Team ============
@api_router.get("/users")
async def list_users(user: dict = Depends(get_current_user)):
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(500)
    return users


# ============ Leads ============
@api_router.get("/leads")
async def list_leads(user: dict = Depends(get_current_user)):
    leads = await db.leads.find({}, {"_id": 0}).sort("created_at", -1).to_list(2000)
    return leads


@api_router.post("/leads")
async def create_lead(payload: LeadCreate, user: dict = Depends(get_current_user)):
    if payload.stage not in STAGES:
        raise HTTPException(status_code=400, detail="Etapa inválida")
    lead = payload.model_dump()
    lead.update({
        "id": str(uuid.uuid4()),
        "owner_id": user["id"],
        "owner_name": user["name"],
        "created_at": now_iso(),
        "updated_at": now_iso(),
    })
    await db.leads.insert_one(lead)
    lead.pop("_id", None)
    return lead


@api_router.get("/leads/{lead_id}")
async def get_lead(lead_id: str, user: dict = Depends(get_current_user)):
    lead = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    return lead


@api_router.patch("/leads/{lead_id}")
async def update_lead(lead_id: str, payload: LeadUpdate, user: dict = Depends(get_current_user)):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if "stage" in updates and updates["stage"] not in STAGES:
        raise HTTPException(status_code=400, detail="Etapa inválida")
    updates["updated_at"] = now_iso()
    result = await db.leads.update_one({"id": lead_id}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    lead = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    return lead


@api_router.delete("/leads/{lead_id}")
async def delete_lead(lead_id: str, user: dict = Depends(get_current_user)):
    await db.leads.delete_one({"id": lead_id})
    await db.notes.delete_many({"lead_id": lead_id})
    await db.tasks.delete_many({"lead_id": lead_id})
    return {"ok": True}


# ============ Notes ============
@api_router.get("/leads/{lead_id}/notes")
async def list_notes(lead_id: str, user: dict = Depends(get_current_user)):
    notes = await db.notes.find({"lead_id": lead_id}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return notes


@api_router.post("/leads/{lead_id}/notes")
async def add_note(lead_id: str, payload: NoteCreate, user: dict = Depends(get_current_user)):
    note = {
        "id": str(uuid.uuid4()),
        "lead_id": lead_id,
        "content": payload.content,
        "user_id": user["id"],
        "user_name": user["name"],
        "created_at": now_iso(),
    }
    await db.notes.insert_one(note)
    note.pop("_id", None)
    return note


# ============ Tasks ============
@api_router.get("/tasks")
async def list_tasks(user: dict = Depends(get_current_user)):
    tasks = await db.tasks.find({}, {"_id": 0}).sort("due_date", 1).to_list(2000)
    return tasks


@api_router.post("/tasks")
async def create_task(payload: TaskCreate, user: dict = Depends(get_current_user)):
    task = payload.model_dump()
    task.update({
        "id": str(uuid.uuid4()),
        "completed": False,
        "created_by": user["id"],
        "created_by_name": user["name"],
        "created_at": now_iso(),
    })
    if not task.get("assignee_id"):
        task["assignee_id"] = user["id"]
    await db.tasks.insert_one(task)
    task.pop("_id", None)
    return task


@api_router.patch("/tasks/{task_id}")
async def update_task(task_id: str, payload: TaskUpdate, user: dict = Depends(get_current_user)):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    result = await db.tasks.update_one({"id": task_id}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Tarefa não encontrada")
    task = await db.tasks.find_one({"id": task_id}, {"_id": 0})
    return task


@api_router.delete("/tasks/{task_id}")
async def delete_task(task_id: str, user: dict = Depends(get_current_user)):
    await db.tasks.delete_one({"id": task_id})
    return {"ok": True}


# ============ Dashboard ============
@api_router.get("/dashboard/metrics")
async def dashboard_metrics(user: dict = Depends(get_current_user)):
    leads = await db.leads.find({}, {"_id": 0}).to_list(5000)
    total = len(leads)
    by_stage = {s: 0 for s in STAGES}
    total_value = 0.0
    won_value = 0.0
    pending_referral_payouts = 0
    for l in leads:
        by_stage[l.get("stage", "prospeccao")] = by_stage.get(l.get("stage", "prospeccao"), 0) + 1
        total_value += float(l.get("value", 0) or 0)
        if l.get("stage") == "fechado":
            won_value += float(l.get("value", 0) or 0)
        if l.get("referrer_name") and not l.get("referral_paid"):
            pending_referral_payouts += 1
    won = by_stage.get("fechado", 0)
    conversion_rate = (won / total * 100.0) if total else 0.0

    # Top referrers
    referrer_counts: dict = {}
    for l in leads:
        ref = (l.get("referrer_name") or "").strip()
        if ref:
            referrer_counts[ref] = referrer_counts.get(ref, 0) + 1
    top_referrers = sorted(
        [{"name": k, "count": v} for k, v in referrer_counts.items()],
        key=lambda x: x["count"], reverse=True
    )[:5]

    # Team performance
    team_perf: dict = {}
    for l in leads:
        owner = l.get("owner_name", "—")
        team_perf.setdefault(owner, {"name": owner, "total": 0, "won": 0, "value": 0.0})
        team_perf[owner]["total"] += 1
        team_perf[owner]["value"] += float(l.get("value", 0) or 0)
        if l.get("stage") == "fechado":
            team_perf[owner]["won"] += 1
    team = sorted(team_perf.values(), key=lambda x: x["won"], reverse=True)

    return {
        "total_leads": total,
        "by_stage": by_stage,
        "conversion_rate": round(conversion_rate, 1),
        "total_value": round(total_value, 2),
        "won_value": round(won_value, 2),
        "pending_referral_payouts": pending_referral_payouts,
        "top_referrers": top_referrers,
        "team": team,
    }


# ============ Startup ============
@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.leads.create_index("stage")
    await db.notes.create_index("lead_id")
    await db.tasks.create_index("due_date")
    await db.login_attempts.create_index("identifier")
    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL", "admin@ninja.com")
    admin_password = os.environ.get("ADMIN_PASSWORD", "ninja2026")
    existing = await db.users.find_one({"email": admin_email})
    if not existing:
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "email": admin_email,
            "password_hash": hash_password(admin_password),
            "name": "Admin Ninja",
            "role": "admin",
            "created_at": now_iso(),
        })
    elif not verify_password(admin_password, existing["password_hash"]):
        await db.users.update_one(
            {"email": admin_email},
            {"$set": {"password_hash": hash_password(admin_password)}}
        )


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)
