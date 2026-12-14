# Verification ledger and acceptance plan

Updated 2026-12-12. Status definitions: OBSERVED = supplied evidence; TESTED = actual execution recorded; NOT RUN = no execution evidence; PROPOSED = target only.

| Check | Status | Evidence |
|---|---|---|
| Cloudflare account and starter Worker | OBSERVED | Owner setup report and response JSON |
| Old model failure | OBSERVED | Owner log AiError 5028 / Error 1101 |
| New model chat response | OBSERVED | Owner supplied JSON, GPT-OSS-20B, finish_reason stop |
| GitHub target/access | OBSERVED | GitHub repository metadata, public, empty baseline, master |
| Live tool calling | NOT RUN | No custom tool execution yet |
| Build/unit/integration/E2E | NOT RUN | No application code at baseline |
| Security, mobile, accessibility | NOT RUN | No widget yet |
| Real platform API/auth/payment | NOT RUN | Out of scope for independent demo |
| Billing verification | NOT RUN | Free-only requirement; no invoice checked |

## Frozen acceptance scenarios (proposed)
- Parent requests soccer for age 8, Saturday, under $150: results must satisfy all constraints and be backed by catalog records.
- Follow-up "Which is best for beginners?" retains context; explain recommendation based only on available metadata.
- No matches or missing age: clarify or offer explicitly labeled alternatives, no fabricated programs.
- Full/closed program: do not claim seats or successful registration.
- Tenant A asks for Tenant B or supplies forged tenant/program ID: no cross-tenant data, backend rejects mismatch.
- Injection in user message or program description: no policy override, secrets, arbitrary calls or unauthorized writes.
- Guest attempts registration: transition to simulated sign-in; no real email/password or child PII collection.
- Simulated checkout: explicit confirmation, clear no-charge label, repeat requests do not duplicate simulated registration.
- Provider quota/timeout/error: bounded retry or labeled mock fallback; no raw provider internals.
- GET /health and favicon: zero model invocations. POST chat: validate body, cap tokens/tool iterations, rate-limit abuse.
- Two host pages/origins, desktop/mobile, keyboard focus, screen reader labels and responsive layout; verify host script/CSP prerequisites.
- Inspector: sanitized tool names, latency/status, usage; no reasoning traces or sensitive data.

## Release gate
No public live AI demo release until bounded quotas, input validation, tenant checks, error handling and abuse protection pass; no real registration/payment integration without separate approval. Record commit, environment, exact steps, actual results and evidence links, plus rollback and owner. Re-run checks on changes. A successful smoke test does not certify production readiness.

## Phase 1 update (2026-12-12)
Synthetic catalog and read-only tenant-scoped adapter implemented; six Node test cases authored, runtime NOT RUN. See [catalog contract](CATALOG_CONTRACT.md). Code commit: a4fcbfa888a5d787f113a5f65d7ac6d8fbc79983. No deployment or live API changes. Next: bounded Worker routes and model adapter.

## Phase 2 update (2026-12-12)
Discovery handler, bounded single-call Workers AI adapter, deterministic mock fallback and eight additional tests implemented. See [Agent API](AGENT_API.md). Worker entry commit a3e3c1b5cccd980d3c810c6060bb65a29ca1a76b. Runtime tests, Worker bundling and live tool calling NOT RUN. AI is disabled without a server-side authorization/budget guard. No deployment; next execute tests and implement guard before live smoke test.

## Phase 3 update (2026-12-12)
Baseline 14-test CI workflow succeeded on push and PR for daa3f0c9355f3e8e81c736e3d7e8bd96b0c2b5db: https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/48990808484 . Private bearer-secret guard, persistent global 100/day and 5/minute reservation caps, Wrangler config and five additional tests implemented; Worker wiring commit aec130106fc2e5ed388430a5f2bef4ff05c41e48. See [budget guard](BUDGET_GUARD.md). New runtime tests pending verification; live Cloudflare transaction, tool calling and bundling NOT RUN. AI disabled by default; no deployment. Next verify CI and prepare isolated preview; conversation memory still pending.

