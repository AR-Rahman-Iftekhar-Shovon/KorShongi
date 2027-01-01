# Decision log

Status values: **Confirmed** (owner approved) · **Proposed** (recommended, waiting for approval) · **Research** (needs investigation before a recommendation) · **Business input** (only the owner/adviser can answer).

When a decision changes status, edit its line here and note the date. Do not delete superseded decisions; mark them **Superseded**.

## Confirmed

| # | Decision | Date |
|---|---|---|
| C-01 | Backend is FastAPI (replaces the spec's Django recommendation). | 2026-12-31 |
| C-02 | Phase-1 app is a responsive, mobile-first PWA for the adviser only (phone, tablet, desktop). No client-facing app. | 2026-12-31 |
| C-03 | No native app now. A React Native/Expo app may follow; the API and business logic must be reusable by it. | 2026-12-31 |
| C-04 | `requirements-v1.md` is the business source of truth and its content stays unchanged (one approved deviation: FastAPI, C-01). | 2026-12-31 |
| C-05 | Git operations (commit, push, merge, release) are done by the owner only. | 2026-12-31 |
| C-06 | Built by the owner first for their own use, intended for a real adviser and possibly sold or shown in a portfolio later. v1 stays single-user, but adviser name, office name, branding and the agent's display name are settings, never hard-coded (e.g. the spec's "I have informed sir" reply is a template). | 2026-12-31 |
| C-07 | Target devices: Android first, iPhone supported later. | 2026-12-31 |
| C-08 | ~~Working name Tagid~~ **Superseded** by C-09. | 2026-12-31 |
| C-09 | ~~Product name TaxAss~~ **Superseded** by C-12. | 2026-12-31 |
| C-12 | Product name **Korshongi** (কর-সঙ্গী, "tax companion"), chosen by the owner, with the owner's app icon (blue + green). Name lives in `apps/web/src/config/brand.ts` and the API title. | 2026-12-31 |
| C-10 | Dev runtime per P-12: Python 3.14 (Celery 5.7, FastAPI, SQLAlchemy 2.1, psycopg 3.3 all list it), PostgreSQL 18, Node 24, pnpm 10. Re-check before production. | 2026-12-31 |
| C-11 | ~~Design direction "Nothi"~~ **Superseded**: rejected by the owner as too generic. Replaced by C-13. | 2026-12-31 |
| C-21 | The app must serve **offline clients** as well as online ones: people who cannot use online services and bring their papers to the office. They only differ in how papers arrive: **reminders go to every client** who agreed to get them. Reminders go by WhatsApp, SMS or email, to the client or to a relative chosen as the person who gets the messages. How papers arrive (sent, or brought to the office) is stored separately. The SMS company is open, see B-14. | 2027-01-01 |
| C-22 | **Fees (S-03) are a plain due book.** The adviser types in one fee per work, a discount if any, and each payment that came in (cash, bKash, Nagad, bank, other). The app only works out fee less discount less payments. It suggests no fee or discount, calculates no tax and moves no money. A fee is optional, is not copied to the next period, and never appears in a message to the client. | 2027-01-01 |
| C-23 | **Excel import (S-08) takes the adviser's own file as it is** (.xlsx or CSV, up to 2,000 clients). The app guesses what each column is and the adviser corrects it, checks every row on screen, and only then adds them all together. The file is not kept. Columns that look like passwords are never read. Imported clients start without message permission. `openpyxl` reads the files. | 2027-01-01 |
| C-24 | **Linked clients (S-06): one person is asked once.** The adviser links an owner's businesses or a family. Their missing papers go into one message and one printed list only when both are linked and their messages reach the same phone or email. Otherwise each gets their own message and the other is never mentioned. A paper that arrives for one is offered for the linked clients' works too; the adviser marks it, never the app. | 2027-01-01 |
| C-25 | **How the follow-up engine behaves.** A work has one follow-up. When one is due, the person's other active works go into the same message, and each of them uses one try. Promised papers stay out until their day. A paper that arrives starts the tries again. A client without permission or contact details goes to "Needs adviser", never silently skipped. Every rule is checked again just before sending; a text that changed since it was approved is dropped and written anew. A message that may have gone out when the server stopped is held, never sent again by itself. | 2027-01-01 |
| C-26 | **Follow-up screens.** The adviser reads the first message before starting, and starting a follow-up approves its plan. The Follow-ups page also lists open work with missing papers that nobody is chasing ("Not started"). While sending is not connected, the screens say so. | 2027-01-01 |
| C-20 | Three more features are added to v1: S-08 import clients from Excel, S-09 copy the missing papers as a message, S-10 expiry dates of licences and registrations. Details and order are in `v2-ideas.md`. Approved by the owner. | 2027-01-01 |
| C-19 | Seven features are added to the v1 requirements, from how advisers really work: S-01 next period in one tap, S-02 one kind of work for many clients, S-03 fees and dues, S-04 register of original papers, S-05 notices and hearings, S-06 linked clients, S-07 one download per work. Details and order are in `v2-ideas.md`. Approved by the owner. | 2027-01-01 |
| C-18 | A **work** level (কাজ) sits between a client and its papers: income tax, VAT, land tax, trade licence and so on, each with its own period, paper list, status and follow-up. One paper can serve several works, and reminders still combine everything missing into one message a day. Goes beyond the spec, approved by the owner. Starter paper lists come from `research/bangladesh-tax-work-and-papers.md`, are editable data, and need a practising adviser's check before real use. Tax rules and legal deadlines stay out of scope. | 2026-12-31 |
| C-17 | TIN and BIN are encrypted in the database with AES-256-GCM (`cryptography`); the key is `KORSHONGI_FIELD_KEY`, required in production and backed up separately from the database. They cannot be searched and appear masked in the audit log. Accepted formats: TIN 12 digits, BIN 13 digits. | 2026-12-31 |
| C-16 | Other advisers (if the product is sold) each get a **separate installation** (own server, database, WhatsApp number, account). v1 stays single-user; a shared multi-tenant server is a v2 idea (`v2-ideas.md`, V2-01). | 2026-12-31 |
| C-15 | Login implemented per P-07 with standard-library **scrypt** password hashes (instead of argon2: no native DLL, Smart App Control safe), TOTP via pyotp, opaque session tokens stored as SHA-256 hashes, httpOnly SameSite=Lax cookie (Bearer header for a future native app), lockout after 5 failures for 15 min. One adviser account, created with `python -m app.cli create-user`. | 2026-12-31 |
| C-14 | PostgreSQL driver **pg8000** (pure Python) with SQLAlchemy 2 + Alembic. psycopg's binary build is blocked by Windows Smart App Control on the dev machine; pg8000 needs no native DLL and is fast enough for one adviser. Revisit only if performance requires. | 2026-12-31 |
| C-13 | UI follows the visual language of the owner's reference screenshots (modern premium SaaS, kept locally) with colours from the owner's app icon. See `design-system.md`. | 2026-12-31 |

