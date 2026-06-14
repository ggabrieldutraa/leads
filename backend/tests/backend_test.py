"""NINJA CRM Iteration 2 backend tests.

Covers:
- Auth: admin login, pending registration, pending login rejected
- Admin user management: list (admin-only), patch role/status, delete-self blocked, approve flow
- Role-based leads: vendedor sees only own; visualizador cannot create
- Public capture: /api/public/leads creates lead in prospeccao with source=captacao_publica
- Profile: PATCH /api/users/me updates prefs
- Dashboard metrics: new KPIs (contracts_won, conversion_rate, in_negotiation, new_this_week,
  pending_referral_payouts) and no value/currency fields
- Lead how_found field roundtrip
"""
import os
import time
import uuid
import requests
import pytest

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "https://lead-management-26.preview.emergentagent.com").rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@ninja.com"
ADMIN_PASSWORD = "ninja2026"

UNIQUE = uuid.uuid4().hex[:8]


def _norm(e: str) -> str:
    return e.lower().strip()


# ---------- Fixtures ----------
@pytest.fixture(scope="session")
def admin_session():
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, f"Admin login failed: {r.status_code} {r.text}"
    data = r.json()
    assert data["role"] == "admin"
    assert data["status"] == "active"
    return s


@pytest.fixture(scope="session")
def pending_user(admin_session):
    """Register a fresh pending user and return its credentials + id."""
    email = f"TEST_pending_{UNIQUE}@example.com"
    password = "Senha@123"
    name = "TEST Pending"
    r = requests.post(f"{API}/auth/register", json={"email": email, "password": password, "name": name})
    assert r.status_code == 200, f"register failed {r.status_code} {r.text}"
    body = r.json()
    assert body.get("ok") is True
    assert "aprovação" in body.get("message", "").lower() or "pending" in body.get("message", "").lower()

    # Look up user id via admin
    r2 = admin_session.get(f"{API}/admin/users")
    assert r2.status_code == 200
    users = r2.json()
    u = next((u for u in users if u["email"] == _norm(email)), None)
    assert u is not None, "registered user not visible in admin list"
    assert u["status"] == "pending"
    assert u["role"] == "vendedor"
    return {"id": u["id"], "email": email, "password": password, "name": name}