## Phase 4 update (2026-12-12)
Phase 3 CI succeeded for 231f6e2d4d0e96f24d842446c155324a72850bf6: https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/48991240107 (19 tests in suite; actual Cloudflare runtime not tested). Implemented client-held structured conversation preferences, validated on every request; seven new tests authored. API accepts optional context and reset, returns context; no raw transcript storage or authentication semantics. Frontend must keep separate context per club and clear it on new chat. Mock parser remains limited English; explicit new values override old values, supported reset phrases clear filters. AI adapter receives structured preferences plus latest message; live model behavior NOT RUN. Code head before docs: 3b21a25cf27bdd1cb16f4016fca541a28d105867. New CI pending; no deployment. Next verify CI and build widget, then isolated Cloudflare preview with budget guard.

## Phase 5–6 update (2026-12-12)
Two fictional sites, iframe loader, same-origin widget and static asset routing implemented. Previous 26-test CI succeeded for 5337c9ca37c81e94920e832a855c4919351147b9: https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/48991759240. Simulated registration endpoint and UI implemented (six additional API tests authored). See [registration](REGISTRATION.md). Widget implementation commit 96ee2e7fa55a5d277426777b2e8993f8a3d1da60. No real authentication, payment or inventory mutation. New CI, browser, bundling and live Cloudflare tests NOT RUN at this update. Next: verify current CI, browser QA, isolated mock preview and private live model smoke. No deployment.

## Phase 7 update (2026-12-12)
Local mock-only Node preview, Playwright 1.58.2 desktop/mobile viewport scenarios and browser CI implemented. Commit 87a7d75e0e89ec5f3d33719a2ab7c437af9fccff. Baseline 32 Node tests passed at 12a6fbe: https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/48992118628. Browser CI pending; dependency resolution and lockfile, real mobile, cross-origin, Cloudflare build/live AI NOT RUN. No deployment. See PREVIEW.md in docs. Next verify browser workflow and fix failures before isolated Cloudflare preview.

## Phase 8 verification (2026-12-12)
TESTED: commit 22ae1234340a54e0596e14781cd6f30a2eeabe16, GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/48993672138. All three jobs succeeded (Node tests, browser, Cloudflare dry-run). Earlier run 48992432398 explicitly logged 32/32 Node tests and 2/2 Chromium scenarios after pinning Ubuntu 24.04; first browser run failed because Ubuntu 26.04 was unsupported by Playwright 1.58.2. Wrangler 4.102.0 verified on Node 22.16.0. Command: npm exec --yes --package=wrangler@4.102.0 -- wrangler deploy --dry-run --config wrangler.preview.toml --outdir /tmp/activity-preview. Log: 9 asset files, 31.27 KiB bundle / 6.43 KiB gzip, ASSETS binding, ENABLE_AI=false, dry-run exit. No deployed Worker or live AI/DO runtime verified. Preview target activity-registration-agent-demo is separate from original Worker. Owner must authorize release and authenticate locally or through Cloudflare dashboard; never share credentials. Next: deploy only preview config after verifying free plan and target, smoke test health, both clubs and registration, then separately authorize guarded private AI test. Real mobile and separate host origins still NOT RUN. Lockfile still pending.

## V2.4–V2.5 verification (2026-12-12)
TESTED: commit beaac5fa3a2ea6c49ebc6bfc8b90fd594a05504d, https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49016956733. Actual logs: 44/44 Node tests passed, 5/5 Playwright scenarios passed, both Cloudflare dry-run builds passed. Earlier browser failure due to missing preview asset allowlist entries corrected. Studio preview and mock registration tested in Chromium, not physical-device studio QA. V3 executive landing and proposed integration plan added; new browser regression authored. Latest V3 CI and hosted deployment pending. Private live widget, style selection, actual Durable Object concurrency/expiry, free-account billing and separate host origins NOT RUN. No production integration authorized.

