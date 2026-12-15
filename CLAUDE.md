# FJ Room — notes for Claude

- Owner: Fidelia (non-technical). Explain in plain language; test before pushing; never run schema changes yourself — put them in a plain-language .sql file for her to run.
- Always read DESIGN-RULES.md before designing or restyling any screen.
- Before every push: `npx vite build`, then open the whole built app in a browser (not just one component) and check there are no page errors.
- Email templates live in src/lib/emailDefaults.js; server sending is api/send-email.js.
