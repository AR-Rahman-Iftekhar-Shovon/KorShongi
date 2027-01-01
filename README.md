<p align="center">
  <img src="frontend/public/icon-192.png" width="96" alt="Korshongi" />
</p>

<h1 align="center">Korshongi · করসঙ্গী</h1>

<p align="center">A private assistant for a tax adviser in Bangladesh: every client's details, papers and messages in one place, and an agent that follows up with clients until the work is done.</p>

Full product requirements: [docs/requirements-v1.md](docs/requirements-v1.md) (the backend is FastAPI instead of the Django suggested there).

> **Status:** early development. The Today dashboard runs on demo data; database, login and real messaging are next.

## What it will do

- **Client centre:** one page per client with details, documents, messages, meetings and notes.
- **Follow-up agent:** give a job once ("get November sales papers from Rahim Traders by the 10th"); the agent reminds the client on WhatsApp or email, notices partial replies and promised dates, and alerts the adviser when a person is needed.
- **Unified inbox:** WhatsApp and email together, one conversation per client.
- **Approvals:** the adviser chooses how much freedom the agent has, and stops all sending with one tap.
- **Chat assistant:** ask or instruct in Bangla, English or Banglish.

Korshongi never gives tax advice, files returns or marks a document as verified. Those stay with the adviser.

## Tech

| Part | Stack |
|---|---|
| Frontend | React, Vite, TypeScript, Tailwind CSS, installable PWA, Bangla and English UI |
| Backend | FastAPI, Python 3.14, SQLAlchemy 2, Alembic, Celery |
| Data | PostgreSQL 18, Valkey (Redis-compatible queue) |
| Deploy | Docker Compose on one VPS (planned) |

## Project structure

```
frontend/              Web app (PWA)
  src/pages/           One folder per screen (login/, today/, ...)
  src/api/, src/auth/  API calls, login state and the login guard
  src/components/      layout/ (app shell, nav) and ui/ (avatar, chips, ...)
  src/i18n/            Bangla and English strings
  src/demo-data/       Synthetic data for screens not yet connected to the API
backend/               API and background jobs
  app/api/v1/          HTTP routes
  app/core/            Settings and shared setup
  app/db/              Database engine, sessions, model registry
  app/models/          Database tables (one file per table)
  app/services/        Business rules (used by API, CLI and jobs)
  migrations/          Alembic schema migrations
  tests/
docs/                  Architecture, design system, decisions, research
docker-compose.dev.yml Local PostgreSQL + Valkey
```

## Run locally

Requirements: Node 24+, pnpm 10, Python 3.14, [uv](https://docs.astral.sh/uv/), Docker Desktop.

First time:

```bash
docker compose -f docker-compose.dev.yml up -d   # database and queue
pnpm install
cd backend
uv sync
uv run python -m alembic upgrade head      # create / update tables
uv run python -m app.cli create-user       # adviser account; scan the QR code with an authenticator app
```

Then `uv run python -m app.cli load-starter-lists` adds the kinds of work (income tax, VAT, land tax...) with starter paper lists; the adviser can change them.

Optional: `uv run python -m app.cli seed-demo` adds made-up clients to an empty development database.

Every day (Docker Desktop running):

```bash
pnpm dev        # backend on :8000 and web app on http://localhost:5173 together; Ctrl+C stops both
```

`pnpm dev:api` and `pnpm dev:web` start one side only.

Locked out? Run these on the server (inside `backend/`); each logs out every device:

```bash
uv run python -m app.cli reset-authenticator   # lost or new phone: prints a new QR code
uv run python -m app.cli reset-password        # forgotten password
```

## Checks

```bash
pnpm build                                  # typecheck + production build
cd backend && uv run python -m pytest -q    # tests
cd backend && uv run ruff check .           # lint
```

Outbound messages are disabled unless the backend runs with `KORSHONGI_ENV=production` and `KORSHONGI_OUTBOUND_SENDING_ENABLED=true`, so a development copy can never message real clients.
