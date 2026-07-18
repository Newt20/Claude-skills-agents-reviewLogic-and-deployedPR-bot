'use strict';

// Mock database: an in-memory member list persisted to a JSON file,
// standing in for the MySQL `members` table.

const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.MOCK_DB_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'members.json');

const SEED = [
  { name: 'Alice Nguyen',  role: 'Lead Engineer',      department: 'Engineering', location: 'Singapore',    joined_at: '2021-03-15' },
  { name: 'Bob Rahman',    role: 'Product Manager',    department: 'Product',     location: 'Kuala Lumpur', joined_at: '2020-07-01' },
  { name: 'Clara Osei',    role: 'UX Designer',        department: 'Design',      location: 'Accra',        joined_at: '2022-01-10' },
  { name: 'David Kim',     role: 'Backend Developer',  department: 'Engineering', location: 'Seoul',        joined_at: '2021-11-22' },
  { name: 'Eva Santos',    role: 'Data Analyst',       department: 'Analytics',   location: 'Sao Paulo',    joined_at: '2023-02-28' },
  { name: 'Frank Müller',  role: 'DevOps Engineer',    department: 'Platform',    location: 'Berlin',       joined_at: '2020-09-05' },
  { name: 'Grace Okonkwo', role: 'Frontend Developer', department: 'Engineering', location: 'Lagos',        joined_at: '2022-06-17' },
  { name: 'Hassan Ali',    role: 'QA Engineer',        department: 'Quality',     location: 'Cairo',        joined_at: '2021-08-30' },
];

let members = [];
let nextId = 1;

// Load members from the data file, seeding it with sample data on first run.
function load() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    members = JSON.parse(raw);
    nextId = members.reduce((max, m) => Math.max(max, m.id), 0) + 1;
    console.log(`[mock-db] Loaded ${members.length} members from ${DATA_FILE}`);
  } catch {
    members = SEED.map((m, i) => ({ id: i + 1, ...m }));
    nextId = members.length + 1;
    save();
    console.log(`[mock-db] Seeded ${members.length} members`);
  }
}

// Write the current member list to the data file.
function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(members, null, 2));
}

// Return all members sorted by joined_at, most recent first.
function getMembers() {
  return [...members].sort((a, b) => b.joined_at.localeCompare(a.joined_at));
}

// Insert a new member, assign it an id, and persist the list.
function addMember({ name, role, department, location, joined_at }) {
  const member = { id: nextId++, name, role, department, location, joined_at };
  members.push(member);
  save();
  return member;
}

load();

module.exports = { getMembers, addMember };
