# Private Jumbula QA catalog console

## Purpose
A disabled-by-default, authenticated, read-only QA console for an API-owner-approved synthetic WebConnect widget. It supports catalog inspection, deterministic recommendation preview and an optional, separately gated Workers AI intent preview. It never performs registration, checkout or payment.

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
The console includes an optional natural-language preview mode. The Worker accepts a `message` plus optional `previousCriteria` on the private recommendations route. This mode requires `ENABLE_AI=true`, an AI binding and a successful reservation from the separate global inference budget (5/minute, 100/day). The inference reservation is taken only after a successful catalog snapshot and only when at least one category hint exists, so failed/empty catalog reads do not consume model-inference quota. An explicit age is required before any Jumbula request; if age is absent or ambiguous, the route asks for it without calling AI or the catalog. For a valid turn, the Worker obtains one normalized QA snapshot, projects at most 40 sanitized category labels, and sends only those labels plus the parent message and validated preferences to the intent extractor. The model returns criteria only; the deterministic matcher uses the same in-memory snapshot. Raw catalog rows, descriptions, IDs, tenant/widget identifiers and credentials are not sent to AI. Unsupported categories produce a clarification with the current category choices. AI remains disabled in all checked-in Wrangler configs and must not be enabled without explicit approval for this private QA test. CI uses a mocked AI binding only.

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
5. Keep `ENABLE_AI=false` for the first deployment and catalog-only smoke test.
6. Open `/jumbula-console.html` on the private AI-test Worker. Enter the provisioned tenant key and secret locally, then request the first catalog page. Never paste the console secret or upstream bearer into chat, source control or browser storage.
7. Review the normalized response for synthetic public activity data, correct categories, age restrictions, price/currency, schedules, registration state and FamilyHub URLs. Do not share raw responses until checked for personal or confidential fields.
8. Only after the catalog-only check passes, obtain separate explicit approval for live Workers AI inference and confirm the inference budget/cost limit. Then set `ENABLE_AI=true` on **activity-registration-agent-ai-test only**, keep the public demo unchanged, and send one synthetic parent message with an explicit child age and a category known to exist in the QA catalog. Verify the model input contains only the bounded category hints, parent message and validated preference context; verify the output criteria are exact catalog labels and deterministic results come from the same snapshot.
9. Immediately set `ENABLE_AI=false` again after the single smoke test and review the response, budget consumption and Worker logs for accidental sensitive data. Then set `JUMBULA_QA_ENABLED=false` or remove the console secret when QA is complete. Keep the public demo disabled.

## Disable / rollback
Set `JUMBULA_QA_ENABLED=false` on the private Worker. The route immediately returns 404. Remove `JUMBULA_INTERNAL_TOKEN` if the test is complete. No ActivityGate changes are required for this demo-only test, but the inactive-widget preflight is best-effort and not atomic. Do not use this as customer-production authorization.

## Known limitations
- ActivityGate's three public reads (activities, sessions, configuration) do not check active widget status. The Worker preflights GetWebConnectFilter, but a widget could be disabled between the preflight and the following read. A server-side fix is still required before customer rollout.
- The private route normalizes four source-shaped responses into JumbulaActivity records. CI uses synthetic fixtures; a separate local smoke test previously verified the mapper against the approved QA catalog, but the later token/budget hardening was not repeated against the live QA API.
- Phase B's intent extraction and matching are fully covered by mocked CI tests. A live Workers AI call against an approved QA tenant has not been performed.
- The Phase B intent route is not yet wired into the public parent-facing widget. Do not connect it to customer traffic.
- FamilyHub guest-cart continuity after login remains untested.

## Razi Club pilot — owner-confirmed (2026-12-14)

The owner has now explicitly confirmed the following for the QA widget:

- **Widget:** `Parviz test`, Business-owned.
- **Business domain:** `razi-club`.
- **Assignment type:** one direct Activity assignment, not a Group assignment.
- **Publication:** the WebConnect widget is published; the assigned Activity is visible.
- **Environment:** QA data is test data. The application/API behavior is the same code path as Master/Production, but the QA and Production hosts are different.
- **QA API host:** `https://apigateway.greenteaplanet.com`.
- **Production/Master host:** `https://apigateway.jumbula.com`; this project must not call it.
- **Authorization:** the owner explicitly approved independent headless read-only catalog access from the private QA Worker.

The embed's `webConnectKey` value is used as the WebConnect ID in the private server-side tenant mapping. The exact GUID is intentionally not recorded in this public repository; use the value from the owner-provided iframe only in the Cloudflare private Worker configuration.

This confirmation supersedes the earlier UNKNOWN entries for Business-vs-Partner ownership, direct-vs-Group assignment, publication/visibility and API-owner approval. It does not authorize production access, registration, checkout or payment. It also does not by itself authorize live AI inference; keep `ENABLE_AI=false` until a separate inference smoke-test approval is recorded.

