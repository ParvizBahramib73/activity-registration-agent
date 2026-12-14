# Project context and decision record

Updated: 2026-12-12. Owner: repository owner. Stage: discovery and infrastructure proof of concept. This is a generic independent demo, not an official employer product.

## Product requirements
Parents should discover suitable activities via natural conversation on a club's website, compare programs, then register. The widget should be installable on diverse websites that permit scripts/iframes (not a guarantee of compatibility with every site). Support guest discovery without an account, then secure sign-in before adding children or paying. English-first demo. Demonstrate two fictional clubs (sports and STEM/arts), a shared widget and isolated catalogs, about 30 synthetic programs, follow-up questions, alternatives, responsive UI and an inspector showing sanitized tool events. Simulate login, participant selection, forms, review, checkout and confirmation; clearly mark simulations. No real charges or accounts.

## Decisions and assumptions
- D01 CONFIRMED: public GitHub repository; USD 0 initial budget.
- D02 OBSERVED: Cloudflare Workers AI successfully responded using @cf/openai/gpt-oss-20b. Current template is only a smoke test.
- D03 PROPOSED: Angular/TypeScript widget UI, small vanilla JS loader, iframe isolation, TypeScript Cloudflare Worker backend; GitHub Pages or Worker static assets for demos. Verify versions and free hosting terms before implementation.
- D04 PROPOSED: single bounded agent with provider interface, function calling and deterministic catalog filters. No GPU, fine-tuning, vector database or multi-agent framework initially.
- D05 PROPOSED: ProgramService adapter with MockProgramService first; future AuthorizedProgramService for approved existing registration platform. Actual API contracts, auth, staging and integration approvals are unknown. No internal employer material belongs in this repository.
- D06 PROPOSED: real AI mode with explicit labeled deterministic mock fallback on quota/provider failure. Never represent mock mode as real AI.
- D07 PROPOSED: phased registration; initial demo simulates checkout; future integration may hand off to existing hosted registration/payment screens before considering embedded full checkout.

## Proposed architecture
Host website -> widget loader -> isolated iframe -> Worker API -> agent orchestrator -> AI provider and tenant-scoped program tools -> synthetic catalog adapter. Backend is the authority for program results; UI renders validated structured cards. Session state bounded; validate request origin/configuration, tenant and session server-side. Origin/CORS alone is not authentication. Use trusted session-to-tenant binding, bounded tool calls, request size/time limits, quota/rate limits, and no arbitrary outbound URLs. Future account/payment operations require separate authorization and real backend validations.

Proposed directories (not implemented): apps/widget, apps/demo-websites, backend/agent, backend/providers, backend/tools, backend/security, backend/api, data, tests, docs, Wrangler configuration.

## Catalog and tools (proposed contracts)
Catalog: programId, tenantId, name, description, category, minAge, maxAge, schedule/timezone, price/currency, capacity/availability, eligibility, active status, optional image. Define units and price meaning explicitly. Use server-generated IDs.
Read-only tools: search_programs (activity, age, day, budget), get_program_details, check_availability, check_eligibility, get_program_price. Validate tool arguments; tenant comes from trusted server context, not model input. Future tools: get_registration_form, get_family_members (authenticated), create_registration_draft, get_checkout_url, get_registration_status. In demo, writes are simulated; in future require explicit confirmation, authorization, idempotency and backend revalidation. Never assert success before backend confirmation.

## Roadmap
0. Infrastructure: account, Worker, live model smoke test completed (user-provided evidence); repository created and documentation underway.
1. Define minimal API schemas, synthetic catalog and frozen acceptance tests.
2. Implement bounded Worker routes and MockProgramService; add mock AI and real AI adapters; stop automatic model inference on GET/static requests.
3. Test actual function calling with deployed model before depending on it; implement deterministic fallback and structured card response.
4. Implement responsive embeddable widget and two fictional demo sites; test on separate host origins.
5. Add simulated registration with explicit confirmation and sanitized developer inspector.
6. Run security, functional, accessibility, quota and failure tests; document outcomes.
7. Owner-approved demo release; verify live deployment and rollback.
8. Separately authorized future integration: read-only staging catalog first, then authenticated registration/payment through existing platform. Confirm requirements and API contracts privately.

## Open questions
Actual company integration scope, supported host platforms/CSP, identity and checkout contracts, legal/privacy requirements, real provider quotas, exact stack versions, pilot success baseline. Proposed target: >=95% correct catalog matches on frozen representative tests; zero fabricated prices/capacities, cross-tenant leaks or unauthorized registrations in tested cases. These are targets, not measured outcomes.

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


## Private QA anonymous bootstrap (2026-12-14)

Private QA now acquires one invocation-scoped anonymous bearer using the owner-approved unsigned QA bootstrap. Private development retains its existing behavior. The QA budget reserves five upstream calls before acquiring a token. Rollout flags and AI settings are unchanged.


