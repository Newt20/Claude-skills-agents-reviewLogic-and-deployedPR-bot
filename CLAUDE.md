# CLAUDE.md

Team Directory — a zero-dependency Node.js app: one HTTP server serves a static frontend and a REST API backed by a JSON-file mock database. No frameworks, no npm packages, no build step. Node ≥ 18.

## Commands

```sh
node backend/server.js     # run the app → http://localhost:8080 (PORT env to override)
npm test --prefix backend  # app integration tests (uses a temp data dir via MOCK_DB_DIR)
node --test bot/           # review-bot pipeline tests
```
- Reset app data: delete `backend/data/members.json` (reseeds 8 members on next start).

## Folder Structure

```
backend/server.js    HTTP server: route table + static frontend serving (no framework)
backend/mock-db.js   mock DB: in-memory list persisted to backend/data/members.json
backend/data/        runtime data — generated, never edit or commit as source
frontend/index.html  entire UI: single file, inline CSS + JS, no framework
bot/                 PR review bot: deterministic merge/format stage + its tests
.claude/agents/      review subagents (explorer + 3 reviewers), orchestrated by
.claude/skills/pr-review/  the review pipeline; policy in docs/review-policy.md
.github/workflows/   PR-review + issue-triage CI — written but inactive (needs push + API key)
README.md            hand-written project README (docgen must not touch it)
```

- Fixture branches `fixture/*` hold deliberately planted bugs for testing the review bot — don't "fix" or merge them.
- See SUBMISSION.md / UnderstandingFlow.md for how the bot fits together.