## Proposed (owner's stated preference, final approval pending)

| # | Proposal | Why | Trade-off |
|---|---|---|---|
| P-01 | React + Vite + TypeScript PWA | Private app, no SSR/SEO need; same language and libraries as a future Expo app | Routing/data fetching chosen by us (React Router, TanStack Query) |
| P-02 | Monorepo: `frontend/` (pnpm workspace) and `backend/` (uv); a generated API client and `mobile/` (Expo) may be added later | One place for API + generated TS client; Expo can reuse the client | No Turborepo/Nx until build times justify it |
| P-03 | SQLAlchemy 2.x + Alembic, **synchronous** service layer | Celery tasks and FastAPI routes call the same plain functions; avoids async/sync mixing traps | Chat streaming uses async only at the edge |
| P-04 | Celery + Redis, one beat instance, minute-level DB poll for due follow-ups | Spec-endorsed, mature, retries/scheduling built in | Celery tends to lag new Python releases — constrains Python version |
| P-05 | Bangla + English UI with a language switcher | Adviser and guide are Bangla-first | All strings through i18n from day one |
| P-06 | No SQLAdmin unless a real requirement appears | Keeps the attack surface and code small | Data fixes go through the app or a migration script |
| P-07 | Auth built in-house on proven libraries: argon2 hashes, TOTP second step (optional passkey), opaque server-side session tokens (httpOnly cookie for PWA, bearer for native later) | One user; trivial device list and remote logout; no JWT revocation problem | We own the code → senior security review required (already in spec) |
| P-08 | Extra tables: `users`, `sessions`, `inbound_events`, `usage_events`, `alerts` (reasons in architecture.md) | Each covers a spec requirement the 14 tables can't hold | — |
| P-09 | Document lifecycle with separate receipt / AI suggestion / adviser decision / adviser verification fields | AI output can never look like adviser verification | Slightly more fields |
| P-10 | At-least-once sending + idempotency key on `messages`; uncertain sends held for the adviser | Spec: restart must not lose or duplicate | WhatsApp has no native idempotency key, so a rare crash window needs human check |
| P-11 | Polling (15–30 s) + Web Push for urgent alerts; no WebSocket/SSE in v1 | One user; simpler | iOS push only after home-screen install |
| P-12 | Version policy: newest Python and PostgreSQL versions that all core libraries officially support, pinned in Docker | Avoid choosing by number | Re-check at Phase 1 start |
| P-13 | Docker Compose on one VPS: api, worker, beat, postgres, redis, Caddy (HTTPS) | Spec's deployment model | Single server = backup/restore discipline matters |
| P-15 | Valkey instead of Redis for the Celery broker | BSD licence (Redis 8 is AGPL/RSAL), protocol-compatible, no licensing question if the product is sold | Celery talks to it as "redis://" |
| P-14 | UI kit: Tailwind CSS + Radix-based components (shadcn/ui copied in, then restyled), Lucide or Phosphor icons | Accessible primitives, full control of look | Design system must be ours, not shadcn defaults |

