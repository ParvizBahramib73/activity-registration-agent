# ADR-001: Jumbula read-only discovery and FamilyHub handoff

- Status: Proposed isolated sandbox foundation; live tenant rollout NOT approved.
- Date: 2026-12-14
- Scope: Independent proof of concept only.

## Decision
Use the four WebConnect v1 catalog endpoints for read-only activity discovery, then hand the parent to the existing FamilyHub activity page after an explicit Register action. Do not reproduce cart, parent authentication, participant selection, forms, checkout or payment in the AI Worker.

## Source-confirmed Gateway behavior
The Azure DevOps APIGateway audit inspected qa and master:
- All four catalog actions are explicitly `AllowAnonymous`.
- The Gateway forwards the four catalog requests to ActivityGate without the caller's Authorization header.
- A Gateway test file asserts no downstream Authorization forwarding for the four public reads. These tests were inspected, not executed.
- APIGateway qa/master fingerprints matched for the key controller/service/startup files examined.

Operations:
- POST /v1/WebConnects/{webConnectId}/GetWebConnectActivities
- POST /v1/WebConnects/{webConnectId}/GetWebConnectActivitiesSessions
- GET /v1/WebConnects/{webConnectId}/GetWebConnectFilter
- GET /v1/WebConnects/{webConnectId}/GetConfigurationSetting

The Gateway route binds `webConnectId` as a Guid. The browser anonymous-token bootstrap is not required by these four actions in the inspected Gateway source. Deployed ingress behavior remains unverified. `AllowAnonymous` is not equivalent to approval for an independent external integration.

## ActivityGate tenant and publication scope
The ActivityGate audit compared 40 relevant files in qa and master by SHA-256; all 40 matched. The inspected public handlers:
- Load the persisted WebConnect by GUID and derive BusinessId, nullable PartnerId, direct activity IDs, group IDs and all-activity/group settings from that stored widget.
- A child/business-owned widget returns activities scoped to its own business.
- A partner-owned widget intentionally returns its own business plus its linked child businesses. This broader partner scope depends on correct persisted partner relationships.
- Caller-supplied activity IDs only narrow the already-scoped query; they cannot expand the base scope.
- The published query excludes deleted, unpublished, frozen, expired and non-qualifying activities/schedules/sessions.
- All four routes exclude soft-deleted widgets.
- Only `GetWebConnectFilter` checks that the widget status is active. `GetWebConnectActivities`, `GetWebConnectActivitiesSessions` and `GetConfigurationSetting` do not check active status.
- Existing unit tests cover child/partner scope, unrelated scope rejection, unpublished/expired filtering, assignments, facets and sessions. No public-read regression test for inactive widgets across all four routes and no end-to-end Gateway → ActivityGate → SQL tenant test were identified. Tests were inspected, not run.

Important: calling `GetWebConnectFilter` immediately before another public read is a best-effort active-widget preflight. It reduces exposure from stale allowlist entries but is not an atomic revocation guarantee; a widget could be disabled between preflight and the subsequent read. The Worker must also require a server-provisioned active allowlist and an API-owner-approved synthetic sandbox widget. Do not represent the preflight as a replacement for a server-side fix to the three handlers.

## Authentication boundary
The separate legacy anonymous-token path calls AuthenticationServer, which issues a JWT signed with HMAC-SHA256. This is server-side JWT signing and is distinct from the browser HMAC request signature. The frontend HMAC key is public client material and is not confidential. The Worker client does not reproduce that HMAC, request an anonymous token, or send a bearer token for the four catalog reads.

## FamilyHub handoff
The URL emitted by WebConnect is:
`https://family.jumbula.com/{bizDomain}/activity-page/{encodeURIComponent(btoa(activityId))}?type={encodeURIComponent(btoa(activityType))}`

QA host: `https://family.greenteaplanet.com`
Development host: `https://family.aftersearch.com`

The link contains no guest cart identifier or parent token. FamilyHub obtains its own anonymous credential/session. Guest cart continuity across its login-origin transition remains NOT TESTED.

## Implementation in this branch
- `backend/integrations/jumbula/webconnect-client.mjs`: four fixed read-only operations, three API host allowlist, HTTPS only, GUID validation, strict filter allowlist, bounded response/timeouts, no cookies, no Authorization header, no redirects. Before Configuration, Activities or Sessions reads, it calls `GetWebConnectFilter`; any error blocks the subsequent read.
- `backend/integrations/jumbula/tenant-config.mjs`: resolves a tenant key only against server-provisioned mapping. For this pilot it requires `enabled: true`, `sandboxApproved: true`, `scopeType: "business"`, a QA or development environment, a valid WebConnect GUID and business domain. Production and partner-owned widgets are rejected by this pilot resolver.
- `backend/integrations/jumbula/familyhub-url.mjs`: validates FamilyHub origin and URL segments, then reproduces the observed Base64 + URI encoding.
- Tests use mocked fetch and synthetic GUIDs only.
- The client is wired to a separate private Worker route `POST /api/internal/jumbula/{tenantKey}/activities`, but the route and console are disabled by default in every Wrangler config. No real Gateway request has been made. Public MockProgramService remains unchanged.
- The route requires a high-entropy `JUMBULA_INTERNAL_TOKEN`, same-origin browser request (or a non-browser request without Origin), a server-owned QA tenant mapping, and a per-tenant Durable Object read budget. The console never stores the token and clears the password field after each request.

