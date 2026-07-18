// Deterministic tests for the review pipeline's pure logic: parsing agent
// output, validating findings against docs/review-policy.md, deduping,
// capping, and formatting the final review. No LLM calls.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseFindings, validateFindings, dedupeFindings, capFindings, formatReview,
} from '../merge-findings.mjs';

const finding = (over = {}) => ({
  file: 'backend/server.js', line: 87, severity: 'blocker',
  category: 'security', finding: 'Validation removed.',
  suggestion: 'Restore the required-field check.', ...over,
});

// ── parseFindings: agent output is text, not guaranteed clean JSON ──

test('parseFindings reads a plain JSON array', () => {
  assert.deepEqual(parseFindings('[{"a":1}]'), [{ a: 1 }]);
});

test('parseFindings tolerates a fenced code block with prose around it', () => {
  const text = 'Here are my findings:\n```json\n[{"a":1}]\n```\nDone.';
  assert.deepEqual(parseFindings(text), [{ a: 1 }]);
});

test('parseFindings returns [] for unusable output instead of throwing', () => {
  assert.deepEqual(parseFindings('I found no issues.'), []);
  assert.deepEqual(parseFindings('{"not":"an array"}'), []);
});

// ── validateFindings: enforce the policy schema ──

test('validateFindings keeps schema-valid findings', () => {
  assert.deepEqual(validateFindings([finding()]), [finding()]);
});

test('validateFindings drops entries with bad severity, category, or missing fields', () => {
  const bad = [
    finding({ severity: 'catastrophic' }),
    finding({ category: 'vibes' }),
    finding({ file: '' }),
    finding({ line: 'eighty-seven' }),
    finding({ suggestion: '' }),
  ];
  assert.deepEqual(validateFindings(bad), []);
});

test('validateFindings drops findings in skipped paths (backend/data/, lockfiles)', () => {
  const skipped = [
    finding({ file: 'backend/data/members.json' }),
    finding({ file: 'package-lock.json' }),
  ];
  assert.deepEqual(validateFindings(skipped), []);
});

// ── dedupeFindings: one finding per root cause ──

test('dedupeFindings collapses same file+line+category, keeping highest severity', () => {
  const out = dedupeFindings([
    finding({ severity: 'warning' }),
    finding({ severity: 'blocker' }),
    finding({ severity: 'nit' }),
  ]);
  assert.equal(out.length, 1);
  assert.equal(out[0].severity, 'blocker');
});

test('dedupeFindings keeps findings that differ in file, line, or category', () => {
  const out = dedupeFindings([
    finding(),
    finding({ line: 90 }),
    finding({ category: 'logic' }),
  ]);
  assert.equal(out.length, 3);
});

// ── capFindings: max 10, highest severity wins ──

test('capFindings keeps at most 10, preferring higher severity', () => {
  const many = [
    ...Array.from({ length: 8 }, (_, i) => finding({ line: i, severity: 'nit' })),
    ...Array.from({ length: 4 }, (_, i) => finding({ line: 100 + i, severity: 'blocker' })),
  ];
  const out = capFindings(many, 10);
  assert.equal(out.length, 10);
  assert.equal(out.filter(f => f.severity === 'blocker').length, 4);
});

test('capFindings sorts blockers before warnings before nits', () => {
  const out = capFindings([
    finding({ severity: 'nit' }),
    finding({ severity: 'blocker', line: 1 }),
    finding({ severity: 'warning', line: 2 }),
  ], 10);
  assert.deepEqual(out.map(f => f.severity), ['blocker', 'warning', 'nit']);
});

// ── formatReview: the markdown the bot posts ──

test('formatReview with zero findings is a single approving line', () => {
  const md = formatReview([]);
  assert.equal(md.trim().split('\n').length, 1);
  assert.match(md, /no findings/i);
});

test('formatReview renders file:line, severity, category, finding, suggestion', () => {
  const md = formatReview([finding()]);
  assert.match(md, /backend\/server\.js:87/);
  assert.match(md, /blocker/i);
  assert.match(md, /security/);
  assert.match(md, /Validation removed\./);
  assert.match(md, /Restore the required-field check\./);
});
