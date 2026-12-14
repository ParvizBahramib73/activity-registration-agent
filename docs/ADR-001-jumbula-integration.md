# ADR-001: Jumbula read-only discovery and FamilyHub handoff

- Status: Proposed implementation foundation; live integration NOT enabled.
- Date: 2026-12-14
- Scope: Independent proof of concept only.

## Decision
Use the four WebConnect v1 catalog endpoints for read-only activity discovery, then hand the parent to the existing FamilyHub activity page after an explicit Register action. Do not reproduce cart, parent authentication, participant selection, forms, checkout or payment in the AI Worker.

## Source-confirmed Gateway behavior
The Azure DevOps APIGateway audit inspected qa and master:
- All four catalog actions are explicitly `AllowAnonymous`.
- The Gateway forwards the four catalog requests to ActivityGate without the caller's Authorization header.
- The browser widget still acquires an anonymous token, but that token is not used to authorize these four Gateway catalog actions in the inspected source.
- A Gateway test file asserts no downstream Authorization forwarding for the four public reads. These tests were inspected, not executed.
- APIGateway qa/master fingerprints matched for the key controller/service/startup files examined.

Operations:
- POST /v1/WebConnects/{webConnectId}/GetWebConnectActivities
- POST /v1/WebConnects/{webConnectId}/GetWebConnectActivitiesSessions
- GET /v1/WebConnects/{webConnectId}/GetWebConnectFilter
- GET /v1/WebConnects/{webConnectId}/GetConfigurationSetting

The Gateway route binds `webConnectId` as a Guid. The browser's anonymous-token bootstrap is not required by these four actions in the inspected Gateway source. Deployed ingress behavior and ActivityGate's downstream authorization remain unverified. `AllowAnonymous` is not equivalent to approval for an independent external integration.

## Authentication boundary
The separate legacy anonymous-token path calls AuthenticationServer, which issues a JWT signed with HMAC-SHA256. This is JWT signing by the server and is distinct from the browser HMAC request signature. The frontend HMAC key is included in the public browser build and is not confidential. The Worker client therefore does not reproduce that HMAC, request an anonymous token, or send a bearer token for the four catalog reads.

## FamilyHub handoff
The URL emitted by WebConnect is:
`https://family.jumbula.com/{bizDomain}/activity-page/{encodeURIComponent(btoa(activityId))}?type={encodeURIComponent(btoa(activityType))}`

QA host: `https://family.greenteaplanet.com`
Development host: `https://family.aftersearch.com`

The link contains no guest cart identifier or parent token. FamilyHub obtains its own anonymous credential/session. Guest cart continuity across its login-origin transition remains NOT TESTED.

## Implementation in this branch
- `backend/integrations/jumbula/webconnect-client.mjs`: four fixed read-only operations, three approved host allowlist, HTTPS only, GUID validation, strict filter allowlist, bounded response/timeouts, no cookies, no Authorization header, no redirects.
- `backend/integrations/jumbula/tenant-config.mjs`: resolves a caller-facing tenant key only against a server-provisioned mapping. It returns the WebConnect GUID, business domain and fixed API/FamilyHub environment pairing. The mapping is not accepted from model output.
- `backend/integrations/jumbula/familyhub-url.mjs`: validates FamilyHub origin and URL segments, then reproduces the observed Base64 + URI encoding.
- Tests use mocked fetch and synthetic GUIDs only.
- This client is not wired into public/private Worker routes and no real Gateway request has been made. Public MockProgramService remains unchanged.

## Server-side tenant mapping shape
The Worker may be configured with a server-owned JSON mapping (synthetic example only):
```json
{
  "demo-club": {
    "environment": "qa",
    "webConnectId": "123e4567-e89b-42d3-a456-426614174000",
    "businessDomain": "demo-club"
  }
}
```
Only the tenant key is selected by a fixed route. Widget GUID, business domain and environment come from this server-side mapping, never from the model or an arbitrary browser-supplied URL/ID.

## Required before wiring Phase A
1. Obtain explicit API/product-owner approval for headless use of the four anonymous catalog routes from an independent Cloudflare Worker.
2. Obtain a provisioned QA WebConnect GUID and business-domain mapping; use synthetic tenant data.
3. Obtain ActivityGate source access or written technical confirmation of tenant/widget isolation, disabled-widget behavior, cross-business rules and published-activity filtering.
4. Verify deployed QA ingress matches the inspected APIGateway qa source.
5. Obtain sanitized actual response fixtures for list, sessions, filters and configuration; map fields only when their types/semantics are confirmed.
6. Confirm pagination semantics and upstream maximum page size. The local limit=50 is a conservative client bound based on frontend usage, not a verified Gateway maximum. Frontend offsets 0,1,2 do not prove whether Gateway offset is page number or record offset.
7. Establish per-tenant rate limits, cache isolation, timeouts, redacted logs and schema validation.
8. Verify FamilyHub guest-cart continuity after login in authorized sandbox; do not run real checkout/payment.
9. Keep public Mock mode unchanged until QA evidence and approval are recorded.

## Security
The client permits only the three source-confirmed HTTPS API hosts (`apigateway.jumbula.com`, `apigateway.greenteaplanet.com`, `apigateway.aftersearch.com`). It sends no Authorization header or cookies to the four AllowAnonymous actions, validates WebConnect GUIDs, bounds filters and response sizes, and refuses redirects. The tenant resolver accepts only a server-provisioned tenant-key mapping. The browser HMAC key is public client material and is not reused as a Worker secret. The URL builder allows only the three observed FamilyHub origins and validates identifiers before encoding.

## Non-goals
No parent/family API, child data, cart writes, registration mutation, payment, webhook, production deployment, live model enablement or credential reuse.

## Verification status
Automated tests use mocked fetch only. No live Gateway calls, token requests, FamilyHub navigation, login, guest cart, registration or payment have been executed. PR remains Draft; do not merge or deploy this integration foundation before review.

## Evidence classification
- **CONFIRMED:** APIGateway qa/master source marks four catalog actions AllowAnonymous; gateway does not forward caller Authorization to ActivityGate; exact routes/methods; WebConnect GUID binding; FamilyHub URL encoding and environment hosts; frontend page offsets 0,1,2 and limit 50.
- **INFERRED:** A no-token server-side client is technically compatible with the inspected Gateway source, subject to deployed ingress and downstream rules.
- **UNKNOWN/BLOCKED:** ActivityGate tenant/widget enforcement; deployed ingress behavior; headless API-owner approval; actual pagination semantics/limits; actual response DTO guarantees where no Gateway/ActivityGate source fixture is available; FamilyHub cart continuity.
- **NOT TESTED:** Live Gateway, deployed QA, real FamilyHub navigation/login/cart and any write/payment operation.
