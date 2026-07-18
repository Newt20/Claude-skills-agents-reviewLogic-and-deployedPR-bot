# PR Review Bot — Submission

A PR review bot built from Claude Code subagents, tested with TDD, and
packaged as GitHub Actions workflows. Target repo: this Team Directory app
(zero-dependency Node server + JSON mock DB + `node --test` suite).

Constraint honored throughout: **no pushing, no GitHub repo creation, no paid
API calls.** Everything that costs money is written and committed but marked
inactive; everything else ran locally and is verified.

## (a) Review logic definition

[docs/review-policy.md](docs/review-policy.md) — four categories (`logic`,
`tests`, `security`, `style`), three severities (`blocker`/`warning`/`nit`),
and the noise rules that keep the bot useful: changed-lines only, max 10
findings, every finding needs file:line + concrete suggestion, empty review
is valid, skip generated files.

## (b) Subagent architecture

| Agent | File | Why it exists |
|---|---|---|
| pr-explorer | [.claude/agents/pr-explorer.md](.claude/agents/pr-explorer.md) | Reads the diff and surrounding code so reviewers don't have to; returns a ≤300-word summary, keeping file dumps out of every other context. |
| Plan stage | [.claude/skills/pr-review/SKILL.md](.claude/skills/pr-review/SKILL.md) | The orchestrator: picks which reviewers a diff needs, dispatches them in parallel, merges results. Never reads changed files itself. |
| code-reviewer | [.claude/agents/code-reviewer.md](.claude/agents/code-reviewer.md) | Logic + style only — narrow scope keeps findings sharp. |
| security-reviewer | [.claude/agents/security-reviewer.md](.claude/agents/security-reviewer.md) | Security only; separate so blockers aren't diluted by nits. |
| test-reviewer | [.claude/agents/test-reviewer.md](.claude/agents/test-reviewer.md) | Coverage only; the one agent that reads test files. |

Flow: orchestrator → explorer (summary) → selected reviewers **in parallel**,
each fed only diff + summary → JSON findings → deterministic merge
([bot/merge-findings.mjs](bot/merge-findings.mjs)) → one review comment.

Design principle: every rule that can be enforced by ordinary testable code
(schema, dedupe, cap, formatting) lives in `bot/`; the subagents only do the
judgment part.

## (c) Context management strategy

Context is treated as the scarce resource the architecture is built around:

1. **Isolation** — each subagent has its own context window; the orchestrator
   only ever sees ≤300-word summaries and JSON arrays, never file contents.
   In the live demo each reviewer consumed ~25k tokens that never touched the
   main session.
2. **Minimal hand-off** — reviewers receive exactly two inputs: the diff
   hunks and the explorer summary. Not the repo, not each other's output.
3. **Hard caps** — summary ≤300 words; findings capped at 10 (highest
   severity kept) by the merge stage.
4. **Structured returns** — agents return JSON matching the policy schema,
   so the merge is cheap and the orchestrator never re-reads prose.
5. **Selective dispatch** — the Plan stage skips irrelevant reviewers
   (e.g. no security-reviewer for docs-only diffs).

## (d) TDD tests

- [bot/test/pipeline.test.mjs](bot/test/pipeline.test.mjs) — 12 deterministic
  tests written **before** [bot/merge-findings.mjs](bot/merge-findings.mjs)
  existed (red → implement → green). They pin: tolerant parsing of agent
  output, policy-schema validation, skip-path filtering, dedupe keeping
  highest severity, the 10-finding cap, and the review markdown format.
  Run: `node --test bot/`
- [backend/server.test.js](backend/server.test.js) — 8 integration tests for
  the target app (`npm test` in `backend/`), run against a temp data dir.
- Fixture branches with planted bugs (the eval set): `fixture/logic-bug`
  (inverted sort), `fixture/security-bug` (validation removed),
  `fixture/clean` (harmless comment change). Expected bot behavior: flag the
  first two, stay quiet on the third.

## (e) Refactoring notes

Target: `handler()` in [backend/server.js](backend/server.js) — a 75-line
if-chain mixing routing with handling. Refactored (commit
`Refactor server request handling to a declarative route table`) into six
named handler functions plus a `"METHOD path" → handler` lookup table; adding
an endpoint is now one function + one table line. All 8 integration tests
passed before and after — zero behavior change.

## (f) GitHub Actions workflows

- [.github/workflows/pr-review.yml](.github/workflows/pr-review.yml) —
  `pull_request` (opened/synchronize) → run `node --test bot/` → run the
  pr-review skill via `anthropics/claude-code-action@v1` → post one review
  comment. Permissions: `contents: read`, `pull-requests: write` only. The
  API key is referenced only as `${{ secrets.ANTHROPIC_API_KEY }}`; fork PRs
  don't receive secrets and are skipped.
- [.github/workflows/issue-triage.yml](.github/workflows/issue-triage.yml) —
  `issues: opened` → label (type + priority) + one comment. **Automatic:**
  labels and the triage comment (cheap to undo). **Human-approved only:**
  anything touching code — the workflow has no `contents: write`, so it is
  structurally incapable of pushing. Auto-fix policy: a fix is proposed as a
  separate `bot/fix-*` PR; merging it is the human approval step. Nothing
  ever pushes to the author's branch.

To activate later: push the repo to GitHub, add `ANTHROPIC_API_KEY` under
Settings → Secrets → Actions. No other changes needed.

## (g) Live run evidence

GitHub-hosted runs (screenshots, live PR, auto-fix/triage on real issues)
are blocked by this submission's no-push / no-cost constraint. Substitute:
the full pipeline ran locally end-to-end on `fixture/security-bug`:

1. Explorer summarized the diff and found the blast radius (removed
   validation → un-dated members → `getMembers()` sort throws → data file
   corrupted).
2. Three reviewers ran **in parallel** (4.1s, 5.0s, 16.0s → 16s wall vs
   ~25s sequential, ~1.6× faster — the Step 9 win).
3. Each independently flagged `backend/server.js:68` as a blocker in its own
   category; the merge stage deduped a duplicate tests-finding (4 raw → 3
   final) and produced [docs/sample-review.md](docs/sample-review.md) — the
   exact comment the Actions workflow would post.