## Server-side tenant mapping shape
Synthetic example only:
```json
{
  "demo-club": {
    "environment": "qa",
    "webConnectId": "123e4567-e89b-42d3-a456-426614174000",
    "businessDomain": "demo-club",
    "enabled": true,
    "sandboxApproved": true,
    "scopeType": "business"
  }
}
```
Only the tenant key is selected by a fixed route. Widget GUID, business domain and environment come from this server-side mapping, never from the model or an arbitrary browser-supplied ID/host. Partner-owned widgets are not supported in this first pilot because their scope intentionally spans linked businesses and requires an explicit reviewed business set.


## QA candidate found in dashboard — 2026-12-14
The user-provided read-only dashboard investigations report **Parviz test** under **Razi club**, displayed Active with one assignment.
- **CONFIRMED:** The embed's `webConnectKey` is the persisted `WebConnect.Id`; the rendered embed value matched the ID in the authenticated Dashboard instructions route. The actual GUID is redacted and not stored in this public repository.
- **CONFIRMED:** The four catalog endpoints accept that same GUID directly as `{id}` in `/v1/WebConnects/{id}/...`; no key-to-ID exchange operation exists in the reviewed Andromeda flow.
- **CONFIRMED:** `bizDomainName` is used for browser anonymous-token activation and as a FamilyHub fallback when the activity has no business domain. It is not part of the catalog database lookup; the API route uses the GUID alone.
- **CONFIRMED:** The Dashboard assignment count is plain display text, not a link or button. No detail action was exposed in the inspected row. No editor, unlabeled action, deletion dialog or mutation action was used in the later inspection.
- **CONFIRMED from source:** The authenticated management `GET /WebConnects/{id}` operation requires authentication and WebsiteCreator/View WebConnect permission. Its DTO returns configured direct activity and group ID/name references, widget status, AllActivities and AllGroups flags. The assignment count is computed from group activity counts plus deduplicated direct activities, so a count of one does not prove one direct activity.
- **UNKNOWN:** persisted `BusinessId`, `PartnerId` and owner type. The management DTO does not expose these fields.
- **UNKNOWN:** effective group members, activity type, owning business, publication/active/frozen/expired state and synthetic provenance. The management DTO does not provide these facts.
- **UNKNOWN:** independent headless Worker approval. Azure DevOps searches for five specific phrases returned zero accessible work-item and wiki matches; this is a scoped negative search, not proof that no approval exists elsewhere.
The candidate must NOT be added to the Worker tenant allowlist or used for a headless request until ownership, assignment/activity provenance and publication, synthetic status, and API-owner approval are verified. The public repository intentionally does not store the actual key.


## Management DTO access investigation — 2026-12-14
A follow-up read-only Dashboard investigation found no standalone view that invokes the authenticated management `GET /WebConnects/{id}` and displays its DTO. Existing frontend callers are edit/create/copy flows; the GET was NOT issued in the inspected session, so that session's authorization is UNKNOWN (no 401/403 was observed).
- The management DTO source declares `Groups`, `Activities`, `AllActivities` and `AllGroups`. If obtained through an already-authorized QA owner surface, these fields can identify configured direct activity/group references.
- The DTO does not expose persisted BusinessId/PartnerId/owner type, effective group members, activity type, publication/validity flags or synthetic provenance.
- The separate AdminDashboard Activity Details route exists and is guarded, but it was NOT TESTED because no verified activity ID was available.
- The Dashboard's "1 assignment" remains a computed count, not evidence of one direct activity.

Next evidence request: ask the QA owner for a redacted read-only management DTO export (GUID removed) containing status, AllActivities, AllGroups, direct Activities[] and Groups[]; for each referenced activity, provide an authorized Activity Details/QA record with ID, name, type, owning business, published/active/frozen/expiry state and synthetic provenance. Separately obtain written API-owner approval for independent private Worker reads. Do not invoke the management GET from an edit route or bypass its permission model.

