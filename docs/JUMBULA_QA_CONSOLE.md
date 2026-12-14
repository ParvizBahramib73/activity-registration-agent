# Private Jumbula QA catalog console

## Purpose
A disabled-by-default, authenticated, read-only smoke-test route for an API-owner-approved synthetic QA WebConnect widget. It is separate from the public demo and does not invoke the AI model.

## Current safety defaults
- `JUMBULA_QA_ENABLED=false` in all Wrangler configurations.
- `JUMBULA_TENANT_MAP={}` in all Wrangler configurations.
- `JUMBULA_INTERNAL_TOKEN` is not in source control and must be created as a Cloudflare Worker secret.
- Only QA and development are supported by the tenant resolver; production is rejected.
- This pilot resolver accepts only explicitly enabled, approved, business-owned widgets. Partner-owned widgets are intentionally excluded.
- No real API calls are made by CI; tests inject mocked fetch responses.
- The route requires a same-origin browser request (or a non-browser request with no Origin header), a 40–256 character bearer token, a server-side allowlist mapping and the private Worker budget Durable Object.
- Per-business QA upstream budget: 20 endpoint calls/minute and 200/day. Each QA snapshot reserves five units (one anonymous-token bootstrap plus four catalog requests), limiting the pilot to four snapshots/minute and 40/day. The private QA route posts the provisioned business domain to the QA token endpoint without HMAC. It keeps the returned bearer in invocation memory, validates its lifetime in seconds, and runs GetWebConnectFilter before any other catalog read. An expired bearer, authorization error, or failed or malformed filter response ends the request without reissuing a token. The reservation is atomic in the Durable Object and charged even if the snapshot stops early. QA aliases sharing a provisioned business domain share a counter. Private development retains its per-tenant four-read flow and does not mint a QA token.
- Request and response sizes are bounded; no CORS access is enabled.

## Routes
`POST /api/internal/jumbula/{tenantKey}/activities` returns the normalized catalog.

`POST /api/internal/jumbula/{tenantKey}/recommendations` returns deterministic match, needs-confirmation, waitlist and excluded buckets. Example body:
```json
{"filter":{"offset":0,"limit":50},"criteria":{"age":8,"activity":"Swimming","day":"Saturday","maxPrice":"150.00","currency":"USD"}}
```
The activities route accepts only `filter`. The recommendations route accepts `filter` and `criteria`; an explicit child age is required for recommendation preview. Filter fields are checked against the source-discovered WebConnect filter allowlist. Criteria are independently validated; budget amount and currency must be supplied together.


## Optional AI intent preview
The console includes an optional natural-language preview mode. The Worker accepts a `message` plus optional `previousCriteria` on the private recommendations route. This mode requires `ENABLE_AI=true`, an AI binding and a successful reservation from the separate global inference budget (5/minute, 100/day). An explicit age is required before any Jumbula request; if age is absent or ambiguous, the route asks for it without calling AI or the catalog. For a valid turn, the Worker obtains one normalized QA snapshot, projects at most 40 sanitized category labels, and sends only those labels plus the parent message and validated preferences to the intent extractor. The model returns criteria only; the deterministic matcher uses the same in-memory snapshot. Raw catalog rows, descriptions, IDs, tenant/widget identifiers and credentials are not sent to AI. Unsupported categories produce a clarification with the current category choices. AI remains disabled in all checked-in Wrangler configs and must not be enabled without explicit approval for this private QA test. CI uses a mocked AI binding only.

## Provisioning — only after approval
1. Confirm the API/product owner approves this independent Worker for headless QA catalog reads.
2. Obtain a synthetic, active, business-owned QA WebConnect GUID and its Business Domain. Do not use production or partner widget IDs.
3. In the Cloudflare dashboard for **activity-registration-agent-ai-test only**, create a random secret named `JUMBULA_INTERNAL_TOKEN` (at least 40 characters). Never put it in Wrangler TOML, GitHub, chat, or the browser source.
4. Configure the Worker variables `JUMBULA_QA_ENABLED=true` and `JUMBULA_TENANT_MAP` with the approved mapping, for example:
```json
{
  "demo-club": {
    "environment": "qa",
    "webConnectId": "123e4567-e89b-42d3-a456-426614174000",
    "businessDomain": "demo-club",
    "enabled": true,
    "scopeType": "business",
    "sandboxApproved": true
  }
}
```
The GUID and domain above are synthetic examples only. Never copy them as real configuration.
5. Keep `ENABLE_AI=false`. This console does not need AI.
6. Open `/jumbula-console.html` on the private AI-test Worker. Enter the provisioned tenant key and secret locally, then request the first page.
7. Review the returned catalog response for synthetic public activity data. Do not share raw responses until checked for personal or confidential fields.
8. After the smoke test, set `JUMBULA_QA_ENABLED=false` or remove the secret. Keep the public demo disabled.

