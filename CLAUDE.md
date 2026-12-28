# FJ Room — notes for Claude

- Owner: Fidelia (non-technical). Explain in plain language; test before pushing; never run schema changes yourself — put them in a plain-language .sql file for her to run.
- Always read DESIGN-RULES.md before designing or restyling any screen.
- Before every push: `npx vite build`, then open the whole built app in a browser (not just one component) and check there are no page errors.
- Opening each page is not enough: also open the items inside it (a submission, a task, an applicant, a student, a form) and press the buttons. A crash when opening any submission once went live because only the list was checked.
- Email templates live in src/lib/emailDefaults.js; server sending is api/send-email.js.
