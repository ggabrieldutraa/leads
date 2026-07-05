from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import os
import uuid
import logging
from datetime import datetime, timezone, timedelta
from typing import List, Optional

import bcrypt
import jwt
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr


# ============ Setup ============
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI(title="NINJA CRM API")
api_router = APIRouter(prefix="/api")

JWT_ALGORITHM = "HS256"
JWT_SECRET = os.environ["JWT_SECRET"]
STAGES = ["prospeccao", "contato", "proposta", "negociacao", "fechado", "perdido"]
ROLES = ["admin", "vendedor", "visualizador"]
DEFAULT_HOW_FOUND = [
    {"label": "Recomendação", "requires_referrer": False},
    {"label": "Google", "requires_referrer": False},
    {"label": "Instagram", "requires_referrer": False},
    {"label": "Indicação", "requires_referrer": True},
    {"label": "Outro", "requires_referrer": False},
]


# ============ Helpers ============
def hash_password(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()


def verify_password(p: str, h: str) -> bool:
    return bcrypt.checkpw(p.encode(), h.encode())


def create_access_token(user_id: str, email: str) -> str:
    return jwt.encode(
        {"sub": user_id, "email": email, "exp": datetime.now(timezone.utc) + timedelta(hours=12), "type": "access"},
        JWT_SECRET, algorithm=JWT_ALGORITHM,
    )


def create_refresh_token(user_id: str) -> str:
    return jwt.encode(
        {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(days=7), "type": "refresh"},
        JWT_SECRET, algorithm=JWT_ALGORITHM,
    )


def set_auth_cookies(response: Response, access: str, refresh: str):
    response.set_cookie("access_token", access, httponly=True, secure=True, samesite="none", max_age=43200, path="/")
    response.set_cookie("refresh_token", refresh, httponly=True, secure=True, samesite="none", max_age=604800, path="/")


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Não autenticado")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        if payload.get("type") != "access":
            raise HTTPException(status_code=401, detail="Token inválido")
        user = await db.users.find_one({"id": payload["sub"]}, {"_id": 0, "password_hash": 0})
        if not user:
            raise HTTPException(status_code=401, detail="Usuário não encontrado")
        if user.get("status") != "active":
            raise HTTPException(status_code=403, detail="Conta inativa ou aguardando aprovação")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expirado")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Token inválido")


def require_admin(user: dict) -> None:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Apenas administradores")


# ============ Models ============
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
    stage: str = "prospeccao"
    how_found: Optional[str] = ""
    referrer_name: Optional[str] = ""
    referral_paid: bool = False
    notes: Optional[str] = ""


class LeadUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    stage: Optional[str] = None
    how_found: Optional[str] = None
    referrer_name: Optional[str] = None
    referral_paid: Optional[bool] = None
    owner_id: Optional[str] = None
    owner_name: Optional[str] = None


class PublicLeadCreate(BaseModel):
    name: str
    email: Optional[str] = ""
    phone: Optional[str] = ""
    company: Optional[str] = ""
    how_found: Optional[str] = ""
    referrer_name: Optional[str] = ""
    message: Optional[str] = ""


class NoteCreate(BaseModel):
    content: str


class TaskCreate(BaseModel):
    title: str
    description: Optional[str] = ""
    due_date: str
    lead_id: Optional[str] = None
    assignee_id: Optional[str] = None


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    due_date: Optional[str] = None
    completed: Optional[bool] = None
    lead_id: Optional[str] = None
    assignee_id: Optional[str] = None


class UserPrefsUpdate(BaseModel):
    notify_email: Optional[bool] = None
    notify_whatsapp: Optional[bool] = None
    whatsapp_number: Optional[str] = None
    name: Optional[str] = None


class HowFoundOption(BaseModel):
    label: str
    requires_referrer: bool = False


class HowFoundUpdate(BaseModel):
    options: List[HowFoundOption]


class AdminUserUpdate(BaseModel):
    role: Optional[str] = None
    status: Optional[str] = None  # active, pending, inactive


