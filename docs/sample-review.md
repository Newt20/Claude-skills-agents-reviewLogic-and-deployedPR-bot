## PR review

- **[blocker] logic** — `backend/server.js:68`
  Removing the validation guard lets addMember persist members with missing joined_at (and other required fields). mock-db.js getMembers() sorts via b.joined_at.localeCompare(a.joined_at), which throws a TypeError when joined_at is undefined, crashing subsequent GET /api/members requests and leaving corrupted data in members.json.
  *Suggestion:* Restore the required-field check (name/role/department/location/joined_at) before calling db.addMember(body), returning 400 with an error message when any field is missing.

- **[blocker] security** — `backend/server.js:68`
  The validation guard that rejected POST /api/members requests missing name/role/department/location/joined_at was removed, so addMember() now persists arbitrary/incomplete attacker-controlled input directly via db.addMember(body) with no server-side checks.
  *Suggestion:* Restore the required-field validation (400 response with an error message) before calling db.addMember(body), or add equivalent validation in mock-db.js's addMember so unvalidated input can never reach the data store.

- **[blocker] tests** — `backend/server.js:68`
  The diff removes the input-validation guard in addMember that returned 400 for a POST /api/members body missing name/role/department/location/joined_at. This causes the existing test 'POST /api/members rejects a body with missing fields' (backend/server.test.js:77-84) to fail, since a body of {name: 'No Role'} will now return 201 instead of the asserted 400.
  *Suggestion:* Either restore the validation guard in backend/server.js addMember, or if the behavior change is intentional, update/remove the test at backend/server.test.js:77-84 explicitly in this diff rather than leaving it broken.

_3 finding(s). Severity: blocker > warning > nit._
