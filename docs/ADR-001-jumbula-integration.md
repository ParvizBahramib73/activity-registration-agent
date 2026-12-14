# ADR-001: Jumbula read-only discovery and FamilyHub handoff

- Status: Proposed implementation foundation; live integration NOT enabled.
- Date: 2026-12-14
- Scope: Independent proof of concept only.

## Decision
Use the WebConnect v1 consumer endpoints for read-only activity discovery, then hand the parent to the existing FamilyHub activity page on an explicit Register action. Do not reproduce cart, parent authentication, participant selection, forms, checkout or payment in the AI Worker.

## Evidence
The 2026-12-14 read-only audit found the following WebConnect client operations in Andromeda:
- POST /v1/WebConnects/{webConnectId}/GetWebConnectActivities
- POST /v1/WebConnects/{webConnectId}/GetWebConnectActivitiesSessions
- GET /v1/WebConnects/{webConnectId}/GetWebConnectFilter
- GET /v1/WebConnects/{webConnectId}/GetConfigurationSetting

The Andromeda browser widget obtains an anonymous token, but the APIGateway source audit confirms the four catalog actions are explicitly AllowAnonymous and forwards no caller Authorization header to ActivityGate. The four catalog reads therefore do not depend on widget-token bootstrap in the inspected source. The separate anonymous-token issuer remains relevant to other flows; its browser HMAC key is public client material and is not used by this Worker client.

The FamilyHub URL emitted by WebConnect is:
https://family.jumbula.com/{bizDomain}/activity-page/{encodeURIComponent(btoa(activityId))}?type={encodeURIComponent(btoa(activityType))}
QA host: https://family.greenteaplanet.com
Development host: https://family.aftersearch.com

The link contains no guest cart identifier or parent token. FamilyHub obtains its own anonymous credential/session. Guest cart continuity across its login-origin transition remains NOT TESTED.

## Implementation boundary
This branch adds a read-only HTTP client that deliberately sends no bearer token or cookies to the four source-confirmed anonymous catalog routes, validates the WebConnect GUID and filters, and uses bounded responses/timeouts. A separate tenant resolver maps a caller-facing tenant key to a server-provisioned WebConnect GUID, business domain and fixed API/FamilyHub environment. It does not call the company gateway, map unknown response DTOs, or wire the real client into public routes. No real credentials or tenant identifiers are included. Public MockProgramService remains unchanged.

## Required before wiring Phase A
1. Product/API owner approves the target sandbox and independent Worker usage.
2. Provide a provisioned WebConnect ID and business-domain mapping via server-side secret/configuration, not model input.
3. Confirm whether /anonymous-token is approved for server-side use and exact HMAC signature/header requirements.
4. Obtain sanitized response fixtures for list/detail/session, including errors, pagination and filter semantics.
5. Confirm exact activity type and business-domain fields and verify URL parity with Andromeda.
6. Establish per-tenant throttling/cache isolation, timeouts, redacted logs and schema validation.
7. Test only with authorized synthetic sandbox data.

## Security
The client permits only the three source-confirmed HTTPS API environment hosts (`apigateway.jumbula.com`, `apigateway.greenteaplanet.com`, `apigateway.aftersearch.com`), sends no Authorization header or cookies to the four AllowAnonymous catalog actions, validates WebConnect GUIDs, bounds filters and response sizes, and refuses redirects. The tenant resolver accepts only a server-provisioned tenant key mapping; model/user-supplied widget IDs and API hosts are not accepted. The browser HMAC key is public client material and is not reused as a Worker secret. The URL builder allows only the three observed FamilyHub origins and validates identifiers before encoding.

## Non-goals
No parent/family API, child data, cart writes, registration mutation, payment, webhook, production deployment, or live model enablement.


## Environment mapping and authentication boundary
Source-confirmed environment pairing: Production `apigateway.jumbula.com` → `family.jumbula.com`; QA `apigateway.greenteaplanet.com` → `family.greenteaplanet.com`; development `apigateway.aftersearch.com` → `family.aftersearch.com`. These are explicit allowlists in the code, not an assertion that the Worker is authorized to call them.

The Angular anonymous-token request signs a timestamp and SHA-256 body digest using an HMAC key included in the frontend build. That key is not confidential and must not be copied into Cloudflare secrets. A separate API-owner-approved Worker credential, grant, scope, tenant mapping and expiry/refresh contract are required.

## Verification — 2026-12-14
GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49229493265 on commit 80bfebc22f7d8fa1663cf6d45ed4a87609bc9f33: 58/58 Node tests passed, 8/8 Chromium tests passed, and both Wrangler public/private dry-run builds passed. All API tests use mocked fetch; no live Gateway, OAuth, FamilyHub navigation, login or guest cart was tested. The client remains unconnected to Worker routes.

## Evidence status
CONFIRMED from source audit: endpoint paths, filter field names, observed bearer usage, FamilyHub URL encoding/hosts.
INFERRED: the read-only adapter boundary is suitable for the first pilot.
UNKNOWN/BLOCKED: Gateway implementation, anonymous-token signing and external-client support, response DTO guarantees, authoritative tenant enforcement.
NOT TESTED: live API calls, credentials, actual URL navigation, guest-cart continuity, real FamilyHub login/payment.
