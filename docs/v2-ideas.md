# Version 2 ideas

New ideas go here instead of into v1 (see `requirements-v1.md`, "Put new ideas in a version 2 list"). Each entry says what it is, why it came up and what v1 already does about it.

| ID | Idea | Why | v1 today | Added |
|----|------|-----|----------|-------|
| V2-01 | **More than one adviser.** Sell or offer Korshongi to other tax advisers. | Owner may sell the product later (decision C-06). | Each adviser gets **their own installation**: own server, database, WhatsApp number and login. Works with v1 code unchanged, and one adviser's client data can never reach another (C-16). One shared server for many advisers (multi-tenant SaaS) would need an adviser/office ID on every table, per-tenant WhatsApp and email settings, and billing; consider it only when there are enough advisers to justify it. | 2026-12-31 |
