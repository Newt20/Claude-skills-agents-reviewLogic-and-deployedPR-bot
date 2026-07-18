# PR Review Policy

The contract for what the review bot checks and how it reports. Every reviewer
subagent embeds its slice of this policy, and the bot's tests assert against it.

## Categories

| Category | What counts |
|---|---|
| `logic` | Code that produces wrong results or crashes: off-by-one, inverted conditions, wrong sort order, unhandled rejection, broken persistence. |
| `tests` | Changed behavior with no test added, a test deleted or weakened to make the diff pass, or a new endpoint with zero coverage. |
| `security` | Unvalidated user input reaching the DB or filesystem, path traversal, injection, secrets committed in the diff, CORS/headers loosened without reason. |
| `style` | Code inconsistent with the surrounding file: naming, comment density, error-handling shape. Only when it hurts readability — not taste. |

## Severity

- `blocker` — merging this breaks behavior or opens a security hole.
- `warning` — likely problem or missing test; author should respond before merge.
- `nit` — minor; author may ignore.

## Noise rules (what keeps the bot useful)

1. Comment **only on lines changed in the PR** (plus their direct blast radius).
2. **Max 10 findings** per review; if more, keep the highest severity.
3. Every finding must have `file`, `line`, a one-sentence problem statement, and a concrete suggestion.
4. Never restate the diff or praise unchanged code. **An empty review is a valid review.**
5. Skip generated/runtime files: `backend/data/`, lockfiles.
6. One finding per root cause — no duplicates across categories.

## Output schema

Reviewer subagents return a JSON array (empty allowed):

```json
[{ "file": "backend/server.js", "line": 87, "severity": "blocker",
   "category": "security", "finding": "…", "suggestion": "…" }]
```

`severity` ∈ blocker|warning|nit, `category` ∈ logic|tests|security|style.
