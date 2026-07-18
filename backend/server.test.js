'use strict';

// Integration tests for the Team Directory server. The server is run as a
// child process against a temp data directory (MOCK_DB_DIR), so tests never
// touch backend/data/.

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const PORT = 8199;
const BASE = `http://localhost:${PORT}`;

let child;
let tmpDir;

async function waitForServer(retries = 50) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`${BASE}/api/health`);
      if (res.ok) return;
    } catch {
      await new Promise(r => setTimeout(r, 100));
    }
  }
  throw new Error('server did not start');
}

before(async () => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'team-dir-test-'));
  child = spawn(process.execPath, [path.join(__dirname, 'server.js')], {
    env: { ...process.env, PORT: String(PORT), MOCK_DB_DIR: tmpDir },
    stdio: 'ignore',
  });
  await waitForServer();
});

after(() => {
  child.kill();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('GET /api/health returns ok', async () => {
  const res = await fetch(`${BASE}/api/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.status, 'ok');
});

test('GET /api/version returns the version', async () => {
  const res = await fetch(`${BASE}/api/version`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).version, '1.0.0');
});

test('GET / serves the frontend HTML', async () => {
  const res = await fetch(`${BASE}/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  assert.match(await res.text(), /<html/i);
});

test('GET /api/members returns 8 seeded members sorted by joined_at desc', async () => {
  const res = await fetch(`${BASE}/api/members`);
  assert.equal(res.status, 200);
  const { members } = await res.json();
  assert.equal(members.length, 8);
  for (let i = 1; i < members.length; i++) {
    assert.ok(members[i - 1].joined_at >= members[i].joined_at,
      `members[${i - 1}] (${members[i - 1].joined_at}) should not be older than members[${i}] (${members[i].joined_at})`);
  }
});

test('POST /api/members rejects a body with missing fields', async () => {
  const res = await fetch(`${BASE}/api/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'No Role' }),
  });
  assert.equal(res.status, 400);
});

test('POST /api/members rejects a non-JSON body', async () => {
  const res = await fetch(`${BASE}/api/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: 'not json',
  });
  assert.equal(res.status, 400);
});

test('POST /api/members adds a member and persists it', async () => {
  const res = await fetch(`${BASE}/api/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Person', role: 'Tester', department: 'Quality',
      location: 'Remote', joined_at: '2026-01-01',
    }),
  });
  assert.equal(res.status, 201);
  const { member } = await res.json();
  assert.equal(member.id, 9);

  const list = await (await fetch(`${BASE}/api/members`)).json();
  assert.equal(list.members.length, 9);
  assert.equal(list.members[0].name, 'Test Person');
});

test('unknown routes return 404', async () => {
  const res = await fetch(`${BASE}/api/nope`);
  assert.equal(res.status, 404);
});
