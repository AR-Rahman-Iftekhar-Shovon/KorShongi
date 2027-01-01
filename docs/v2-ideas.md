# Version 2 ideas

New ideas go here instead of into v1 (see `requirements-v1.md`, "Put new ideas in a version 2 list"). Each entry says what it is, why it came up and what v1 already does about it.

## Suggestions from how advisers work, waiting for the owner's choice

Not in the v1 requirements. "Small" means it fits the current design without changing it.

| ID | Idea | Why it matters in practice | Size | Claude's advice |
|----|------|----------------------------|------|-----------------|
| S-01 | **Next period in one tap.** Close December VAT, get January VAT with the same papers. | The same work returns every month or year. | Small | v1 |
| S-02 | **Start one kind of work for many clients.** | In tax season every client needs income tax work at once. | Small | v1 |
| S-03 | **Fees.** Agreed fee per work, what was paid, what is due. | Advisers live on these fees and lose track of dues. Separate from tax amounts. | Medium | v1, after the client page |
| S-04 | **Original papers register.** Which originals the office holds, and when they were returned. | Lost deeds and licences cause disputes. | Small | v1 |
| S-05 | **Notices and hearings.** A letter from the tax office with its date and papers. | Missing one is costly for the client. | Small: a kind of work plus a meeting | v1 |
| S-06 | **Linked clients.** One owner, several businesses, spouse. | The same person is asked once, not three times. | Medium | v2 |
| S-07 | **Client file as one download.** All papers of one work in a zip or PDF. | Handy when filing or answering an audit. | Medium | v2 |

## Later versions

| ID | Idea | Why | v1 today | Added |
|----|------|-----|----------|-------|
| V2-01 | **More than one adviser.** Sell or offer Korshongi to other tax advisers. | Owner may sell the product later (decision C-06). | Each adviser gets **their own installation**: own server, database, WhatsApp number and login. Works with v1 code unchanged, and one adviser's client data can never reach another (C-16). One shared server for many advisers (multi-tenant SaaS) would need an adviser/office ID on every table, per-tenant WhatsApp and email settings, and billing; consider it only when there are enough advisers to justify it. | 2026-12-31 |
