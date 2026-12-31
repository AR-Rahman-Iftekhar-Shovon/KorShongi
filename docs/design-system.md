# Design system (v0.2)

Follows the visual language of the owner's reference screenshots (modern premium SaaS: dashboard, inbox and AI-chat layouts; kept locally, not in the repo), coloured from the Korshongi app icon.

## Look

- Soft blue-grey canvas with faint blue and green glows. On desktop the app sits in a white, rounded, frosted frame (dashboard reference).
- Top navigation as a pill group on desktop; floating bottom bar with pill highlight on phone.
- White cards: 16 px radius, hairline border, very soft shadow. Inner items 12 px radius on a light grey fill.
- Avatars everywhere (initials, soft colour from the name), with a WhatsApp or email badge at the corner (inbox references).
- Status as soft-tinted pills with an icon. Priority as a coloured dot plus progress bar for received papers.
- AI assistant card: blue-to-green gradient wash, "How can I help you?", four quick-action tiles, rounded input with a gradient send button.

## Tokens (`frontend/src/index.css`)

Brand `#1F5EEA` (icon blue), leaf `#2FB457` (icon green). Ink `#141A2A`, body `#3D4556`, subtle `#6B7385`, line `#E8EBF2`, canvas `#EEF1F8`.
Status: danger `#E5484D`, warn `#E8860C`, caution `#C79A00`, info `#3B6EF5`, ok `#24A148`, each with a `-50` tint. Priority colours only ever mean priority.

## Type

Plus Jakarta Sans (Latin) with Noto Sans Bengali (Bangla), both OFL, self-hosted. Base 15 px; headings bold with slight negative tracking; numbers tabular.

## Icons

Phosphor (MIT): regular weight in navigation, fill for active items and small icon badges.

## Rules

- Bangla is the default language; every string via i18n; Bangla digits and সকাল/বিকাল times in Bangla.
- Phone first; check every screen at 390 px and 1440 px before showing it.
- New screens follow the matching reference layout: inbox, client profile, document review, AI chat.
