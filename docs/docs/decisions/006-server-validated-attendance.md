# ADR 006: Server-Validated Attendance via RPC

**Status:** Accepted · **Supersedes:** direct-INSERT marking in the first draft

## Context
The first draft stored `passkey` in `sessions` (readable by all students) and let students INSERT attendance directly. Anyone could read the code through the API and mark from anywhere.

## Decision
- Passkey lives in `session_secrets` (CR-only RLS).
- Students call `mark_attendance(session_id, passkey)`; the function validates profile status, session liveness, attempt limit and passkey, then inserts idempotently.
- No direct writes to attendance, sessions or audit tables for any client role.

## Consequences
- Logic is testable in SQL and identical for web and mobile.
- Slight added latency (one RPC) — well within the 3 s target.
