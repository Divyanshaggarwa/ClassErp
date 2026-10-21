# Changelog

All notable changes to ClassERP are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) · Versioning: [SemVer](https://semver.org/).

## [Unreleased]
### Changed
- Rewrote the full documentation set (PRD, architecture, database, security, roadmap, ADRs).
- Passkey moved out of the readable `sessions` table into `session_secrets`; students mark attendance through a validated RPC instead of a direct INSERT.
- Standardised timers: start = 15 min, resume = 10 min, extend = +5 min.
- iOS strategy simplified: installable PWA from the web app (no separate Expo Web build).

### Added
- `WORKFLOW.md` and the Google Stitch prompt pack (`docs/stitch/`).
- Onboarding status (Not logged in / Profile pending / Active), Students directory, Exports library (stored PDFs/CSVs), student history with Present/Absent/Late, "Late" tagging after resume, CR password reset, My attendance for CRs, optional push notifications.
- Roster is 53 (51 students + 2 CRs); class roll number = `serial_no`; `exam_roll_no` entered at first login.
- `DESIGN_SYSTEM.md`, `UX_FLOWS.md`, `API.md`, `TESTING.md`.
- ADR 006 (server-validated attendance RPC) and ADR 007 (shared design tokens).
- Tables: `subjects`, `audit_log`, `session_secrets`, `passkey_attempts`.
- Brute-force protection, server-time countdown, authorised PDF export.

## [0.1.0] - 2026-10-19
### Added
- Project initialisation.
- Architecture, database and security documentation (first draft).
- Monorepo scaffold with Next.js and Expo.