## Razi QA provisioning state

**Owner prerequisites: CONFIRMED. Cloudflare runtime provisioning: NOT YET VERIFIED.**

The current implementation reserves the five-unit upstream QA budget before the token bootstrap and four catalog reads. It reserves the separate AI inference budget only after a successful normalized snapshot and only if at least one category hint is available. A failed catalog read or empty category list does not spend an inference unit.

Do not treat the owner confirmations as proof that the Cloudflare Worker has the correct bindings. The private Worker still needs its QA-only tenant mapping and internal console secret configured, then a read-only smoke test must verify the actual deployed runtime.


## Phase B implementation status (2026-12-14)

Catalog-grounded AI intent is implemented and CI-verified. For a valid parent message, the Worker first obtains and normalizes one QA snapshot, derives up to 40 sanitized category labels, then calls Workers AI with only those labels, the latest parent message and validated preference context. The tool schema restricts activity selection to current catalog labels. Deterministic matching uses the same snapshot. Missing/ambiguous age is clarified before AI or Jumbula calls. Unsupported categories return a clarification and preserve validated context.

This does **not** authorize a live model call. The owner has now confirmed the Razi Club pilot prerequisites and approved independent headless read-only QA catalog access. The private Worker still requires a controlled deployment and post-deployment verification. AI remains disabled until a separate live-inference approval is recorded.


## Age clarification guard

Natural-language intent preview requires an explicit child age from 0 through 18. Missing age, multiple different ages, or an explicit age outside this range returns a clarification before the model or Jumbula catalog is called. This prevents an invalid correction from silently reusing a previously stored age. English numeric and common word-form phrasing are covered by regression tests; this is not yet a multilingual/Persian numeral parser.


## GitHub-native deployment (recommended when the repository is not cloned locally)

A manual GitHub Actions workflow is now present on the repository default branch `master` (merged via PR #5) and on the reviewed Phase B branch at `.github/workflows/deploy-private-qa.yml`. GitHub requires a `workflow_dispatch` file to exist on the default branch before the Run workflow button appears. It checks out only `feat/parent-agent-phase-b-verify`, requires the manual input `confirm_deploy=yes`, verifies the exact private Worker name, `keep_vars=true`, AI-disabled source configuration and absence of a Production Jumbula origin, runs Node and Chromium regression tests, performs a Wrangler dry-run, then deploys only `activity-registration-agent-ai-test` with Dashboard variables preserved.

No local clone or PowerShell is required. Before the first run, add **one** GitHub Actions repository secret:
- `CLOUDFLARE_API_TOKEN`: create a dedicated Cloudflare API token for this deployment. Prefer the new **Editor** role scoped to the single `activity-registration-agent-ai-test` Worker, plus **Account Settings: Read** for Wrangler identity/account discovery. If the account UI only offers legacy permissions, use **Workers Scripts: Write** and **Account Settings: Read**, scoped to this account. Do not grant Zone, DNS, KV, R2, billing, user-write or Global API Key permissions. Cloudflare documents that deploying an existing Worker requires Worker Editor; account Settings Read is used by Wrangler identity discovery. citeturn210464search1turn210464search2

The Cloudflare Account ID is already set in the workflow from the account ID shown in the dashboard URL; it is not a secret. Do not create a second secret for it. Do not use the Global API Key. Do not put the API token in repository files, workflow inputs, issues, PR comments or chat. Navigate to GitHub repository Settings → Secrets and variables → Actions → New repository secret and add `CLOUDFLARE_API_TOKEN`. Then open Actions → Deploy private Parent Agent QA Worker → Run workflow, select branch `feat/parent-agent-phase-b-verify`, choose `yes` for the explicit confirmation, and run it. AI remains disabled and Dashboard variables/secrets are preserved. This is a manual deployment; it does not deploy on every push.


## Deployment workflow CI status

The generated-config deployment workflow and its static regression tests now pass CI: 146/146 Node, 8/8 Chromium, and both Wrangler dry-runs (run 49339108916). The earlier failing run was caused by a stale test expectation, not a deploy or token failure. The manual deploy workflow has not yet been dispatched; no Cloudflare deployment has occurred.


## Current handoff state — ready for manual dispatch

The current Phase B branch has a successful CI run (49339592986): 146/146 Node, 8/8 Chromium, both Wrangler dry-runs passed. The updated Account API token workflow is synchronized on default branch `master` (PR #7 merged). The account token and GitHub repository secret are owner-reported as configured; their validity will be checked by the workflow itself. **Next step:** manually dispatch [Deploy private Parent Agent QA Worker](https://github.com/ParvizBahramib73/activity-registration-agent/actions/workflows/deploy-private-qa.yml) on branch `feat/parent-agent-phase-b-verify` with `confirm_deploy=yes`. Do not enable AI. If any check fails, stop before deploy and report the failed step. No Worker deploy has occurred yet.
