# Architecture (proposed)

Status: **proposal**, not yet implemented. Decision status for each item is in `decisions.md`. Update this file to match the real implementation once code exists.

## System overview

```
 Adviser (PWA: phone / tablet / desktop)            Clients (WhatsApp, email — no login)
        │  HTTPS (cookie session)                          │
        ▼                                                  ▼
 ┌───────────────── backend (FastAPI) ─────────────────┐   Webhooks (WhatsApp provider, email)
 │ routers (thin)  ─┐                                 │◄──────┘  stored raw in inbound_events,
 │ AI tool calls   ─┼──► services (ALL business rules) │          processed by worker
 │ Celery tasks    ─┘          │                       │
 │                      repositories (SQLAlchemy 2.x)  │
 └──────────────────────────────┬─────────────────────┘
          PostgreSQL ◄──────────┘     Redis ◄── Celery worker + beat (1 instance)
          File storage (encrypted)     AI provider (hosted, tool calling)
```

Modules (inside `backend/app`): `auth`, `clients`, `documents`, `followups` (state machine + priority), `messaging` (channel adapters: `email`, `whatsapp`), `approvals`, `calendar` (meetings, tasks), `templates`, `ai` (adviser assistant, client messenger), `alerts`, `settings`, `audit`, `usage`.

## Key flows

**Follow-up tick (every minute):** beat → task loads follow-ups with `next_action_time <= now` → service checks stop-all, client stop/pause, sending mode, working hours, Friday, one-per-day, 24-hour window → creates message with idempotency key (status `waiting` or `pending_approval`) → worker sends → status updated from provider callbacks.

**Inbound message:** webhook verified → raw row in `inbound_events` (dedupe by provider id) → worker normalises → match client by E.164 phone / verified email → unmatched or ambiguous → Needs review. Matched → stop reminders (F4) → client messenger (AI) classifies: files sent / promised date / question / stop request / unclear → code applies the state change.

**Sending safety:** row marked `sending` before the provider call. After a crash, a `sending` row with no provider id is checked against provider status; if still uncertain it is held for the adviser instead of retried.

## Document lifecycle

Four separate concepts — never merged into one status:

| Field | Values | Set by |
|---|---|---|
| Receipt | `received` (stored, linked to a client) · `needs_review` (unknown sender, ambiguous client, unclear file) | Code |
| Item match | `unmatched` · `suggested` (AI, with confidence) · `confirmed` · `corrected` | AI suggests; adviser confirms/corrects |
| Review decision | `pending` · `accepted` · `rejected` (reason required) | Adviser only |
| Verification (optional, B-05) | verified by adviser, with timestamp | Adviser only |

Rules: AI output is always shown as "Suggested". No AI or automation path can set accepted or verified. Client-facing messages say "received", never "verified". Rejecting a file reopens its required item (follow-up → Partly received). A follow-up reaches Ready to check only when every required item has a file; only the adviser closes it.

## Data model

The spec's 14 tables, plus:

| Table | Why it is needed |
|---|---|
| `users` | Spec has nowhere to store the adviser's password hash, TOTP secret, passkeys. One row. |
| `sessions` | Device list + remote logout (security checklist); reused by a future native app. |
| `inbound_events` | Store webhooks before processing: fast ack to Meta, dedupe, replay after bugs. Personal data → purge after 30 days. |
| `usage_events` | Monthly WhatsApp + AI usage (spec). AI calls by the client messenger and morning summary are not recorded anywhere else. |
| `alerts` | ~8 spec situations "alert the adviser"; each needs seen/dismissed state. |
| `work_types`, `work_type_papers` | Kinds of work and their editable starter paper lists (C-18). |
| `follow_ups`, `messages`, `message_follow_ups`, `reminder_settings` | Built for the engine. A follow-up stores only draft, active, promised, needs_adviser or paused; the other statuses are worked out from the work and its papers. One message can cover several follow-ups (C-25). |
| `works` | One piece of work for a client: kind, period, status. Required items and follow-ups belong to it; a document can be linked to several. |

