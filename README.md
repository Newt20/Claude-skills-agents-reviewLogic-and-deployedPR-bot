# Team Directory

A simple two-tier web application that displays a company team directory. A single Node.js server serves the static frontend and a small REST API backed by a **mock database** — an in-memory member list persisted to a JSON file. No real database, no external dependencies: everything runs with Node.js alone.

## Architecture

```
Browser ──► Node.js server (port 8080)
                ├── GET /            → frontend/index.html
                └── /api/*           → REST API ──► mock-db (backend/data/members.json)
```

| Part     | Tech                                        | Location              |
|----------|---------------------------------------------|-----------------------|
| Frontend | Static HTML/CSS/JS (no framework)           | `frontend/index.html` |
| Backend  | Node.js `http` server (no web framework)    | `backend/server.js`   |
| Database | Mock DB — JSON file with in-memory access   | `backend/mock-db.js`  |

## Features

- Member cards with name, role, department, location, and join date
- Add new members through a modal form (POST to the API)
- Mock database seeds itself with 8 sample members on first run
- Added members persist across restarts (saved to `backend/data/members.json`)
- Health and version endpoints

## Running the App

Prerequisites: Node.js ≥ 18. No `npm install` needed — there are zero dependencies.

```sh
cd backend
npm start        # or: node server.js
```

Then open **http://localhost:8080** in your browser.

To use a different port: set the `PORT` environment variable (defaults to `8080`).

To reset the data back to the 8 seed members, stop the server and delete `backend/data/members.json` — it is recreated and reseeded on the next start.

## API

Base URL: `http://localhost:8080`

| Method | Path           | Description                                               |
|--------|----------------|-----------------------------------------------------------|
| GET    | `/`            | The frontend page                                         |
| GET    | `/api/health`  | Health check — `{ "status": "ok", "timestamp": ... }`     |
| GET    | `/api/version` | API version                                               |
| GET    | `/api/members` | All members (newest first), plus data source and query time |
| POST   | `/api/members` | Add a member (JSON body, returns `201`)                   |

`POST /api/members` body — all fields required:

```json
{
  "name": "John Doe",
  "role": "Developer",
  "department": "Engineering",
  "location": "New York",
  "joined_at": "2024-05-01"
}
```

CORS is open (`Access-Control-Allow-Origin: *`), so the API can also be called from pages served elsewhere.

## Member Record Shape

```json
{
  "id": 1,
  "name": "Alice Nguyen",
  "role": "Lead Engineer",
  "department": "Engineering",
  "location": "Singapore",
  "joined_at": "2021-03-15"
}
```

## Documentation

Per-file API docs can be generated with the built-in documentation generator:

```sh
node tools/docgen.js
```

It statically scans the project's `.js` and `.html` sources (functions, dependencies, env vars, API endpoints, exports) and writes markdown docs to `docs/` — one file per source file plus a [docs/README.md](docs/README.md) index. The `docs/` folder is auto-generated; don't edit it by hand, just re-run the command.

## Project Structure

```
app/
├── backend/
│   ├── package.json     # zero dependencies
│   ├── server.js        # HTTP server: static frontend + REST API
│   ├── mock-db.js       # mock database (seed, load, save, query)
│   └── data/
│       └── members.json # created at first run; the persisted data
├── frontend/
│   └── index.html       # single-page UI (styles + scripts inline)
├── tools/
│   └── docgen.js        # documentation generator (node tools/docgen.js)
└── docs/                # generated documentation (output of docgen)
```
