# NINJA CRM - PRD

## Original Problem Statement
"Quero criar uma página para acompanhar a prospecção, captação e conversão de clientes. Você consegue fazer isso e publicar em um dominio que já tenho?"

## User Choices
- Brand: NINJA (logos provided)
- Colors: #00185a (navy), #0f64f8 (blue), #0ef3b4 (mint), #f6f1f1 (off-white)
- Visual: arrojado e dinâmico, energético e motivador (celebrates team progress)
- Features: Kanban funnel, Lead registration, Dashboard metrics, Interaction notes, Tasks/reminders, Referrer tracking with paid checkbox
- Auth: Simple JWT login (email/senha)
- Multi-user team

## Architecture
- Backend: FastAPI + MongoDB (motor), JWT cookie auth (httpOnly, secure, samesite=none), bcrypt password hashing
- Frontend: React (CRA), React Router, Tailwind + Shadcn UI, @hello-pangea/dnd (Kanban drag-drop), canvas-confetti, sonner toasts
- Fonts: Barlow Condensed (display) + Manrope (body)
- Design: Neo-brutalist - 2px navy borders, offset shadows, mint accents

## Implemented (2026-02)
- JWT auth: register, login, logout, /me, refresh; admin seeding (admin@ninja.com / ninja2026); brute force lockout (5 attempts / 15min)
- Lead CRUD: name, email, phone, company, value, stage, referrer_name, referral_paid, owner
- Stages: prospeccao, contato, proposta, negociacao, fechado, perdido
- Kanban with drag-drop; confetti celebration on Fechado
- Lead detail with notes timeline (interaction history)
- Tasks: CRUD + Atrasadas/Hoje/Próximas/Concluídas grouping
- Dashboard: 6 KPIs, funnel-by-stage chart, team leaderboard, top referrers
- Login page with brand storytelling (Caçe. Conquiste. Converta.)
- Referrer paid checkbox toggle on Kanban + Leads list + Lead Detail
- Sidebar navigation with NINJA mint logo
- All endpoints tested 100% (backend + frontend e2e via testing agent)

## Backlog (P1/P2)
- P1: Calendar view for tasks (month grid)
- P1: Lead value attribution to referrer (commissions)
- P1: Email notifications for new leads/task reminders (Resend/SendGrid)
- P2: WhatsApp integration to log conversations
- P2: CSV import/export of leads
- P2: Custom funnel stages per workspace
- P2: Role-based access (admin vs member)
- P2: Public lead intake form (capture from website)

## Test Credentials
See /app/memory/test_credentials.md