# ============ Auth ============
@api_router.post("/auth/register")
async def register(payload: RegisterRequest):
    email = payload.email.lower().strip()
    if await db.users.find_one({"email": email}):
        raise HTTPException(status_code=400, detail="Email já cadastrado")
    user = {
        "id": str(uuid.uuid4()),
        "email": email,
        "password_hash": hash_password(payload.password),
        "name": payload.name.strip(),
        "role": "vendedor",
        "status": "pending",
        "notify_email": True,
        "notify_whatsapp": False,
        "whatsapp_number": "",
        "created_at": now_iso(),
    }
    await db.users.insert_one(user)
    return {"ok": True, "message": "Cadastro enviado! Aguarde aprovação de um administrador para acessar."}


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
        upd = {"identifier": identifier, "count": count}
        if count >= 5:
            upd["locked_until"] = (datetime.now(timezone.utc) + timedelta(minutes=15)).isoformat()
        await db.login_attempts.update_one({"identifier": identifier}, {"$set": upd}, upsert=True)
        raise HTTPException(status_code=401, detail="Email ou senha inválidos")

    if user.get("status") == "pending":
        raise HTTPException(status_code=403, detail="Sua conta está aguardando aprovação de um administrador.")
    if user.get("status") == "inactive":
        raise HTTPException(status_code=403, detail="Sua conta está desativada. Contate um administrador.")

    await db.login_attempts.delete_one({"identifier": identifier})
    access = create_access_token(user["id"], user["email"])
    refresh = create_refresh_token(user["id"])
    set_auth_cookies(response, access, refresh)
    user.pop("password_hash", None)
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


# ============ User self ============
@api_router.patch("/users/me")
async def update_me(payload: UserPrefsUpdate, user: dict = Depends(get_current_user)):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if updates:
        await db.users.update_one({"id": user["id"]}, {"$set": updates})
        if "name" in updates:
            await db.leads.update_many({"owner_id": user["id"]}, {"$set": {"owner_name": updates["name"]}})
            await db.tasks.update_many({"assignee_id": user["id"]}, {"$set": {"assignee_name": updates["name"]}})
    u = await db.users.find_one({"id": user["id"]}, {"_id": 0, "password_hash": 0})
    return u


@api_router.get("/users")
async def list_users(user: dict = Depends(get_current_user)):
    users = await db.users.find({"status": "active"}, {"_id": 0, "password_hash": 0}).to_list(500)
    return users


# ============ Settings: How Found options ============
async def get_how_found_options() -> List[dict]:
    doc = await db.settings.find_one({"_id": "how_found"})
    if not doc:
        return [o.copy() for o in DEFAULT_HOW_FOUND]
    return doc.get("options", [])


@api_router.get("/settings/how-found")
async def settings_how_found():
    return await get_how_found_options()


@api_router.put("/admin/settings/how-found")
async def admin_update_how_found(payload: HowFoundUpdate, user: dict = Depends(get_current_user)):
    require_admin(user)
    # validate: non-empty unique labels
    seen = set()
    cleaned = []
    for opt in payload.options:
        label = opt.label.strip()
        if not label:
            continue
        key = label.lower()
        if key in seen:
            raise HTTPException(status_code=400, detail=f"Opção duplicada: {label}")
        seen.add(key)
        cleaned.append({"label": label, "requires_referrer": bool(opt.requires_referrer)})
    if not cleaned:
        raise HTTPException(status_code=400, detail="Pelo menos uma opção é obrigatória")
    await db.settings.update_one(
        {"_id": "how_found"},
        {"$set": {"options": cleaned, "updated_at": now_iso()}},
        upsert=True,
    )
    return cleaned


# ============ Admin: user management ============
@api_router.get("/admin/users")
async def admin_list_users(user: dict = Depends(get_current_user)):
    require_admin(user)
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(1000)
    return users