## Research (to do in Phase 0)

| # | Question | Notes |
|---|---|---|
| R-01 | WhatsApp provider for coexistence onboarding | Direct Cloud API can't onboard an existing app number unless we become a Meta Tech Provider. See `research/whatsapp-coexistence.md`. |
| R-02 | Meta's current policy on AI agents in WhatsApp | Spec asks to check before launch |
| R-03 | AI provider | Bake-off on Bangla/English/Banglish: understanding, tool-call accuracy, refusals, cost, no-training/retention terms |
| R-04 | Hosting provider and region | Singapore/Mumbai latency; billing in adviser's name; ≥4 GB RAM |
| R-05 | File storage | Encrypted local volume + off-site backup vs S3-compatible |
| R-06 | Malware scanning of inbound files | ClamAV (~1 GB RAM) vs strict type checks only |
| R-07 | Email integration | Depends on B-01 |
| R-08 | Monitoring/logging | Error tracking + uptime check; keep cheap |

## Business input needed

| # | Question | Blocks |
|---|---|---|
| B-01 | Which email account/provider does the adviser use (Gmail, Workspace, other)? No real adviser yet → development uses a local test mailbox; decide before the pilot. | Phase 5 pilot |
| B-02 | Monthly running budget (code is owned by the owner — answered) | Before paid services |
| B-03 | Keep the existing WhatsApp Business number with coexistence (limits apply), or use a new/API-only number? No real adviser yet → development uses Meta's free test number; decide before the pilot. | Phase 5 pilot |
| B-04 | ~~Adviser's phone~~ — answered, see C-07 | — |
| B-05 | Keep a "Verified" status (adviser-only), or are Accepted/Rejected enough? | Phase 1 data model |
| B-06 | Does the agent thank the client when the last file arrives (spec) or only after the adviser accepts? | Phase 2 |
| B-07 | Can one required item need several files (e.g. 3 bank statements)? | Phase 1 data model |
| B-08 | ~~Save a document checklist per type of work in v1?~~ Yes, see C-18 | — |
| B-14 | Which SMS gateway sends the SMS reminders, and at what monthly cost? It is a paid service and not in the requirements. Until then SMS can be chosen for a client but nothing is sent. | Before the follow-up engine |
| B-15 | How do real advisers charge: per work, monthly, or once a year for everything? Fees are per work for now. | Before the pilot |
| B-13 | A practising adviser checks the starter paper lists, and says whether VAT returns are monthly or quarterly now (sources conflict) | Before the pilot |
| B-09 | How should urgent alerts reach the adviser: app/push only, or also their own WhatsApp/email? | Phase 3 |
| B-10 | Import the last 6 months of WhatsApp chats when connecting? | Phase 3 |
| B-11 | ~~Brand~~ — working name chosen (C-08); logo and colours proposed in Phase 0 design | — |
| B-12 | Free support period; data location advice from a lawyer | Phase 5 / hosting |