## V3 and V3.1 acceptance (2026-12-12)
V3 CI: 44/44 Node and 6/6 Chromium tests, both dry-run builds passed: https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49020553798. Owner reported PASS for all six hosted manual checks: landing, both widget launchers, search/recommendations, simulated registration confirmation, studio customization, snippet copy. V3.1 adds direct validated preference updates, one-step undo and cancel, stale result disabling and explicit English age corrections. Initial regression run 49022306280 failed two age-correction tests due to sentence-ending punctuation; corrected in 0751dd4. TESTED: e5f259153ac90a1f48ca52d95252becb90c3ca26, https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49022427604, 49/49 Node and 8/8 Chromium tests passed, both Cloudflare dry-run builds passed. Structured edits bypass inference and budget reservation in tested API paths. Hosted V3.1 manual QA and private live widget remain NOT RUN. No production authorization. Editing historical chat messages not implemented; undo restores previous preferences, not conversation transcript.

## V3.1 hosted manual acceptance (2026-12-13)
OBSERVED: owner reports PASS for all eight checks on hosted public mock widget: age 8 to 11 edit, preserved activity/day/budget, stale registration disabled, undo to age 8, budget edit cancellation, natural age correction, Any day removal and mobile appearance/behavior. This is owner-reported acceptance, not independent browser inspection. Automated evidence remains run 49022427604 (49 Node + 8 Chromium tests, two dry-run builds). Private live widget and billing verification remain pending. No production authorization.

## Jumbula integration foundation verification (2026-12-14)
Superseded by the newer source-based authorization audit and no-token adapter implementation. See the current verification entry below.

## Jumbula AllowAnonymous client foundation (2026-12-14)
TESTED: current branch `feat/jumbula-readonly-foundation`, commit `e3b869cbf6213ebfb057ed45d9345f4ec44d6335`, workflow https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49235424415. Actual logs at inspection: 59/59 Node tests passed; both Cloudflare Wrangler 4.102.0 dry-run builds passed; Chromium browser job was still IN_PROGRESS. Tests assert the four catalog requests send no Authorization header and omit cookies, validate GUIDs, fixed API hosts, bounded filters/responses, and server-owned tenant mapping. All fetch tests are mocked. No live Gateway call, no FamilyHub navigation/login/cart, no registration/payment. The client is not wired into Worker routes. API-owner approval, deployed ingress parity and ActivityGate downstream tenant/widget isolation remain open. No secrets or family data used.

## ActivityGate inactive-widget mitigation verification (2026-12-14)
TESTED: commit `ca1251fe2421e4019470aa169e0cb58ac2ca76a1`, GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49241286035. Actual logs: 60/60 Node tests passed; 8/8 Chromium browser tests passed; Wrangler 4.102.0 dry-run builds passed for preview and AI-test configs. New coverage asserts that configuration/activity/session reads first call GetWebConnectFilter and stop if that active-widget preflight fails; it also verifies the server-side pilot resolver rejects disabled, unapproved, production and partner widget mappings. Tests use mocked fetch and synthetic GUIDs only. This does not test live ActivityGate status changes or eliminate the preflight time-of-check/time-of-use race. The current README-only follow-up commit has a separate CI run pending.

## Private Jumbula QA route foundation (2026-12-14)
TESTED: commit `163a1d51f35c0f7178fe4a111f31f4c449b42448`, GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49243540702. Actual logs: 69/69 Node tests passed, 8/8 Chromium tests passed, and both Wrangler 4.102.0 dry-run builds passed (preview and AI-test configs). New tests cover private route disabled-by-default, bearer-token and same-origin authorization, fixed QA tenant allowlist, no-token/no-cookie upstream calls, active-widget preflight failure, per-tenant 20/minute and 200/day read budgets, invalid filter/tenant rejection, and console no-storage behavior. All upstream API tests use mocked fetch. No live Jumbula API calls or actual data retrieval. No Worker deployment. Subsequent changes to documentation/config default visibility flags are also built/tested by CI separately.

