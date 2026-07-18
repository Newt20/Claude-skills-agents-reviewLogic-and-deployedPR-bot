# CLAUDE.md

Team Directory — a zero-dependency Node.js app: one HTTP server serves a static frontend and a REST API backed by a JSON-file mock database. No frameworks, no npm packages, no build step. Node ≥ 18.

## Commands

```sh
node backend/server.js     # run the app → http://localhost:8080 (PORT env to override)
```
- Reset app data: delete `backend/data/members.json` (reseeds 8 members on next start).

## Folder Structure

```
backend/server.js    HTTP server: routes + static frontend serving (no framework)
backend/mock-db.js   mock DB: in-memory list persisted to backend/data/members.json
backend/data/        runtime data — generated, never edit or commit as source
frontend/index.html  entire UI: single file, inline CSS + JS, no framework
README.md            hand-written project README (docgen must not touch it)
```

