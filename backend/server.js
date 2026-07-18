'use strict';

// Team Directory server: serves the static frontend and a REST API
// for members, backed by the JSON-file mock database.

const http = require('http');
const fs   = require('fs');
const path = require('path');
const db   = require('./mock-db');

const PORT = process.env.PORT || 8080;
const FRONTEND_FILE = path.join(__dirname, '..', 'frontend', 'index.html');

// ── Helper to parse POST body from stream ─────────────────────
// Read the full request body and JSON-parse it.
function getBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try { resolve(JSON.parse(body)); }
      catch (err) { reject(err); }
    });
    req.on('error', reject);
  });
}

// ── Request router ────────────────────────────────────────────
// Route each request to the frontend page, an API endpoint, or 404.
async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  const url = req.url.split('?')[0];

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  // ── Frontend ─────────────────────────────────────────────
  if ((url === '/' || url === '/index.html') && req.method === 'GET') {
    try {
      const html = fs.readFileSync(FRONTEND_FILE);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(html);
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Frontend not found', detail: err.message }));
    }
  }

  res.setHeader('Content-Type', 'application/json');

  // ── GET /api/health ──────────────────────────────────────
  if (url === '/api/health' && req.method === 'GET') {
    res.writeHead(200);
    return res.end(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }));
  }

  // ── GET /api/version ─────────────────────────────────────
  if (url === '/api/version' && req.method === 'GET') {
    res.writeHead(200);
    return res.end(JSON.stringify({ version: '1.0.0' }));
  }

  // ── GET /api/members ─────────────────────────────────────
  if (url === '/api/members' && req.method === 'GET') {
    const t0 = Date.now();
    const members = db.getMembers();
    const ms = Date.now() - t0;

    res.writeHead(200);
    return res.end(JSON.stringify({
      source   : 'mock-db (JSON file)',
      query_ms : ms,
      members,
    }));
  }

  // ── POST /api/members (Add Member) ───────────────────────
  if (url === '/api/members' && req.method === 'POST') {
    try {
      const body = await getBody(req);

      if (!body.name || !body.role || !body.department || !body.location || !body.joined_at) {
        res.writeHead(400);
        return res.end(JSON.stringify({ error: 'Missing required fields' }));
      }

      const member = db.addMember(body);

      res.writeHead(201);
      return res.end(JSON.stringify({ message: 'Member added successfully', member }));
    } catch (err) {
      console.error('[POST /api/members] Error:', err.message);
      res.writeHead(400);
      return res.end(JSON.stringify({ error: 'Invalid request body', detail: err.message }));
    }
  }

  // ── 404 ──────────────────────────────────────────────────
  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Not found' }));
}

// ── Start server ──────────────────────────────────────────────
const server = http.createServer(handler);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[server] Listening on http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});
