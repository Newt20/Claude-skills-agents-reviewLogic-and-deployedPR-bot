// Merge stage of the PR review pipeline: takes raw reviewer-agent outputs,
// validates them against docs/review-policy.md, dedupes, caps, and formats
// the final review markdown. Pure logic — no LLM calls.
//
// CLI: node bot/merge-findings.mjs <findings-file...>   (prints markdown)

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SEVERITIES = ['blocker', 'warning', 'nit'];
const CATEGORIES = ['logic', 'tests', 'security', 'style'];
const SKIP_PATHS = [/^backend\/data\//, /package-lock\.json$/, /\.lock$/];
const MAX_FINDINGS = 10;

// Agent output is text: maybe a bare JSON array, maybe fenced, maybe prose.
// Unusable output degrades to "no findings" rather than crashing the review.
export function parseFindings(text) {
  const candidates = [text];
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) candidates.unshift(fence[1]);
  const bracket = text.match(/\[[\s\S]*\]/);
  if (bracket) candidates.push(bracket[0]);

  for (const c of candidates) {
    try {
      const parsed = JSON.parse(c.trim());
      if (Array.isArray(parsed)) return parsed;
    } catch { /* try next candidate */ }
  }
  return [];
}

export function validateFindings(findings) {
  return findings.filter(f =>
    f && typeof f === 'object' &&
    typeof f.file === 'string' && f.file.length > 0 &&
    !SKIP_PATHS.some(re => re.test(f.file)) &&
    Number.isInteger(f.line) && f.line >= 0 &&
    SEVERITIES.includes(f.severity) &&
    CATEGORIES.includes(f.category) &&
    typeof f.finding === 'string' && f.finding.length > 0 &&
    typeof f.suggestion === 'string' && f.suggestion.length > 0
  );
}

const rank = f => SEVERITIES.indexOf(f.severity);

// One finding per root cause: same file+line+category collapses to the
// most severe report of it.
export function dedupeFindings(findings) {
  const byKey = new Map();
  for (const f of findings) {
    const key = `${f.file}:${f.line}:${f.category}`;
    const prev = byKey.get(key);
    if (!prev || rank(f) < rank(prev)) byKey.set(key, f);
  }
  return [...byKey.values()];
}

export function capFindings(findings, max = MAX_FINDINGS) {
  return [...findings].sort((a, b) => rank(a) - rank(b)).slice(0, max);
}

export function formatReview(findings) {
  if (findings.length === 0) {
    return 'PR review: no findings — nothing in this diff met the review-policy bar.';
  }
  const lines = ['## PR review', ''];
  for (const f of findings) {
    lines.push(`- **[${f.severity}] ${f.category}** — \`${f.file}:${f.line}\``);
    lines.push(`  ${f.finding}`);
    lines.push(`  *Suggestion:* ${f.suggestion}`);
    lines.push('');
  }
  lines.push(`_${findings.length} finding(s). Severity: blocker > warning > nit._`);
  return lines.join('\n');
}

export function mergeRawOutputs(texts) {
  const all = texts.flatMap(t => validateFindings(parseFindings(t)));
  return capFindings(dedupeFindings(all));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const texts = process.argv.slice(2).map(p => readFileSync(p, 'utf8'));
  console.log(formatReview(mergeRawOutputs(texts)));
}