Fields instead of tables: on `messages` — idempotency key (unique), `sending` status; on `clients` — last inbound WhatsApp time (24h rule), paused-until, stop-requested; on `documents` — match source, match confidence, review decision, verified-by/at. Dropped from an earlier draft as overengineering: separate `outbox` and `required_item_matches` tables.

## API contract

REST under `/api/v1`, OpenAPI as the contract; TypeScript client generated into a generated client package and checked in CI. UTC ISO-8601 times, one pagination/error format, no server-rendered UI and no web-only logic — so an Expo app can use the same API with bearer tokens.

## Frontend

React + Vite + TS, Tailwind, Radix-based components, TanStack Query, React Router, vite-plugin-pwa (app-shell offline only). Phone: bottom navigation (Today, Clients, Inbox, Chat, More). Tablet: two panes. Desktop: three panes. "Stop all sending" reachable on every screen. Bangla/English via i18n.

## UI direction (to be developed with the owner before Phase 1 UI)

- Workflow first: the Today screen answers "who needs me now?" — priority-coloured client list, approvals waiting, replies, meetings.
- Calm, premium, low-noise: warm neutral surfaces, one confident accent, priority colours (red/orange/yellow/green) reserved for meaning only.
- Bilingual typography: a Latin face paired with a Bangla face of matching weight and x-height (candidates: Inter/Geist/Manrope with Noto Sans Bengali, Hind Siliguri or Anek Bangla — all OFL on Google Fonts). Test conjuncts and line height on cheap Android screens.
- Icons: one family only (Lucide — ISC, or Phosphor — MIT).
- Patterns borrowed from references: 3-pane inbox with channel badges and delivery ticks; client page with profile card + timeline; document preview beside Accept/Reject + history; chat with source links and preview cards. Not borrowed: revenue/analytics, teams, assignment, extra channels.

## Risks

**Architecture:** FastAPI lacks Django's built-ins (auth, admin, forms) → more code for one developer. WhatsApp provider dependency → provider-neutral adapter. Generated client drift → CI check. Time-zone/Friday/working-hour bugs → tests from day one. Rules enforced outside services → chat could bypass them.

**Security:** prompt injection via client content; one login guards everything (TOTP/passkey, device list, login alerts); spoofed email senders; malicious files (type sniffing, size limits, no server-side Office rendering); encryption key on the same VPS as data (keep backup key off-VPS); service-worker caching of client data; leaked signed URLs (short expiry, download audit).

**Hidden costs:** WhatsApp provider fee per number + per-message charges; AI tokens (every client reply is read); off-site backup storage; email provider; monitoring; ≥4 GB VPS; Meta verification and template approval delays; extra dev time vs Django.

**Avoided overengineering:** outbox/match tables, WebSocket/SSE, Turborepo/Nx, multi-provider AI framework, offline editing, SQLAdmin, S3 and antivirus unless research justifies them.

## Roadmap

| Phase | Content | Done when |
|---|---|---|
| 0 Prepare | Answer B-items; research R-01…R-08; Meta verification + first templates; coexistence test; design direction + phone sketches (Today, Client, Inbox, Chat); cost estimate | Owner approves design, stack, costs |
| 1 Client centre | Monorepo scaffold, CI, Docker Compose, auth + 2FA, backup/restore drill; clients, contacts, import, documents, meetings, tasks; S2, S5, S7 | Any test client's details/files found from a phone; restore works |
| 2 Follow-up engine | State machine, priority, plans, repeats, sending modes, approvals, email channel; S1, S3 | A follow-up runs start→close by email across a server restart |
| 3 WhatsApp + inbox | Adapter, 24h rule, templates, statuses, files, coexistence hold, Needs review; S4, S6 | Test client gets a reminder, sends a file, sees the right next message |
| 4 AI agent | Read-only chat → actions → reply understanding → file matching, suggestions, morning summary; 50+ sentence regression set | All six example commands work; no blocked action possible via chat |
| 5 Pilot | 5–10 clients on Approve each → Approve once; security review; acceptance tests; import; training | Adviser signs acceptance checklist |
