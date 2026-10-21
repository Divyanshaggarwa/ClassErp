# ADR 003: ERP ID as Pseudo-Email

**Status:** Accepted

## Decision
Login identifier is `<erp_id>@<ERP_EMAIL_DOMAIN>` (single shared constant). Email confirmation disabled. Default password = ERP ID with forced change on first login, enforced by the database (`must_change_password`).

## Consequences
- No email-based reset; CR resets manually (dashboard or admin script).
- Verify the domain passes Supabase validation; prefer a domain you control to avoid third-party ownership of the address.
- Real contact email is collected in the profile step.
