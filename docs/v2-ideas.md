# Version 2 ideas

New ideas go here instead of into v1 (see `requirements-v1.md`, "Put new ideas in a version 2 list"). Each entry says what it is, why it came up and what v1 already does about it.

## Added to v1 (decisions C-19 to C-21)

Not in the original requirements. Listed in the order they will be built.

| ID | Feature | Why it matters in practice | When |
|----|---------|----------------------------|------|
| S-09 | **Copy the missing papers as a message.** In the client's language, to paste into WhatsApp by hand. | Useful before WhatsApp is connected, and when it is down. | Done |
| S-01 | **Next period in one tap.** Finish December VAT, get January VAT with the same papers. | The same work returns every month or year. | Done |
| S-02 | **Start one kind of work for many clients.** | In tax season every client needs income tax work at once. | Done |
| S-04 | **Original papers register.** Which originals the office holds, and when they were returned. | Lost deeds and licences cause disputes. | Done |
| S-11 | **Offline clients.** Reached by phone or office visit, name without a phone, printed list of missing papers. | Many clients are not online. The app never messages them; when a follow-up is due it will tell the adviser to call. | Done, except the call reminder (with the follow-up engine) |
| S-03 | **Fees.** Agreed fee per work, what was paid, what is due. | Advisers live on these fees and lose track of dues. Separate from tax amounts. | Next |
| S-08 | **Import clients from Excel.** Check the rows on screen, then add them together. | An adviser already has a client list; typing it all in again is a barrier to starting. | After S-03 |
| S-06 | **Linked clients.** One owner, several businesses, spouse. | The same person is asked once, not three times. | Before the follow-up engine |
| S-05 | **Notices and hearings.** A letter from the tax office with its date and papers. | Missing one is costly for the client. | With meetings and calendar |
| S-10 | **Expiry dates.** Trade licence, import registration and similar, with a reminder to the adviser, who enters the date. | Renewals are easy to forget and bring the next work. | With meetings and calendar |
| S-07 | **One download per work.** All its papers in a zip. | Handy when filing or answering an audit. | Once files can be uploaded |

## Later versions

| ID | Idea | Why | v1 today | Added |
|----|------|-----|----------|-------|
| V2-01 | **More than one adviser.** Sell or offer Korshongi to other tax advisers. | Owner may sell the product later (decision C-06). | Each adviser gets **their own installation**: own server, database, WhatsApp number and login. Works with v1 code unchanged, and one adviser's client data can never reach another (C-16). One shared server for many advisers (multi-tenant SaaS) would need an adviser/office ID on every table, per-tenant WhatsApp and email settings, and billing; consider it only when there are enough advisers to justify it. | 2026-12-31 |
