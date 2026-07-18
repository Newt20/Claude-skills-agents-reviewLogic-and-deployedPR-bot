---
name: pr-review
description: Review a pull request with the subagent pipeline - explore the diff, run focused reviewers in parallel, merge findings into one review. Use when asked to review a PR, branch, or diff against the repo's review policy.
---

# PR Review Pipeline

Orchestrates the review of a diff (a branch vs `main`, or a GitHub PR).
You are the Plan stage: you decide which reviewers run, dispatch them, and
merge their output. You never read changed files yourself — subagents do.

## Steps

1. **Resolve the diff.** Determine base and head refs (default: `main...<branch>`).
   Run `git diff --stat <base>...<head>` only — enough to see which files
   changed, not their contents.

2. **Explore.** Launch the `pr-explorer` agent with the base/head refs.
   It returns a ≤300-word context summary.

3. **Plan.** From the summary and file list, pick reviewers:
   - `code-reviewer` — always, unless the diff is docs/comments only.
   - `security-reviewer` — if the diff touches request handling, validation,
     filesystem access, headers, or dependencies.
   - `test-reviewer` — if the diff touches product code (skip for test-only
     or docs-only diffs).
   Skipping an irrelevant reviewer is expected, not an optimization.

4. **Review in parallel.** Launch all selected reviewers **in one message**
   (parallel background agents). Each gets: the diff hunks
   (`git diff <base>...<head>`) and the explorer summary — nothing else.
   Each returns a JSON findings array per `docs/review-policy.md`.

5. **Merge.** Write each agent's raw output to the scratchpad as
   `findings-<agent>.json`, then run:
   `node bot/merge-findings.mjs <files...>`
   which validates, dedupes, caps at 10 (highest severity kept), and prints
   the final review markdown.

6. **Deliver.** Post/print the merged markdown as the review. If there are
   zero findings, the review says so in one line — do not pad it.