@api_router.patch("/admin/users/{user_id}")
async def admin_update_user(user_id: str, payload: AdminUserUpdate, user: dict = Depends(get_current_user)):
    require_admin(user)
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if "role" in updates and updates["role"] not in ROLES:
        raise HTTPException(status_code=400, detail="Papel inválido")
    if "status" in updates and updates["status"] not in ["active", "pending", "inactive"]:
        raise HTTPException(status_code=400, detail="Status inválido")
    result = await db.users.update_one({"id": user_id}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Usuário não encontrado")
    u = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    return u


@api_router.delete("/admin/users/{user_id}")
async def admin_delete_user(user_id: str, user: dict = Depends(get_current_user)):
    require_admin(user)
    if user_id == user["id"]:
        raise HTTPException(status_code=400, detail="Não é possível excluir você mesmo")
    await db.users.delete_one({"id": user_id})
    return {"ok": True}


# ============ Leads (role-based) ============
def lead_query_for(user: dict) -> dict:
    role = user.get("role")
    if role == "vendedor":
        return {"owner_id": user["id"]}
    return {}  # admin and visualizador see all


def can_edit_lead(user: dict, lead: dict) -> bool:
    role = user.get("role")
    if role == "admin":
        return True
    if role == "visualizador":
        return False
    if role == "vendedor":
        return lead.get("owner_id") == user["id"]
    return False


@api_router.get("/leads")
async def list_leads(user: dict = Depends(get_current_user)):
    q = lead_query_for(user)
    leads = await db.leads.find(q, {"_id": 0}).sort("created_at", -1).to_list(2000)
    return leads


@api_router.post("/leads")
async def create_lead(payload: LeadCreate, user: dict = Depends(get_current_user)):
    if user.get("role") == "visualizador":
        raise HTTPException(status_code=403, detail="Sem permissão")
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
    if user.get("role") == "vendedor" and lead.get("owner_id") != user["id"]:
        raise HTTPException(status_code=403, detail="Sem acesso a este lead")
    return lead


@api_router.patch("/leads/{lead_id}")
async def update_lead(lead_id: str, payload: LeadUpdate, user: dict = Depends(get_current_user)):
    lead = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    if not can_edit_lead(user, lead):
        raise HTTPException(status_code=403, detail="Sem permissão para editar")
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if "stage" in updates and updates["stage"] not in STAGES:
        raise HTTPException(status_code=400, detail="Etapa inválida")
    # only admin can transfer ownership
    if ("owner_id" in updates or "owner_name" in updates) and user.get("role") != "admin":
        updates.pop("owner_id", None)
        updates.pop("owner_name", None)
    updates["updated_at"] = now_iso()
    await db.leads.update_one({"id": lead_id}, {"$set": updates})
    return await db.leads.find_one({"id": lead_id}, {"_id": 0})


@api_router.delete("/leads/{lead_id}")
async def delete_lead(lead_id: str, user: dict = Depends(get_current_user)):
    lead = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    if not can_edit_lead(user, lead):
        raise HTTPException(status_code=403, detail="Sem permissão")
    await db.leads.delete_one({"id": lead_id})
    await db.notes.delete_many({"lead_id": lead_id})
    await db.tasks.delete_many({"lead_id": lead_id})
    return {"ok": True}


# ============ Public capture ============
@api_router.post("/public/leads")
async def public_create_lead(payload: PublicLeadCreate):
    # Assign to first admin as owner
    admin = await db.users.find_one({"role": "admin", "status": "active"})
    owner_id = admin["id"] if admin else None
    owner_name = admin["name"] if admin else "—"
    lead = {
        "id": str(uuid.uuid4()),
        "name": payload.name,
        "email": payload.email,
        "phone": payload.phone,
        "company": payload.company,
        "stage": "prospeccao",
        "how_found": payload.how_found,
        "referrer_name": payload.referrer_name,
        "referral_paid": False,
        "owner_id": owner_id,
        "owner_name": owner_name,
        "source": "captacao_publica",
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    await db.leads.insert_one(lead)
    if payload.message:
        await db.notes.insert_one({
            "id": str(uuid.uuid4()),
            "lead_id": lead["id"],
            "content": f"[Mensagem da captação pública] {payload.message}",
            "user_id": "public",
            "user_name": "Captação Pública",
            "created_at": now_iso(),
        })
    return {"ok": True, "message": "Recebemos seu contato! Em breve falaremos com você."}


# ============ Notes ============
@api_router.get("/leads/{lead_id}/notes")
async def list_notes(lead_id: str, user: dict = Depends(get_current_user)):
    lead = await db.leads.find_one({"id": lead_id})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    if user.get("role") == "vendedor" and lead.get("owner_id") != user["id"]:
        raise HTTPException(status_code=403, detail="Sem acesso")
    notes = await db.notes.find({"lead_id": lead_id}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return notes


@api_router.post("/leads/{lead_id}/notes")
async def add_note(lead_id: str, payload: NoteCreate, user: dict = Depends(get_current_user)):
    if user.get("role") == "visualizador":
        raise HTTPException(status_code=403, detail="Sem permissão")
    lead = await db.leads.find_one({"id": lead_id})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead não encontrado")
    if user.get("role") == "vendedor" and lead.get("owner_id") != user["id"]:
        raise HTTPException(status_code=403, detail="Sem acesso")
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
    role = user.get("role")
    q = {} if role in ("admin", "visualizador") else {"$or": [{"assignee_id": user["id"]}, {"created_by": user["id"]}]}
    tasks = await db.tasks.find(q, {"_id": 0}).sort("due_date", 1).to_list(2000)
    return tasks


@api_router.post("/tasks")
async def create_task(payload: TaskCreate, user: dict = Depends(get_current_user)):
    if user.get("role") == "visualizador":
        raise HTTPException(status_code=403, detail="Sem permissão")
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
    if user.get("role") == "visualizador":
        raise HTTPException(status_code=403, detail="Sem permissão")
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    result = await db.tasks.update_one({"id": task_id}, {"$set": updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Tarefa não encontrada")
    return await db.tasks.find_one({"id": task_id}, {"_id": 0})


@api_router.delete("/tasks/{task_id}")
async def delete_task(task_id: str, user: dict = Depends(get_current_user)):
    if user.get("role") == "visualizador":
        raise HTTPException(status_code=403, detail="Sem permissão")
    await db.tasks.delete_one({"id": task_id})
    return {"ok": True}


# ============ Dashboard (no values) ============
@api_router.get("/dashboard/metrics")
async def dashboard_metrics(user: dict = Depends(get_current_user)):
    q = lead_query_for(user)
    leads = await db.leads.find(q, {"_id": 0}).to_list(5000)
    total = len(leads)
    by_stage = {s: 0 for s in STAGES}
    pending_referral_payouts = 0
    new_this_week = 0
    week_ago = datetime.now(timezone.utc) - timedelta(days=7)
    for l in leads:
        by_stage[l.get("stage", "prospeccao")] = by_stage.get(l.get("stage", "prospeccao"), 0) + 1
        if l.get("referrer_name") and not l.get("referral_paid"):
            pending_referral_payouts += 1
        try:
            if datetime.fromisoformat(l.get("created_at", "")) >= week_ago:
                new_this_week += 1
        except Exception:
            pass

    won = by_stage.get("fechado", 0)
    in_negotiation = by_stage.get("negociacao", 0) + by_stage.get("proposta", 0)
    decided = won + by_stage.get("perdido", 0)
    conversion_rate = (won / decided * 100.0) if decided else 0.0

    # Source breakdown
    source_counts: dict = {}
    for l in leads:
        s = (l.get("how_found") or "Não informado").strip() or "Não informado"
        source_counts[s] = source_counts.get(s, 0) + 1
    sources = sorted([{"name": k, "count": v} for k, v in source_counts.items()], key=lambda x: x["count"], reverse=True)

    # Top referrers
    ref_counts: dict = {}
    for l in leads:
        ref = (l.get("referrer_name") or "").strip()
        if ref:
            ref_counts[ref] = ref_counts.get(ref, 0) + 1
    top_referrers = sorted([{"name": k, "count": v} for k, v in ref_counts.items()], key=lambda x: x["count"], reverse=True)[:5]

    # Team
    team_perf: dict = {}
    for l in leads:
        owner = l.get("owner_name", "—")
        team_perf.setdefault(owner, {"name": owner, "total": 0, "won": 0})
        team_perf[owner]["total"] += 1
        if l.get("stage") == "fechado":
            team_perf[owner]["won"] += 1
    team = sorted(team_perf.values(), key=lambda x: x["won"], reverse=True)

    pending_users = await db.users.count_documents({"status": "pending"}) if user.get("role") == "admin" else 0

    return {
        "total_leads": total,
        "by_stage": by_stage,
        "contracts_won": won,
        "in_negotiation": in_negotiation,
        "conversion_rate": round(conversion_rate, 1),
        "pending_referral_payouts": pending_referral_payouts,
        "new_this_week": new_this_week,
        "sources": sources,
        "top_referrers": top_referrers,
        "team": team,
        "pending_users": pending_users,
    }


# ============ Startup ============
@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.leads.create_index("stage")
    await db.leads.create_index("owner_id")
    await db.notes.create_index("lead_id")
    await db.tasks.create_index("due_date")
    await db.login_attempts.create_index("identifier")

    # Seed default how_found options
    if not await db.settings.find_one({"_id": "how_found"}):
        await db.settings.insert_one({
            "_id": "how_found",
            "options": [o.copy() for o in DEFAULT_HOW_FOUND],
            "updated_at": now_iso(),
        })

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
            "status": "active",
            "notify_email": True,
            "notify_whatsapp": False,
            "whatsapp_number": "",
            "created_at": now_iso(),
        })
    else:
        upd = {}
        if not verify_password(admin_password, existing["password_hash"]):
            upd["password_hash"] = hash_password(admin_password)
        if existing.get("status") != "active":
            upd["status"] = "active"
        if existing.get("role") != "admin":
            upd["role"] = "admin"
        if upd:
            await db.users.update_one({"email": admin_email}, {"$set": upd})
    # Backfill: any user without status -> active (existing accounts pre-update)
    await db.users.update_many({"status": {"$exists": False}}, {"$set": {"status": "active"}})
    await db.users.update_many({"role": {"$exists": False}}, {"$set": {"role": "vendedor"}})
    # Migrate legacy role "member" -> "vendedor"
    await db.users.update_many({"role": "member"}, {"$set": {"role": "vendedor"}})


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

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