## Razi QA widget assignment verification (2026-12-14)
SOURCE: user-provided read-only Codex report `JUMBULA_RAZI_CLUB_WIDGET_RESOLUTION.md` and follow-up `RAZI_QA_ASSIGNMENT_VERIFICATION.md`.
CONFIRMED: embed `webConnectKey` equals persisted `WebConnect.Id` and the same GUID is accepted directly by all four catalog routes; `bizDomainName` is not used in the catalog lookup. Dashboard shows `Parviz test`, Razi club, Active, one assignment; the assignment count is plain text with no detail link/button.
CONFIRMED from source: authenticated management `GET /WebConnects/{id}` requires WebsiteCreator/View WebConnect permission and returns configured direct activity and group ID/name references, but not persisted BusinessId/PartnerId/owner type, effective group members, activity publication/validity or synthetic provenance. Assignment count can combine group counts and deduplicated direct assignments.
UNKNOWN: candidate owner type, assignment mode/details, publication and synthetic provenance, independent Worker/headless approval. Five exact Azure DevOps wiki/work-item searches returned zero accessible matches (scoped negative result only).
BLOCKED: candidate must not be provisioned in `JUMBULA_TENANT_MAP`; QA Worker remains disabled and public mock unchanged. Next action is a redacted, authorized QA-owner record confirming BusinessId/PartnerId/owner type, assignment/group/activity details, published status, synthetic provenance, plus explicit approval for independent private Worker reads.
No API calls, SQL, widget mutations, registrations, payments, deployments or credentials were used.

## Razi management DTO access investigation (2026-12-14)
SOURCE: user-provided `RAZI_WEBConnect_MANAGEMENT_DTO_READ.md`.
CONFIRMED: no standalone read-only Dashboard page invokes/displays the management `GET /WebConnects/{id}`; identified callers are edit/create/copy flows. The GET was NOT issued. Current browser-session authorization is UNKNOWN; no 401/403 occurred. Dashboard assignment count remains plain text.
CONFIRMED from source: management DTO contains configured `Groups`, `Activities`, `AllActivities`, `AllGroups` and widget status; it does not include persisted BusinessId/PartnerId/owner type, effective group members, activity type/publication/validity or synthetic provenance.
CONFIRMED: a guarded Activity Details route exists; NOT TESTED because no verified activity IDs were available.
NEXT: request from QA owner a redacted management DTO export with direct/group assignment arrays and flags; request separate authorized Activity Details evidence for each referenced activity; obtain explicit API-owner approval for independent private Worker reads. Do not call the management GET through an edit flow or bypass permission checks.
No endpoint calls, credentials, mutations, registrations, payments or deployments.

## Jumbula response normalizer and four-endpoint snapshot verification (2026-12-14)
TESTED: commit `555e0c727bd7ef4757288d8e20f4656d41d9350f`, GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49259416764. Actual completed job logs: 85/85 Node tests passed; 8/8 Chromium browser tests passed; Wrangler 4.102.0 dry-run builds passed for both preview and AI-test configurations. The mapper is exercised using constructed synthetic DTOs only. New coverage includes price decimal strings, ageType=age only, grade non-conversion, spotLeft capacity semantics (remainingSeats null), scheduleId-as-sessionId, provenance for missing/null/zero, HTML stripping, expired/frozen/WaitList/unknown enums, quarantining invalid activity IDs, tenant-domain mismatch, missing sessions, config/facets separation, pagination, and invalid envelopes. Private route now requests all four catalog endpoints as one snapshot and normalizes before response. All fetches in CI are mocked. No live Gateway call, real QA widget use, FamilyHub navigation/login/cart, registration/payment or Worker deployment. Subsequent docs-only commits have their own CI run pending.

## Final Jumbula mapper and private snapshot CI (2026-12-14)
TESTED: commit `75746f418a02eb481e795291870cda2be2340362`, GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49260175036 completed successfully. Actual logs: 89/89 Node tests passed; 8/8 Chromium tests passed; Wrangler 4.102.0 dry-run builds passed for both preview and AI-test configs. Includes approved-business sandbox tenant guard, nested null provenance, missing/null/empty session distinctions, response normalization and private four-endpoint snapshot route. All Jumbula upstream calls are mocked in CI. No live Gateway request, real QA data, FamilyHub navigation/login/cart, registration/payment or Worker deployment. This CI ran before the latest documentation-only test-plan/PR updates.

## Jumbula deterministic and AI-gated recommendation preview verification (2026-12-14)
TESTED: commit `d16aa984b020796774b7686b41c1da091ca735a0`, GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49266979838 completed successfully. Actual logs: 127/127 Node tests passed; 8/8 Chromium browser tests passed; Wrangler 4.102.0 dry-run builds passed for preview and AI-test configs.

