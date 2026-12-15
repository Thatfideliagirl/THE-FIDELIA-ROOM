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

## Extra detail from the full "Unvibe" prompt (pages 18-20 of the kit)

Order of authority: Fidelia's own words, then the 11 house rules, then the finish standard.

Before designing: write one line that defines quality for this project; list what the site must do and cut until every section has one job; pick the look from the subject (faces, colours, density, corner radii, motion), not from habit.

Details that sharpen the 11 rules:
- Rule 6 (fonts): also avoid Open Sans, Lato, Archivo, Manrope, Plus Jakarta Sans, Geist, Funnel, Instrument Serif. Pick a face with character that suits the subject and say in one line why. Use `font-display: swap`, preload the display face.
- Rule 7 (colour): every text/background pair must pass WCAG AA (4.5:1 body, 3:1 large text and UI parts/focus rings). Calculate it, do not eyeball. The kit warns against warm beige/cream/sand/amber/terracotta grounds -- FJ Room currently uses a warm cream, so the redesign must choose its palette deliberately and measure contrast.
- Rule 9 (motion): 150-400ms, eased, 16px or less, opacity/transform only, no endless loops; remove movement under `prefers-reduced-motion`.
- Rule 11: the brand colour marks the ONE action or idea that matters; most of the page is neutral.
- Other tells: centred hero + two buttons, testimonial carousel, "Most popular" badge, every card the same size, glassmorphism, rounded-2xl everywhere, big soft shadows, purple-to-blue, neon dark mode, copy like "Unlock / Empower / Seamless / Elevate", "Fast. Simple. Secure." slogans, em-dash-stitched sentences, "premium / world-class" self-praise.

Finish standard (define once as tokens, use everywhere):
- Type: one scale in rem, body at least 16px (17-18 better), nothing under 12px, line height 1.45-1.5 for body, tighter as size grows, `max-width: 65ch`, `text-wrap: balance` on headings, at most two weights per screen and two families, tabular numbers for figures, real curly quotes.
- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128, 160. Space inside a group is smaller than space between groups. At least 16px side gutter on phones.
- Colour tokens named by job (text, text-muted, bg, surface, line, accent, danger); no raw hex inside components; never meaning by colour alone; dark mode is designed, not inverted.
- Shape: about three radii (e.g. 8, 12, 20 plus pill); nested radius = outer minus padding.
- Motion: purposeful only; hover/press 150-250ms; reveals 250-400ms; never block input during an animation.
- Controls and forms: tap target at least 44x44px; pointer cursor; hover/pressed/focus-visible/disabled/loading states; visible focus ring on every background; labels above fields and always visible; placeholders show format only; correct type/inputmode/autocomplete; validate on blur; keep what people typed; error next to the field with a fix; the submit button shows progress and cannot be pressed twice.
- Copy: short, concrete, verbs that name the result ("Book a table", not "Submit"); no "Oops", no "Click here", no exclamation marks except real celebration; one capitalisation style per element type.
- Images: one treatment, width and height or aspect-ratio so nothing jumps, WebP/AVIF, one icon family.
- Finishing touches: favicon, theme-color, share image, `::selection` colour, styled `:focus-visible`, a designed 404, reduced-motion respected, no horizontal scroll at 390px.
- Principles: purpose, wayfinding (every page answers where am I / what can I do / where can I go; current nav item marked; the way back always visible), navigation, content (show the useful 20% first), hierarchy (squint test), feedback (status, confirmation, warn before loss, errors next to the problem), consistency, affordance, craft.

Audit mode: search the code for `linear-gradient|radial-gradient|background-clip: text|border-left: 3-9px|<hr>|border-bottom|text-transform: uppercase` on small text, `·`/`•` in markup, banned fonts in headings, `01`-`09` numbering, `animation: infinite`, missing reduced-motion, `transition: all`, `outline: none` without a focus-visible replacement, `<img>` without width/height. Then compute contrast, count where the primary colour is used, look at 390px and 1440px, run the squint test. Report each finding as "where - rule - what to change", fix, check again.

## For the Flyer Carousel part (social posts, not the website)
Two gates: storyboard first (agree the look, show it, wait), export only after approval. Ask for inspiration pictures; if none, offer three looks truly different from each other. Pictures come first (about two thirds of the slide); slide 1 must stop the scroll; the words are short and big; nothing under 24px on a 1080px slide; one object or character carries the brand through every slide; the last slide is one clear next step built into the picture; text and logos at least 60px from every edge; never invent facts or numbers or leave placeholders. YouTube thumbnails: 1280x720, almost no words (none to six), one idea, keep the bottom-right corner clear, check at 320px and 160px wide. The kit's examples all swap plain text-and-icon layouts for one strong scene per slide.
