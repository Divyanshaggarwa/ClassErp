# ADR 002: Present-Only Attendance with Revocation

**Status:** Accepted

## Decision
Store a row only when a student is present. Absent = roster minus non-revoked rows. A CR marking absent sets `revoked = true` instead of deleting.

## Rationale
- `UNIQUE(session_id, student_id)` makes marking idempotent under double-taps and races.
- Fewer writes; history and audit preserved.

## Consequences
- Absentee queries use `NOT EXISTS`/`LEFT JOIN`.
- Roster size at the time of a session matters for percentages; keep `is_active` rather than deleting users.
- A student cannot un-revoke themselves (`REVOKED_BY_CR`).