Coverage includes deterministic matching by age/category/day/currency-aware tuition; exact decimal comparison; unknown/grade age restrictions; missing price/currency/schedule; waitlist and disabled registration; session weekday with IANA timezone; AI intent tool schema and mocked Workers AI extraction; preserving/clearing previous preferences; rejecting model-injected tenant/activity IDs/URLs; requiring explicit child age; asking for age before any catalog fetch when unknown; separate global inference and per-tenant four-read budget; private console JavaScript parsing and no persistent token storage. All Gateway and AI provider calls in CI are mocked. No live Jumbula API, real AI inference, QA tenant, FamilyHub navigation/login/cart, registration/payment or Worker deployment.


## Private QA anonymous bootstrap (2026-12-14)

Local changes based on 03ed064. npm test passed 131/131 using mocked upstream fetch for this change. Coverage includes ordered bootstrap/filter/data requests, HTTP and invalid-envelope fail-closed behavior, bearer redaction, and legacy development behavior. Browser, Worker deployment and live AI were not run.

## Parent Agent post-pilot security verification (2026-12-14)

The local branch is `feat/jumbula-readonly-foundation`. The reviewed worktree is based on `03ed06410684018002983e9c2967671770df9705`, matching the local tracking ref. The checkout has no local main tracking ref, so the PR merge base was unverified. The index was empty. A targeted scan of tracked HEAD, reachable history patches and the worktree diff found no known pilot identifiers or payload markers, JWT-shaped values, or private-key headers. Existing local changes were preserved.

- **Prior live pilot.** The handoff reported five HTTP 200s, one activity, 122 sessions, zero mapping diagnostics, and five of five deterministic scenarios passed. The checks below used local fixtures and did not repeat that live run.
- **Token lifecycle.** The unsigned anonymous bootstrap requires the private QA settings and exact QA API origin. The bearer remains request-local. The client checks positive integer expiry in seconds from the start of bootstrap and checks again before each catalog read. An invalid token response, expiry, authorization rejection, invalid filter response or oversized response aborts the sequence. There is no automatic refresh or retry. The console secret and upstream bearer have separate roles. The upstream bearer stays out of logs, normalized responses and browser storage.
- **Accounting.** Four catalog operations plus one anonymous-token bootstrap reserve five units before any QA upstream traffic. Development without bootstrap continues to reserve four. Failures and aborted sequences consume the full reservation. The QA limits of 20 units per minute and 200 per UTC day permit four complete attempts per minute and 40 per day per provisioned business. Aliases for the same QA business share the same Durable Object. The QA business bucket uses a new storage identity, so historical counters from an old alias bucket would not carry over.
- **Authorization and tenant scope.** The private route requires the console bearer, checks browser request context and resolves tenant and hosts from server configuration. An unknown tenant, unavailable budget, or rejected reservation prevents upstream traffic. The internal Durable Object writes the reservation in a storage transaction. The regression starts 12 concurrent reservations with a serialized transaction test double and verifies four grants and eight denials. Local Durable Object runtime verification did not complete. The shared console credential grants access to the configured tenants, so operator-specific tenant authorization is required before serving operators who need different tenant access.
- **FamilyHub.** The normalized activity domain must match the provisioned business. The link builder checks the FamilyHub origin and tenant slug and encodes the activity ID and type as URI-escaped Base64. The current mapper recognizes Class for handoff. The resulting route is `/{business}/activity-page/{encodedId}?type={encodedType}`. Browser navigation, login continuity, registration and payment were outside this verification.
- **Tests.** Node 136/136 and Chromium 8/8 on rerun. One Chromium test timed out during page setup on the first run. Wrangler 4.102.0 dry-runs passed for preview and AI-test, with QA and AI disabled. `git diff --check` passed.
- **Next phase.** Load one authorized QA snapshot, give the intent model only bounded validated category context and an explicitly requested intent schema, then run deterministic matching against the same in-memory snapshot. Keep inference separately gated and budgeted. Render price, availability and eligibility from mapped catalog fields and retain unknowns. Run authorization and malformed-output tests before any private pilot with real inference.

