# Jumbula deterministic recommendation engine

Status: implemented on `feat/jumbula-readonly-foundation`; tested with synthetic normalized catalog records only. Not connected to the parent-facing public widget or an LLM.

## Design
`backend/agent/jumbula-discovery.mjs` consumes the normalized `JumbulaActivity` catalog and explicit parent criteria. It does not call a model, perform semantic guesses, infer capacity, or create registrations.

Accepted criteria:
- `age`: integer 0–18; the private recommendation route and console require an explicit child age before previewing results. The pure matcher accepts omitted age for offline/general use, but a parent-facing flow must ask rather than infer it.
- `activity`: exact category or subcategory label.
- `day`: one of Monday–Sunday; uses source weekday summary, or a session's local weekday only when an IANA time-zone is available.
- `maxPrice` + `currency`: both required together; amount is a decimal string and currency is a three-letter uppercase code. Exact decimal comparison is used without floating-point rounding. The full listed price maximum must be within the budget and currency must match exactly.
- No level, capacity or location filter is accepted because the normalized endpoint contract does not provide authoritative evidence for those filters.

## Result buckets
- `matches`: every requested criterion is positively verified and registration is explicitly `Regular`, not expired/frozen, with a verified FamilyHub URL.
- `needsConfirmation`: no known hard exclusion exists, but a requested constraint or registration fact is missing/unknown. These are not presented as confirmed matches.
- `waitlist`: explicit waitlist state, only after all requested criteria are verified.
- `excluded`: a known criterion mismatch or disabled/expired/frozen registration.

Unknown is not treated as false, zero, free, available, unrestricted or matching. Grade is not converted to age. A missing price or mismatched currency does not pass a budget check. If an age was requested and an age range is missing/grade-based, the activity goes to needsConfirmation. Unknown registration status or missing FamilyHub URL cannot be promoted to a match.

## Capacity and checkout
The API does not provide remaining seats. `spotLeft` is configured maximum capacity, not availability. The result always includes a disclaimer that FamilyHub verifies final availability and eligibility. No result is a reservation or registration.

## Private QA route
- `POST /api/internal/jumbula/{tenantKey}/activities`: returns normalized catalog.
- `POST /api/internal/jumbula/{tenantKey}/recommendations`: accepts `{ "filter": {...}, "criteria": {...} }`, fetches the same guarded four-endpoint snapshot, normalizes it and applies deterministic matching.
- Both routes require the same private bearer secret, same-origin check, server-side approved Business-owned QA tenant and per-tenant upstream read budget (four units per snapshot). They remain disabled by default.
- The private console can switch between catalog inspection and recommendation preview. Budget amount and currency must be supplied together. The token is cleared after every request and is not persisted.

## LLM boundary
The future LLM may extract parent intent into this strict criteria schema, but must ask the parent for the child's age before returning recommendations if it is not already known. and explain only the returned match reasons. It must not invent activity IDs, prices, ages, schedules, currency, registration status or URLs. Server-side deterministic validation and tenant scoping remain authoritative. If the model returns an unsupported field or incomplete budget, reject the criteria and ask a clarification.

## Validation
Synthetic test coverage in `tests/jumbula-discovery.test.mjs` and `tests/jumbula-handler.test.mjs` covers age/activity/day/price, exact decimal comparison, currency mismatch, missing metadata, grade restriction, session weekday with IANA timezone, waitlist, unknown registration, FamilyHub URL, tenant-scoped route, and invalid criteria. All Gateway fetches are mocked. No live QA request, customer data, registration or payment is involved.