## Required before wiring Phase A
1. Obtain explicit API/product-owner approval for headless use of the four anonymous catalog routes from an independent Cloudflare Worker.
2. Obtain a provisioned QA business-owned WebConnect GUID and business-domain mapping; use synthetic tenant data.
3. Resolve the inactive-widget inconsistency: preferably enforce active status in all four ActivityGate public handlers and add regression tests. Until then, keep the Worker preflight and allowlist; understand that preflight is not atomic.
4. Obtain ActivityGate owner confirmation of partner/child relationship integrity and published-activity semantics.
5. Verify deployed QA ingress matches the inspected APIGateway and ActivityGate qa source.
6. Obtain sanitized actual response fixtures for list, sessions, filters and configuration; map fields only when types/semantics are confirmed.
7. Confirm pagination semantics and upstream maximum page size. The local limit=50 is a conservative client bound, not a verified Gateway maximum. Frontend offsets 0,1,2 do not prove upstream page semantics; ActivityGate source indicates page-index offset multiplied by limit.
8. Establish per-tenant rate limits, cache isolation, timeouts, redacted logs and schema validation.
9. Verify FamilyHub guest-cart continuity after login in authorized sandbox; do not run real checkout/payment.
10. Keep public Mock mode unchanged until QA evidence and approval are recorded.

## Security
The client permits only the three source-confirmed HTTPS API hosts (`apigateway.jumbula.com`, `apigateway.greenteaplanet.com`, `apigateway.aftersearch.com`). It sends no Authorization header or cookies to the four AllowAnonymous actions, validates WebConnect GUIDs, bounds filters and response sizes, and refuses redirects. The tenant resolver accepts only a server-provisioned active/approved sandbox business-widget mapping and rejects production and partner scope. The FamilyHub URL builder allows only the three observed FamilyHub origins and validates identifiers before encoding.

## Non-goals
No parent/family API, child data, cart writes, registration mutation, payment, webhook, production deployment, live model enablement or credential reuse.

## Verification status
Automated tests use mocked fetch only. No live Gateway calls, token requests, FamilyHub navigation, login, guest cart, registration or payment have been executed. PR remains Draft; do not merge or deploy this integration foundation before review.

## Evidence classification
- **CONFIRMED:** APIGateway qa/master source marks four catalog actions AllowAnonymous and does not forward caller Authorization; ActivityGate qa/master relevant 40-file fingerprints match; owner/partner scoping and activity publication predicates; active check only on facets route; existing unit test coverage/coverage gaps; exact routes/methods; WebConnect GUID binding; FamilyHub URL encoding and hosts; frontend page offsets 0,1,2 and limit 50.
- **INFERRED:** A no-token server-side client is technically compatible with inspected Gateway source, subject to deployed ingress, ActivityGate runtime and API-owner approval. Facet preflight is a best-effort active-widget check, not an atomic revocation guarantee.
- **UNKNOWN/BLOCKED:** deployed ingress behavior; API-owner approval; live tenant data integrity; explicit policy for disabled widgets; rate limits and effective runtime quotas; actual response DTO guarantees; FamilyHub cart continuity.
- **NOT TESTED:** live Gateway, deployed QA, real FamilyHub navigation/login/cart and any write/payment operation.

## Latest automated verification
Commit `ca1251fe2421e4019470aa169e0cb58ac2ca76a1` passed GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49241286035: 60/60 Node tests, 8/8 Chromium tests and both Cloudflare Wrangler dry-run builds. The integration tests use mocked fetch only. This verifies the client-side preflight behavior and sandbox allowlist validation, not actual widget status in deployed ActivityGate. The preflight is subject to a time-of-check/time-of-use race and does not replace a server-side fix.

## Response normalization implementation — 2026-12-14
The private route now fetches a four-endpoint snapshot: GetWebConnectFilter (active-widget preflight), then GetConfigurationSetting, GetWebConnectActivities and GetWebConnectActivitiesSessions. It runs `normalizeJumbulaCatalog` before returning data to the private console. The mapper is source-backed and records field provenance (observed, explicitNull, missing, derived, invalid, notApplicable/unknown), quarantines rows without valid activity IDs, and joins sessions by exact activityId.

Important semantics enforced by the mapper:
- `spotLeft` maps to `reportedScheduleCapacityMaximum`; `remainingSeats` is always null.
- Sessions `scheduleId` maps to `sessionId` (session record ID).
- Age bounds are mapped only when `ageType=age`; grade is never converted to age.
- Unknown ActivityType/registration strings are preserved; only `Class` with valid ID and an activity business domain matching the provisioned tenant can produce a FamilyHub URL.
- Missing/conflicting business domain fails closed; the mapper does not use the activity slug or guess a fallback.
- Description HTML is stripped/capped; online meeting links are omitted from model-facing data.
- Regular registration recommendation requires explicit `isExpired=false`, `isFrozen=false` and `registration.eligible=Regular`; WaitList remains separate and unknown states stay unknown.

Automated synthetic test evidence: 85/85 Node tests passed in GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49259416764. This run's browser and Cloudflare build jobs were still in progress when inspected; use the completed workflow for final all-job status. All API fetches in tests are mocked; no live Jumbula response has been observed. See `docs/JUMBULA_ACTIVITY_NORMALIZATION_SCHEMA.md` and `docs/JUMBULA_RESPONSE_MAPPER_TEST_PLAN.md`.