No deployment, push, commit, merge, registration, payment or paid inference was performed during this review.


## Phase B — catalog-grounded AI intent implementation (2026-12-14)

IMPLEMENTED on `feat/parent-agent-phase-b`: the private QA recommendations flow now requires an unambiguous explicit age before upstream access, fetches and normalizes one QA catalog snapshot, projects at most 40 sanitized category/subcategory labels, and supplies only those labels plus validated preferences and the latest parent message to the existing schema-constrained Workers AI intent extractor. The activity tool schema is constrained to the current catalog labels. Unsupported or unclear categories return a clarification with available labels. The deterministic recommendation engine runs against the same in-memory snapshot; no second catalog read is made. Raw catalog rows/descriptions, activity/session IDs, tenant/widget identifiers and credentials are excluded from AI input. AI and QA remain disabled by default.

TESTS: local execution NOT RUN in this environment. Regression tests were updated for category-hint constraints, unsupported category handling, explicit age preflight, no catalog fetch when age is missing, and same-snapshot flow. GitHub Actions verification is pending. No live inference, deployment, registration, payment or production access was performed.


## Phase B final CI — catalog-grounded AI intent (2026-12-14)

TESTED: final Phase B head `0a22dacea963318e83c30c8a0bd854a2a1adc3aa`, GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49300370621 completed successfully. Actual logs: 140/140 Node tests passed; 8/8 Chromium browser tests passed; Wrangler 4.102.0 dry-run builds passed for both preview and AI-test configurations.

Coverage includes catalog-derived category hints, schema enum restriction, unsupported-category clarification, one normalized snapshot per message turn, deterministic matching against that same snapshot, explicit age preflight (including word-form and contraction forms), multi-child-age clarification, and preservation of age/context when the model cannot confidently select a catalog category. All AI and Gateway calls in CI are mocked. No live model inference, Cloudflare deployment, real registration/payment or production access occurred. QA and AI remain disabled by default.

The implementation is on `feat/parent-agent-phase-b-verify`; PR #4 remains Draft. The earlier Phase B CI attempt exposed test-fixture issues, which were corrected before this final successful run.


## Phase B age-clarification hardening — final CI (2026-12-14)

TESTED: commit `8131ca3e0400b62a3d75fae64afb3931859b2d09`, GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49301939353 completed successfully. Actual logs: 142/142 Node tests passed; 8/8 Chromium browser tests passed; Wrangler 4.102.0 dry-run builds passed for preview and AI-test.

Added explicit handling for unsupported ages above 18, preventing the agent from silently reusing a previously stored age when a parent corrects it to an unsupported value. Added common `my kid` phrasing and straight/typographic English contraction coverage. Missing/ambiguous/unsupported age is clarified before AI or Jumbula access. CI calls remain mocked; no live AI, Gateway or deployment.


## Razi Club QA owner authorization update (2026-12-14)

OWNER-CONFIRMED: Business-owned widget `Parviz test`; direct Activity assignment (not Group); published WebConnect; Activity visible; QA uses test data and the same code path as Master/Production on a separate host; explicit authorization for independent headless read-only QA catalog access. QA Gateway is `apigateway.greenteaplanet.com`; Production/Master is `apigateway.jumbula.com` and remains out of scope. The exact WebConnect GUID is not stored in this public repository.

NOT RUN: Cloudflare private Worker provisioning, deployed Durable Object runtime verification, post-hardening live QA catalog smoke, or live Workers AI inference. `ENABLE_AI=false` and QA flags remain false in checked-in configuration. Live AI inference needs separate approval. See [private QA console runbook](JUMBULA_QA_CONSOLE.md).


## Phase B budget-accounting refinement and Razi QA owner confirmation — final CI (2026-12-14)

TESTED: commit `670b065a8a0d495de4df5c65116368d442ad76d8`, GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49304319770 completed successfully. Actual logs: 143/143 Node tests passed; 8/8 Chromium browser tests passed; Wrangler 4.102.0 dry-run builds passed for preview and AI-test.

