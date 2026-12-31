# WhatsApp Business app + Cloud API coexistence — research notes

Researched 2026-12-31. Mostly secondary sources; items marked **unconfirmed** must be checked against Meta's official docs before a provider is chosen (decision R-01).

## Findings

- **Onboarding route:** an existing Business app number can only be connected through Meta's Embedded Signup, which only Solution Partners or Tech Providers can run. A developer using the Cloud API directly cannot onboard a coexistence number without becoming a Tech Provider (business verification + app review).
- **Prerequisites:** WhatsApp Business app v2.24.17+; partner uses Embedded Signup with session logging; webhook endpoint working.
- **Keep-alive:** the app must be opened regularly. Sources disagree: 10–12, 13 or 14 days (**unconfirmed**; spec uses 13).
- **What syncs:** messages the adviser sends from the app arrive as `smb_message_echoes` webhooks (needed for M6). Up to 6 months of chat history can be synced at onboarding.
- **History timing:** set the phone-number webhook within 7 days of onboarding or history/contact-sync events are lost (360dialog docs).
- **Routing change:** from 12 January 2027, `history`, `smb_app_state_sync` and `user_preferences` go to the phone number's webhook URL, not the partner URL (360dialog docs).
- **Limits:** groups, calls, labels, quick replies, catalog, status not available via API; disappearing/view-once/live location turned off in 1:1 chats; no Official Business Account badge; 20 msg/s throughput cap.
- **Billing:** app-sent messages stay free; API-sent messages billed at Cloud API rates; templates and 24-hour window rules apply normally.
- **Bangladesh:** third-party country tables list it as supported (**unconfirmed** with Meta).

## Provider comparison criteria (for R-01)

Bangladesh + coexistence support; monthly fee per number and per-message markup; passes Meta's original webhook payload (cheap to switch later); WABA owned by the adviser's Meta Business account; data hosting location; support quality. Candidates to evaluate: 360dialog, Gupshup, Telnyx (others welcome).

## Sources

- [Meta: Onboard WhatsApp Business app users](https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users)
- [360dialog: Coexistence webhooks](https://docs.360dialog.com/docs/waba-basics/phone-numbers/coexistence/coexistence-webhooks)
- [Telnyx: WhatsApp coexistence](https://developers.telnyx.com/docs/messaging/whatsapp/coexistence)
- [Gupshup: Coexistence events](https://partner-docs.gupshup.io/docs/coexistence-events)
- [Dualhook: Coexistence limitations](https://dualhook.com/whatsapp-coexistence-limitations)
- [Z-API: Coexistence without a BSP](https://omni.z-api.io/academy/articles/whatsapp-coexistence-without-bsp/)
- [Chakra: Coexistence support by country](https://chakrahq.com/product/whatsapp/tools/whatsapp-coexistence-support/)
- [Converzap: Coexistence 2026](https://converzap.com/en/blog/whatsapp-coexistence/)