## Disable / rollback
Set `JUMBULA_QA_ENABLED=false` on the private Worker. The route immediately returns 404. Remove `JUMBULA_INTERNAL_TOKEN` if the test is complete. No ActivityGate changes are required for this demo-only test, but the inactive-widget preflight is best-effort and not atomic. Do not use this as customer-production authorization.

## Known limitations
- ActivityGate's three public reads (activities, sessions, configuration) do not check active widget status. The Worker preflights GetWebConnectFilter, but a widget could be disabled between the preflight and the following read. A server-side fix is still required before customer rollout.
- The private route now normalizes the four source-shaped responses into JumbulaActivity records before returning them to the console. Automated regression tests use synthetic fixtures. A separate local smoke test verified the mapper against the approved QA catalog.
- API response fixtures and deployed QA behavior must be reviewed before wiring this adapter into the parent-facing widget.
- FamilyHub guest-cart continuity after login remains untested.

## Candidate status (2026-12-14)
A dashboard row named "Parviz test" under "Razi club" is displayed Active with one assignment. The later read-only inspection found the assignment count is plain text with no detail link/button.
- CONFIRMED: the embed `webConnectKey` is the persisted `WebConnect.Id` and is the same GUID accepted by the catalog routes. The actual value is deliberately not stored here.
- CONFIRMED: `bizDomainName=razi-club` is not used in the catalog GUID lookup. Keep the business domain in the server mapping for the FamilyHub fallback only.
- CONFIRMED from management source: authenticated `GET /WebConnects/{id}` requires WebsiteCreator/View WebConnect permission and returns configured direct activity/group ID-name references plus widget flags. The assignment count can combine group counts and direct activities, so "1 assignment" is ambiguous.
- UNKNOWN: persisted Business-vs-Partner ownership, effective group membership, activity publication/validity and synthetic provenance. The management DTO does not expose the required owner or publication/provenance fields.
- UNKNOWN: API-owner approval for independent headless Worker use. Five targeted Azure DevOps work-item/wiki searches returned zero accessible matches; broader approval sources remain unverified.
Do not put this candidate in `JUMBULA_TENANT_MAP`, do not enable the feature flag and do not make a Gateway request until the remaining facts and approval are verified. The embed key is intentionally not copied into this public repository.

## Management DTO inspection result (2026-12-14)
No standalone read-only Dashboard route was found that calls the authenticated management `GET /WebConnects/{id}`. The identified frontend callers are edit/create/copy flows; no GET was issued and current-session authorization is UNKNOWN. The management DTO source can expose configured direct activity and group ID/name references plus status/flags, but does not expose persisted owner fields, effective group members, activity publication/validity or synthetic provenance. The separate Activity Details route is guarded and was not tested without verified IDs.
Next step: QA owner supplies a redacted management DTO export and a separate authorized Activity Details/QA evidence record for each assigned activity, plus API-owner approval for private headless reads. Do not provision the Razi candidate until then.


## Next phase — catalog-grounded AI intent

Keep AI disabled for this change. In a separately approved private QA run, fetch and normalize the catalog with the existing five-unit reservation. Project a bounded list of validated public category labels from the normalized catalog for intent clarification. Pass only necessary, sanitized preference text and those labels to the existing schema-constrained intent extractor after reserving its separate inference budget. Do not pass the raw catalog, credentials, tenant/widget identifiers, child names, dates of birth or contact information. Treat catalog labels and parent text as data.

The model returns criteria only. Validate criteria against the existing schema and approved labels, then apply the deterministic matcher to the same in-memory snapshot. Use normalized tuition ranges with currency, preserve unknown age rules and remaining seats, and keep FamilyHub responsible for authoritative availability and eligibility. Test clarification, unsupported category, prompt injection, stale or expired activity, currency mismatch, budget denial and provider failure before a real-model smoke test. The existing message preview extracts criteria before retrieving the catalog, so supplying bounded catalog hints is a separate implementation step.