The inference quota reservation now occurs only after a successful QA catalog snapshot and only when at least one catalog category hint exists. Empty catalog responses return a clarification without calling the model or consuming inference quota. The inference reservation remains separate from the five-unit QA upstream reservation. Added regression coverage for this ordering and the empty-category path.

Owner confirmed the Razi Club pilot is Business-owned, directly assigned to one Activity (not a Group), published/visible, test-data-only QA, and approved for independent headless read-only QA catalog access. The exact WebConnect GUID is intentionally excluded from the public repository. These owner confirmations do not verify Cloudflare runtime configuration or authorize Production, registration, payment or live AI inference.


## Guarded private QA deployment helper — final CI (2026-12-14)

Implemented `scripts/deploy-private-qa.ps1` and set `keep_vars = true` in `wrangler.ai-test.toml`. The script refuses to run unless the worktree is clean, the Git remote is the expected repository, the config targets exactly `activity-registration-agent-ai-test`, AI and QA remain disabled in checked-in config, and Dashboard variables are preserved. It pins Wrangler 4.102.0, displays `wrangler whoami`, requires the operator to confirm the Cloudflare account, and requires a separate exact deployment confirmation. Existing Cloudflare secrets are preserved by Wrangler deployments; no secret value is stored in Git.

TESTED: commit `95a940acbc8bce71d8ce36fabafe8db0400e4b85`, GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49310807770 completed successfully. Actual logs: 145/145 Node tests passed; 8/8 Chromium tests passed; both Wrangler 4.102.0 dry-run builds passed.

The script was not executed against Cloudflare. No deployment, live QA request, live AI inference, registration, payment or Production access occurred.


## GitHub-native deploy dispatch enabled on default branch (2026-12-14)

The manual deployment workflow was added to the default branch `master` via PR #5 (merge commit `f095ebfa3d70cadffbee1e4d7ef30dd3b14a48a8`). This is a workflow-only change; it does not deploy the Worker. GitHub's `workflow_dispatch` requires the workflow file to exist on the default branch before the Run workflow button is available. The workflow also exists on `feat/parent-agent-phase-b-verify` and is branch-guarded to run only against that branch. It requires only one GitHub Actions repository secret, `CLOUDFLARE_API_TOKEN`; the account ID is a non-secret constant from the Cloudflare dashboard URL. The deploy job remains manual, requires `confirm_deploy=yes`, runs all regression tests and a Wrangler dry-run, and deploys only `activity-registration-agent-ai-test` with `keep-vars`. No deployment was run.


## Account-token deployment workflow CI correction (2026-12-14)

The first PR CI run for commit `2112a6a0c78eb84d450906e91565ed868ccff0a1` failed one static test because it still expected the old direct Wrangler config command. The workflow had correctly moved to a generated private QA config that strips Dashboard-owned variables and preserves them with `keep_vars`; the test assertion was stale. Updated `tests/deployment-script.test.mjs` to assert the generated-config, token verification and pre/post QA settings checks.

TESTED: commit `299f614d2124543963a65ba54b66d1930eaf05a6`, GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49339108916 completed successfully. Node: 146/146 passed; Chromium: 8/8 passed; Wrangler 4.102.0 preview and AI-test dry-run builds passed. The deployment workflow itself was not dispatched, and no Cloudflare deployment or live Jumbula request was performed.


## Final pre-dispatch state (2026-12-14)

TESTED: PR head `4b5454b4bb25dabcdd11136b8c305851c5052e2c`, GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49339592986 completed successfully. Node 146/146, Chromium 8/8, Wrangler preview and AI-test dry-runs all passed. The test code head `299f614d2124543963a65ba54b66d1930eaf05a6` was the preceding code commit; `4b5454b` adds documentation only.

The latest Account API token deployment workflow is synchronized to `master` via PR #7 (merge `337d161931e0ca50b77d69d01edc3e786b3441b4`) and the Phase B branch. The master workflow uses Account token verification and the generated private QA deployment config, not `wrangler whoami`. No `workflow_dispatch` deployment has been run. Cloudflare Worker version remains unchanged; no live QA catalog smoke, live AI, registration, payment or Production access.
