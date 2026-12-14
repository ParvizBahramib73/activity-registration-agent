# Jumbula response mapper test plan

Status: implemented and executed offline with synthetic fixtures on 2026-12-14.

## Automated coverage
Implemented in:
- `tests/jumbula-normalizer.test.mjs`
- `tests/jumbula-handler.test.mjs`

Coverage includes:
1. Valid Activity mapping and trusted tenant association.
2. Decimal price range preservation.
3. Age restrictions only when `ageType=age`; no grade-to-age conversion.
4. HTML description stripping and script/style removal.
5. Multiple session mapping joined by exact activity ID.
6. `scheduleId` mapped to `sessionId`.
7. `spotLeft` mapped to reported maximum configured capacity; `remainingSeats` always null, including spotLeft=0.
8. Explicit null versus missing versus observed empty arrays and numeric zero.
9. Expired and frozen records excluded from active recommendation state.
10. WaitList distinct from Regular.
11. Unknown ActivityType and registration enum strings preserved; unsupported type cannot produce a FamilyHub URL.
12. Missing/invalid Activity ID quarantined.
13. Business domain mismatch blocks FamilyHub URL.
14. Missing Sessions response remains unknown, not an observed empty list.
15. Configuration and facet DTOs parsed separately from per-activity data.
16. Page-index pagination metadata preserved.
17. Invalid envelopes and collection shapes fail closed.
18. Private handler fetches four endpoint responses and returns normalized records; no-token/no-cookie upstream behavior remains asserted.
19. QA route authentication, same-origin, tenant allowlist and Durable Object budget remain covered by handler tests.
20. Normalizer rejects unapproved, disabled, production and partner-owned tenant contexts.
21. Nested explicit-null business metadata and missing/null restriction provenance are preserved.
22. Missing, explicit-null and observed-empty session collections remain distinct.

## Synthetic-only execution
The supplied `JUMBULA_SYNTHETIC_RESPONSE_FIXTURES.json` explicitly labels all cases as fictional source-shaped bodies, not captured Gateway responses. The automated mapper tests use independently constructed fictional in-memory DTOs matching the inspected source contract. Neither suite uses a live API response.

## Known limitations
- No live Gateway request or actual QA widget response has been sampled.
- The mapper requires the Activity business domain to match the server-provisioned tenant domain before creating a FamilyHub URL. Missing or conflicting domain fails closed; no fallback is guessed.
- Only `Class` is enabled for FamilyHub link generation in this pilot.
- Capacity, remaining seats, full status, fees, taxes and checkout totals are not derived from the current endpoints.
- FamilyHub remains authoritative for eligibility, capacity, total and payment.
- The ActivityGate active-widget preflight is not atomic.
- Synthetic provenance and API-owner approval cannot be established from catalog DTOs.

## Latest CI evidence
GitHub Actions run: https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49259416764
Latest Node run: 89 passed, 0 failed; Cloudflare Wrangler preview and AI-test dry-run builds passed. Chromium browser job is still running for the latest commit; prior completed run passed 8/8.
