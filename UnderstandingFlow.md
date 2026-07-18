# Understanding the Flow

A plain-language tour of what was built in this repo, how the pieces connect,
and who calls what, in what order.

## The one-sentence version

We took a small web app, and built a "review bot" for it — a team of AI
helpers that read a code change, each check it for a different kind of
problem, and combine their notes into one tidy review comment.

## The cast of characters

**1. The app being reviewed** — a simple team directory website.
- [backend/server.js](backend/server.js) — the server. It shows the web page
  and answers requests like "list all members" or "add a member".
- [backend/mock-db.js](backend/mock-db.js) — a pretend database. It keeps the
  member list in a file on disk.
- [frontend/index.html](frontend/index.html) — the web page people see.
- [backend/server.test.js](backend/server.test.js) — a safety net: 8
  automatic checks that prove the app behaves correctly. If someone breaks
  the app, these checks fail and tell us.

**2. The rulebook** — [docs/review-policy.md](docs/review-policy.md).
Before building the bot, we wrote down what a *good* review means: what kinds
of problems to look for (broken logic, missing tests, security holes, messy
style), how serious each finding can be, and rules that stop the bot from
being noisy (at most 10 comments, only talk about lines that changed, saying
nothing is allowed).

**3. The review team** — four AI helpers, each defined by a small
instruction file:
- [.claude/agents/pr-explorer.md](.claude/agents/pr-explorer.md) — the
  **scout**. It reads the code change and the code around it, then writes a
  short briefing (300 words max) so nobody else has to read whole files.
- [.claude/agents/code-reviewer.md](.claude/agents/code-reviewer.md) — the
  **logic checker**. Only looks for bugs and readability problems.
- [.claude/agents/security-reviewer.md](.claude/agents/security-reviewer.md)
  — the **security checker**. Only looks for security holes.
- [.claude/agents/test-reviewer.md](.claude/agents/test-reviewer.md) — the
  **test checker**. Only asks "is this change covered by tests?"

Each checker is deliberately narrow — a helper with one job gives sharper
answers than one trying to do everything.

**4. The manager** — [.claude/skills/pr-review/SKILL.md](.claude/skills/pr-review/SKILL.md).
The playbook the main AI session follows. It decides which checkers a given
change needs, sends the scout out first, then runs the checkers **at the same
time** (not one after another), and hands their notes to the sorter.

**5. The sorter** — [bot/merge-findings.mjs](bot/merge-findings.mjs).
Plain code, no AI. It takes the checkers' notes, throws out anything that
breaks the rulebook, removes duplicates (two checkers flagging the same
line), keeps only the 10 most serious findings, and formats the final review.
Its own behavior is proven by 12 checks in
[bot/test/pipeline.test.mjs](bot/test/pipeline.test.mjs) — which were
written *before* the sorter existed, so the tests defined what "correct"
meant (that's the test-driven development part).

**6. The practice dummies** — three git branches with deliberate mistakes,
used to test the bot: `fixture/logic-bug` (sorting flipped),
`fixture/security-bug` (a safety check deleted), `fixture/clean` (harmless
change — the bot should stay quiet).

**7. The future automation** — [.github/workflows/pr-review.yml](.github/workflows/pr-review.yml)
and [.github/workflows/issue-triage.yml](.github/workflows/issue-triage.yml).
Recipes that would run this whole pipeline automatically on GitHub whenever
someone opens a pull request or an issue. They are written but **switched
off** — turning them on requires pushing the repo to GitHub and adding a paid
API key, both deliberately skipped.

## Who calls what, and when

Here is the actual run we did, on the branch with the deleted safety check:

1. **The main session** (the manager, following the skill playbook) looks at
   which files changed — nothing more.
2. It sends the **scout** to investigate. The scout reads the change, reads
   around it, and reports back: "a validation check was removed; because of
   how the database sorts members, this can crash the member list and corrupt
   the data file."
3. The manager hands the change + the scout's briefing to all **three
   checkers at once**. They work in parallel — the whole round took 16
   seconds instead of ~25.
4. Each checker returns a short structured list of findings. All three
   independently flagged the same deleted line as a serious problem, each
   from its own angle.
5. The manager saves those lists to files and runs the **sorter**:
   `node bot/merge-findings.mjs <files>`. Four raw findings go in; one
   duplicate is removed; three come out, formatted.
6. The result is the finished review —
   [docs/sample-review.md](docs/sample-review.md) — exactly the comment the
   GitHub automation would post if it were switched on.

## Why it's built this way

- **The scout exists** so the checkers (and the manager) never read whole
  files — everyone works from a short briefing, which keeps every helper fast
  and focused.
- **The checkers are separate** so each stays sharp, and so they can run
  simultaneously.
- **The sorter is plain code, not AI**, because AI output varies — every rule
  that *can* be enforced mechanically (limits, duplicates, formatting) is,
  and is covered by tests.
- **The app's own tests** made the risky parts safe: we reorganized
  [backend/server.js](backend/server.js) internals and proved nothing broke
  because all 8 checks still passed.

## Where to look next

[SUBMISSION.md](SUBMISSION.md) is the formal write-up mapping everything here
to the 12 assignment steps, including what was skipped (live GitHub runs) and
exactly how to switch the automation on later.