@pytest.fixture(scope="session")
def vendedor_session(admin_session, pending_user):
    """Approve a fresh user and login as vendedor."""
    email = f"TEST_vendedor_{UNIQUE}@example.com"
    password = "Senha@123"
    requests.post(f"{API}/auth/register", json={"email": email, "password": password, "name": "TEST Vendedor"})
    users = admin_session.get(f"{API}/admin/users").json()
    u = next(u for u in users if u["email"] == _norm(email))
    # Approve
    r = admin_session.patch(f"{API}/admin/users/{u['id']}", json={"status": "active"})
    assert r.status_code == 200
    assert r.json()["status"] == "active"

    s = requests.Session()
    r = s.post(f"{API}/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, f"vendedor login failed after approval: {r.text}"
    return {"session": s, "user_id": u["id"], "email": email}


@pytest.fixture(scope="session")
def visualizador_session(admin_session):
    email = f"TEST_view_{UNIQUE}@example.com"
    password = "Senha@123"
    requests.post(f"{API}/auth/register", json={"email": email, "password": password, "name": "TEST Visualizador"})
    users = admin_session.get(f"{API}/admin/users").json()
    u = next(u for u in users if u["email"] == _norm(email))
    # Approve + change role to visualizador
    admin_session.patch(f"{API}/admin/users/{u['id']}", json={"status": "active", "role": "visualizador"})
    s = requests.Session()
    r = s.post(f"{API}/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200
    return {"session": s, "user_id": u["id"], "email": email}


# ---------- Auth tests ----------
class TestAuth:
    def test_admin_login_sets_cookies(self):
        s = requests.Session()
        r = s.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        assert r.status_code == 200
        assert "access_token" in s.cookies
        body = r.json()
        assert body["email"] == ADMIN_EMAIL
        assert body["role"] == "admin"

    def test_register_returns_pending_and_does_not_login(self):
        email = f"TEST_reg_{uuid.uuid4().hex[:6]}@example.com"
        s = requests.Session()
        r = s.post(f"{API}/auth/register", json={"email": email, "password": "Senha@123", "name": "TEST Reg"})
        assert r.status_code == 200
        body = r.json()
        assert body.get("ok") is True
        # No auth cookies on register
        assert "access_token" not in s.cookies
        # Not logged in
        me = s.get(f"{API}/auth/me")
        assert me.status_code == 401

    def test_pending_user_cannot_login(self, pending_user):
        s = requests.Session()
        r = s.post(f"{API}/auth/login", json={"email": pending_user["email"], "password": pending_user["password"]})
        assert r.status_code == 403
        assert "aprov" in r.json().get("detail", "").lower()

    def test_register_duplicate_email(self):
        email = f"TEST_dup_{uuid.uuid4().hex[:6]}@example.com"
        requests.post(f"{API}/auth/register", json={"email": email, "password": "x" * 8, "name": "Dup"})
        r = requests.post(f"{API}/auth/register", json={"email": email, "password": "x" * 8, "name": "Dup"})
        assert r.status_code == 400


# ---------- Admin user mgmt tests ----------
class TestAdminUsers:
    def test_admin_users_list(self, admin_session):
        r = admin_session.get(f"{API}/admin/users")
        assert r.status_code == 200
        users = r.json()
        assert isinstance(users, list) and len(users) >= 1
        # No password_hash leak, no _id
        for u in users:
            assert "password_hash" not in u
            assert "_id" not in u
            assert "status" in u and "role" in u

    def test_admin_users_requires_admin(self, vendedor_session):
        r = vendedor_session["session"].get(f"{API}/admin/users")
        assert r.status_code == 403

    def test_admin_cannot_delete_self(self, admin_session):
        me = admin_session.get(f"{API}/auth/me").json()
        r = admin_session.delete(f"{API}/admin/users/{me['id']}")
        assert r.status_code == 400

    def test_admin_change_role_and_status(self, admin_session):
        # Create throwaway user
        email = f"TEST_chg_{uuid.uuid4().hex[:6]}@example.com"
        requests.post(f"{API}/auth/register", json={"email": email, "password": "x" * 8, "name": "Chg"})
        users = admin_session.get(f"{API}/admin/users").json()
        u = next(x for x in users if x["email"] == _norm(email))
        # invalid role
        r_bad = admin_session.patch(f"{API}/admin/users/{u['id']}", json={"role": "superadmin"})
        assert r_bad.status_code == 400
        # valid update
        r = admin_session.patch(f"{API}/admin/users/{u['id']}", json={"role": "visualizador", "status": "active"})
        assert r.status_code == 200
        assert r.json()["role"] == "visualizador"
        assert r.json()["status"] == "active"
        # cleanup
        admin_session.delete(f"{API}/admin/users/{u['id']}")

    def test_approval_enables_login(self):
        email = f"TEST_appr_{uuid.uuid4().hex[:6]}@example.com"
        pwd = "Senha@123"
        requests.post(f"{API}/auth/register", json={"email": email, "password": pwd, "name": "Appr"})
        admin = requests.Session()
        admin.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        # Before approval, cannot log in
        r1 = requests.post(f"{API}/auth/login", json={"email": email, "password": pwd})
        assert r1.status_code == 403
        u = next(x for x in admin.get(f"{API}/admin/users").json() if x["email"] == _norm(email))
        admin.patch(f"{API}/admin/users/{u['id']}", json={"status": "active"})
        r2 = requests.post(f"{API}/auth/login", json={"email": email, "password": pwd})
        assert r2.status_code == 200


# ---------- Leads role-based tests ----------
class TestLeadsRoles:
    def test_vendedor_sees_only_own_leads(self, admin_session, vendedor_session):
        # Admin creates a lead (owned by admin)
        admin_session.post(f"{API}/leads", json={"name": f"TEST_admin_lead_{UNIQUE}", "stage": "prospeccao", "how_found": "Google"})
        # Vendedor creates a lead
        v_sess = vendedor_session["session"]
        r = v_sess.post(f"{API}/leads", json={"name": f"TEST_vend_lead_{UNIQUE}", "stage": "contato", "how_found": "Indicação", "referrer_name": "John", "referral_paid": False})
        assert r.status_code == 200
        # Vendedor list must contain only own leads
        leads = v_sess.get(f"{API}/leads").json()
        owners = {l.get("owner_id") for l in leads}
        assert owners == {vendedor_session["user_id"]} or owners == set() or owners == {vendedor_session["user_id"]}
        names = [l["name"] for l in leads]
        assert any("TEST_vend_lead_" in n for n in names)
        assert not any("TEST_admin_lead_" in n for n in names)

    def test_vendedor_cannot_edit_others_lead(self, admin_session, vendedor_session):
        # Admin creates lead
        r = admin_session.post(f"{API}/leads", json={"name": f"TEST_admin_only_{UNIQUE}", "stage": "prospeccao"})
        lead_id = r.json()["id"]
        # Vendedor cannot GET (403) nor PATCH
        v = vendedor_session["session"]
        r_get = v.get(f"{API}/leads/{lead_id}")
        assert r_get.status_code == 403
        r_patch = v.patch(f"{API}/leads/{lead_id}", json={"stage": "contato"})
        assert r_patch.status_code == 403

    def test_visualizador_sees_all_but_cannot_create(self, admin_session, visualizador_session):
        admin_session.post(f"{API}/leads", json={"name": f"TEST_vis_seed_{UNIQUE}", "stage": "prospeccao"})
        v = visualizador_session["session"]
        leads = v.get(f"{API}/leads").json()
        assert any("TEST_vis_seed_" in l["name"] for l in leads)
        r = v.post(f"{API}/leads", json={"name": "should fail"})
        assert r.status_code == 403

    def test_lead_how_found_roundtrip(self, admin_session):
        r = admin_session.post(f"{API}/leads", json={
            "name": f"TEST_hf_{UNIQUE}", "stage": "prospeccao",
            "how_found": "Indicação", "referrer_name": "Maria", "referral_paid": False,
        })
        assert r.status_code == 200
        lead = r.json()
        assert lead["how_found"] == "Indicação"
        assert lead["referrer_name"] == "Maria"
        assert "value" not in lead and "amount" not in lead
        # GET back
        got = admin_session.get(f"{API}/leads/{lead['id']}").json()
        assert got["how_found"] == "Indicação"


# ---------- Public capture ----------
class TestPublicCapture:
    def test_public_lead_creation_no_auth(self):
        s = requests.Session()  # no cookies
        payload = {
            "name": f"TEST_pub_{UNIQUE}",
            "email": "pub@example.com",
            "phone": "11999",
            "company": "Acme",
            "how_found": "Instagram",
            "message": "Quero saber mais",
        }
        r = s.post(f"{API}/public/leads", json=payload)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("ok") is True

        # verify via admin
        admin = requests.Session()
        admin.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
        leads = admin.get(f"{API}/leads").json()
        lead = next((l for l in leads if l["name"] == payload["name"]), None)
        assert lead is not None, "Public-created lead not found"
        assert lead["stage"] == "prospeccao"
        assert lead.get("source") == "captacao_publica"
        assert lead.get("owner_name")  # admin assigned
        # Note created from message
        notes = admin.get(f"{API}/leads/{lead['id']}/notes").json()
        assert any("captação pública" in n["content"].lower() or "captacao" in n["content"].lower() for n in notes)


# ---------- Profile / user prefs ----------
class TestProfile:
    def test_patch_users_me(self, admin_session):
        r = admin_session.patch(f"{API}/users/me", json={"notify_whatsapp": True, "whatsapp_number": "+5511999999999"})
        assert r.status_code == 200
        data = r.json()
        assert data["notify_whatsapp"] is True
        assert data["whatsapp_number"] == "+5511999999999"
        # revert
        admin_session.patch(f"{API}/users/me", json={"notify_whatsapp": False, "whatsapp_number": ""})


# ---------- Dashboard metrics ----------
class TestDashboardMetrics:
    def test_metrics_new_kpis_no_currency(self, admin_session):
        r = admin_session.get(f"{API}/dashboard/metrics")
        assert r.status_code == 200
        m = r.json()
        for k in ["total_leads", "contracts_won", "in_negotiation", "conversion_rate", "new_this_week", "pending_referral_payouts", "by_stage"]:
            assert k in m, f"Missing KPI {k}"
        # No legacy currency fields
        for forbidden in ["total_value", "won_value", "value", "currency"]:
            assert forbidden not in m, f"Legacy currency field {forbidden} should not be present"
        # Conversion rate sanity
        won = m["contracts_won"]
        lost = m["by_stage"].get("perdido", 0)
        decided = won + lost
        expected = round((won / decided * 100.0), 1) if decided else 0.0
        assert abs(m["conversion_rate"] - expected) < 0.2