## Jumbula Phase A and Phase B status (2026-12-14)

Phase A is implemented on `feat/jumbula-readonly-foundation` (PR #2, Draft): private read-only QA catalog route, QA anonymous-token bootstrap, bounded response handling, five-unit budget accounting, normalization, provenance, deterministic recommendation engine and FamilyHub handoff URL construction. The final Phase A CI run passed 136/136 Node tests, 8/8 Chromium tests and both Wrangler 4.102.0 dry-run builds. A prior separate local QA smoke run reported five HTTP 200 responses, one activity, 122 sessions, zero mapper diagnostics and 5/5 deterministic scenarios; it preceded the latest hardening and was not repeated afterward.

Phase B is implemented on `feat/parent-agent-phase-b-verify` (PR #4, Draft): explicit/ambiguous age clarification, one normalized snapshot per valid parent turn, bounded sanitized catalog category hints, schema-constrained Workers AI intent extraction and deterministic matching against that same snapshot. Final CI run 49300370621 passed 140/140 Node tests, 8/8 Chromium tests and both Wrangler dry-run builds. All CI Gateway/AI calls are mocked.

No Worker deployment, live Workers AI inference, Durable Object runtime verification, registration, checkout or payment has been performed for these phases. `ENABLE_AI`, `JUMBULA_QA_ENABLED`, `JUMBULA_CONSOLE_VISIBLE` remain false in checked-in `wrangler.ai-test.toml`; the tenant map is empty. The Razi test widget must not be provisioned until owner type, assignments, publication/synthetic provenance and explicit API-owner approval are verified. Phase B is not connected to the public parent widget. Keep both PRs Draft pending the approvals and runtime checks in `docs/JUMBULA_QA_CONSOLE.md`.


## Phase B final age-safety regression (2026-12-14)

Added fail-closed handling for explicit ages outside the supported 0–18 range so the agent never falls back to a stale previous age. Expanded explicit-age parsing for common `my kid` phrasing and typographic contractions. Final CI run 49301939353 passed 142/142 Node tests, 8/8 Chromium tests and both Wrangler dry-run builds. Commit: `8131ca3e0400b62a3d75fae64afb3931859b2d09`. No live inference or deployment.


## Razi Club QA authorization — owner confirmation (2026-12-14)

The owner confirmed the `Parviz test` WebConnect is Business-owned, assigned directly to one Activity (not a Group), published, and the Activity is visible. The QA environment uses test data and the same application/API code path as Master/Production, but separate hosts: QA `apigateway.greenteaplanet.com`; Production/Master `apigateway.jumbula.com`. The owner explicitly approved independent headless **read-only QA catalog access** from the private Worker. This does not authorize Production, registration, payment or live AI inference. The embed WebConnect GUID is intentionally not stored in this public repository; it must be configured only in Cloudflare's private Worker tenant map. Cloudflare runtime provisioning and a post-hardening live QA smoke test remain NOT RUN.


## Phase B quota refinement and approved Razi QA pilot (2026-12-14)

AI inference quota is now reserved after a successful QA catalog snapshot and only when catalog category hints are available. Empty catalogs do not invoke AI or spend inference quota. Final CI run 49304319770 passed 143/143 Node tests, 8/8 Chromium tests and both Wrangler dry-runs. The owner confirmed Razi Club `Parviz test` is Business-owned, direct Activity (not Group), published/visible, QA test data, and approved for headless read-only QA. The actual WebConnect GUID is not stored in the public repository. Cloudflare private Worker configuration and a post-hardening live QA smoke remain outstanding; live AI inference requires separate approval.


## GitHub-native QA deployment

The manual deploy workflow is now present on `master` (PR #5 merged) and the reviewed feature branch. No local clone is required. Add the single `CLOUDFLARE_API_TOKEN` repository secret, then manually dispatch the workflow on `feat/parent-agent-phase-b-verify` with `confirm_deploy=yes`. This is the only remaining user action before the controlled QA deployment; no deployment or live API request has yet occurred.


## Deployment workflow test correction (2026-12-14)

A single static assertion still referenced the former `wrangler.ai-test.toml` direct deploy command. Updated it to match the current generated private QA deployment config and account-token pre/post-verification workflow. Latest CI run 49339108916 on `299f614d2124543963a65ba54b66d1930eaf05a6`: 146/146 Node, 8/8 Chromium and both Wrangler dry-runs passed. No deployment dispatched.


## Pre-dispatch final verification (2026-12-14)

The latest feature branch head is `4b5454b4bb25dabcdd11136b8c305851c5052e2c`. GitHub Actions run 49339592986 passed: 146/146 Node, 8/8 Chromium, Wrangler preview dry-run and AI-test dry-run. The updated Account API-token manual deploy workflow was synchronized to default branch `master` via PR #7 (merge `337d161931e0ca50b77d69d01edc3e786b3441b4`). The workflow has not been manually dispatched; no Worker deployment or live Jumbula QA request has happened.
