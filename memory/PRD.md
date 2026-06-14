# NINJA CRM - PRD

## Original Problem Statement
"Quero criar uma página para acompanhar a prospecção, captação e conversão de clientes."

## User Choices
- Brand: NINJA. Colors: #00185a, #0f64f8, #0ef3b4, #f6f1f1
- Visual: arrojado, dinâmico, energético (celebra metas/equipe)
- Auth: JWT login simples. Multi-user team.

## Architecture
- Backend: FastAPI + MongoDB (motor), JWT cookie auth (httpOnly, secure, samesite=none), bcrypt
- Frontend: React + Tailwind + Shadcn UI, @hello-pangea/dnd, canvas-confetti, sonner
- Fonts: Barlow Condensed + Manrope. Neo-brutalist design.

## Implemented
### v1 (2026-02)
- JWT auth, admin seeding, brute force lockout
- Lead CRUD, stages (prospeccao/contato/proposta/negociacao/fechado/perdido)
- Kanban drag-drop with confetti on Fechado
- Lead detail with notes timeline
- Tasks with date grouping
- Dashboard with KPIs, funil, ranking

### v2 (2026-02)
- Removed currency/value (contratos sem valor) → KPIs: Leads Totais, Contratos Fechados, Taxa de Conversão, Em Negociação, Novos esta Semana, Indicações a Pagar
- Admin panel (/admin) — only admin role can access
  - List users grouped by Aguardando Aprovação / Ativos / Inativos
  - Approve pending, change role/status, delete (not self)
- Roles: admin (acesso total), vendedor (apenas seus leads), visualizador (somente leitura)
- New registrations are status=pending, require admin approval
- Profile page (/perfil) — notification preferences (email/whatsapp toggles + número)
- Public capture page (/captar) — no auth, creates lead in prospeccao
- Lead "Como nos encontrou?" field (Recomendação/Google/Instagram/Indicação/Outro)
- Conditional referrer fields shown only for "Indicação"
- Dashboard "Origem dos Leads" breakdown
- All 16/16 backend tests + full e2e UI tests passing

## Backlog (P1/P2)
- **P1: Real notifications** — Resend (email) + Twilio/Z-API (WhatsApp) for task reminders (current: prefs saved only, MOCKED sending)
- P1: Rate limit + CAPTCHA on /api/public/leads
- P1: Calendar view for tasks
- P2: CSV import/export of leads
- P2: Custom funnel stages
- P2: Conversation log per lead (timeline)
- P2: Lead assignment rules (auto-assign by region/source)

## Test Credentials
See /app/memory/test_credentials.md
