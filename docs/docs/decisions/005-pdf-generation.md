# ADR 005: Server-Side PDF Generation

**Status:** Accepted (revised)

## Decision
Generate PDFs with `pdf-lib` in a Next.js route handler using `service_role`, **after verifying the caller's JWT and CR role**.

## Rationale
- Keeps the service key off clients; consistent output on every device.
- Column allow-list prevents arbitrary data access.
- `drawTextSafely`: shrink 10 → 5 pt, then wrap; paginate when `y < 60` with repeated header and page numbers.

## Consequences
- Each export uses a serverless invocation (fine for ~53 rows).
- Mobile needs network access to the web API and uses the share sheet for delivery.
