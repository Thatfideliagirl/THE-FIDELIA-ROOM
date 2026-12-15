# FJ Room — design rules (from "Studio-quality design for your brand" by @publikphigor, Dec 2026)

Read this BEFORE designing or restyling any page. It lists what makes a site look AI-made, and what to do instead.

## The tells (what makes a page look "vibe-coded")
- Small-capital "eyebrow" label above a heading (often with a sparkle).
- Gradient text; purple-to-blue gradient buttons/backgrounds; glow blobs; glass cards with big shadows.
- Rows of three "middot" pills (Fast · Reliable · Premium).
- Emoji used as icons or inside buttons.
- Three cards with an icon each and a vague promise ("Unlock seamless experiences").
- Fake "Trusted by" logo rows; "Happy Customer" quotes with no real name/detail.
- A thick coloured bar on the side of cards/quotes/alerts.
- Decorative numbers 01 / 02 / 03 for fake structure.
- Lines between every section.
- The default font (Inter, Roboto, Poppins, Montserrat, DM Sans, Space Grotesk, Playfair, Fraunces).
- Pale grey text on white (contrast ~2:1); dark theme with neon accents nobody asked for.
- Every link going to "#", no focus styles, no reduced-motion handling, no real prices/numbers.

## The eleven house rules
1. No middot pills — put details in a sentence, caption or table.
2. No eyebrow text — the heading stands on its own and says something only this brand could say.
3. ONE creative highlight (not bold, not a yellow marker) taken from the brand's own idea.
4. No thick side borders on cards, quotes or alerts.
5. Fewer lines — space and type separate sections; lines only for tables/forms/ledgers.
6. Fonts with character — not the banned list above; pick a face for the subject and say why.
7. Cool colours that pass — no beige/amber grounds; check EVERY text colour against its background (WCAG AA) with a number.
8. No gradients — flat colour, photographs, texture, type.
9. Quiet motion — under 400 ms, under 16 px movement, no bouncing, none at all if the user turned motion off.
10. No decorative numbers (real sequences like true steps may keep them).
11. One accent colour, used rarely — it marks the single action that matters; everything else is neutral.

## Principles that matter more than the checklist
- Write a one-line definition of "quality" for THIS page before designing (who uses it, what must they do in one minute).
- Replace vague claims with concrete facts: real numbers, real prices, real names, real next steps.
- Buttons say what happens next ("Check dates", not "Get started 🚀").
- Group content by what people actually choose between.

## Finish checklist ("before you call it done")
- Every tap target at least 44 × 44 px on a phone.
- Every button has hover, pressed and a visible focus ring.
- Forms keep what was typed and show errors beside the field.
- No sideways scroll at 390 px wide. Nothing jumps while images and fonts load.
- The 404 page and the footer get the same care as the hero.
- It looks like its own brand, not a template.

## Where FJ Room currently breaks these rules (to fix in the redesign)
- Display font is Fraunces (on the banned list) and body is Work Sans.
- The newer payment / waitlist / coupon screens use a gradient hero, eyebrow labels and gold side borders.
- Several older screens use small-cap labels (f-label) over headings and pale grey secondary text — contrast needs measuring.
