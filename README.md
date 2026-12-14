# Activity Registration Agent

Independent, unofficial proof of concept for an embeddable AI assistant that helps parents discover children's activities and navigate a simulated registration flow.

**Status (2026-12-14): V3.1 mock demo and Jumbula Phase A/B implementation are in separate Draft PRs. Latest Phase B CI: 143/143 Node tests, 8/8 Chromium tests and both Cloudflare dry-run builds passed. Owner approved a Business-owned, direct-Activity Razi Club QA widget for read-only headless access. Cloudflare runtime provisioning, post-hardening live QA smoke and live AI inference remain pending.** Budget target: USD 0. Public repository approved by owner. All demo catalog and account data must be synthetic.

## Demo and release readiness
- [Public mock demo](https://activity-registration-agent-demo.rozbehb73.workers.dev/)
- [Widget configuration studio](https://activity-registration-agent-demo.rozbehb73.workers.dev/studio.html)
- [Presentation and release runbook](docs/DEMO_RUNBOOK.md)
- [Proposed platform integration](docs/INTEGRATION_PLAN.md)
- [Verified V3.1 CI](https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/49022427604)

Public demo is mock-only, registration is simulated, and private AI remains disabled by default. Hosted V3.1 deployment and private live widget QA require owner verification. No employer integration or paid service authorized.

## Start here
- [AGENTS.md](AGENTS.md): instructions for coding agents.
- [Project context](docs/PROJECT_CONTEXT.md): requirements, architecture, decisions and roadmap.
- [Setup and troubleshooting](docs/SETUP.md): actual setup history, observed errors and recovery.
- [Verification plan](docs/VERIFICATION.md): evidence and acceptance criteria.

Catalog tests: `node --test tests/program-service.test.mjs` (Node 22 or compatible newer; runtime verification pending). See [catalog contract](docs/CATALOG_CONTRACT.md). Do not confuse the deployed Cloudflare starter template with the finished agent. No employer affiliation, production integration or endorsement is claimed.

## Phase 2 update (2026-12-12)
Discovery handler, bounded single-call Workers AI adapter, deterministic mock fallback and eight additional tests implemented. See [Agent API](docs/AGENT_API.md). Worker entry commit a3e3c1b5cccd980d3c810c6060bb65a29ca1a76b. Runtime tests, Worker bundling and live tool calling NOT RUN. AI is disabled without a server-side authorization/budget guard. No deployment; next execute tests and implement guard before live smoke test.

## Phase 3 update (2026-12-12)
Baseline 14-test CI workflow succeeded on push and PR for daa3f0c9355f3e8e81c736e3d7e8bd96b0c2b5db: https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/48990808484 . Private bearer-secret guard, persistent global 100/day and 5/minute reservation caps, Wrangler config and five additional tests implemented; Worker wiring commit aec130106fc2e5ed388430a5f2bef4ff05c41e48. See [budget guard](docs/BUDGET_GUARD.md). New runtime tests pending verification; live Cloudflare transaction, tool calling and bundling NOT RUN. AI disabled by default; no deployment. Next verify CI and prepare isolated preview; conversation memory still pending.

## Phase 4 update (2026-12-12)
Phase 3 CI succeeded for 231f6e2d4d0e96f24d842446c155324a72850bf6: https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/48991240107 (19 tests in suite; actual Cloudflare runtime not tested). Implemented client-held structured conversation preferences, validated on every request; seven new tests authored. API accepts optional context and reset, returns context; no raw transcript storage or authentication semantics. Frontend must keep separate context per club and clear it on new chat. Mock parser remains limited English; explicit new values override old values, supported reset phrases clear filters. AI adapter receives structured preferences plus latest message; live model behavior NOT RUN. Code head before docs: 3b21a25cf27bdd1cb16f4016fca541a28d105867. New CI pending; no deployment. Next verify CI and build widget, then isolated Cloudflare preview with budget guard.

## Phase 5–6 update (2026-12-12)
Two fictional sites, iframe loader, same-origin widget and static asset routing implemented. Previous 26-test CI succeeded for 5337c9ca37c81e94920e832a855c4919351147b9: https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/48991759240. Simulated registration endpoint and UI implemented (six additional API tests authored). See [registration](docs/REGISTRATION.md). Widget implementation commit 96ee2e7fa55a5d277426777b2e8993f8a3d1da60. No real authentication, payment or inventory mutation. New CI, browser, bundling and live Cloudflare tests NOT RUN at this update. Next: verify current CI, browser QA, isolated mock preview and private live model smoke. No deployment.

## Phase 7 update (2026-12-12)
Local mock-only Node preview, Playwright 1.58.2 desktop/mobile viewport scenarios and browser CI implemented. Commit 87a7d75e0e89ec5f3d33719a2ab7c437af9fccff. Baseline 32 Node tests passed at 12a6fbe: https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/48992118628. Browser CI pending; dependency resolution and lockfile, real mobile, cross-origin, Cloudflare build/live AI NOT RUN. No deployment. See PREVIEW.md in docs. Next verify browser workflow and fix failures before isolated Cloudflare preview.

## Phase 8 verification (2026-12-12)
TESTED: commit 22ae1234340a54e0596e14781cd6f30a2eeabe16, GitHub Actions run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/48993672138. All three jobs succeeded (Node tests, browser, Cloudflare dry-run). Earlier run 48992432398 explicitly logged 32/32 Node tests and 2/2 Chromium scenarios after pinning Ubuntu 24.04; first browser run failed because Ubuntu 26.04 was unsupported by Playwright 1.58.2. Wrangler 4.102.0 verified on Node 22.16.0. Command: npm exec --yes --package=wrangler@4.102.0 -- wrangler deploy --dry-run --config wrangler.preview.toml --outdir /tmp/activity-preview. Log: 9 asset files, 31.27 KiB bundle / 6.43 KiB gzip, ASSETS binding, ENABLE_AI=false, dry-run exit. No deployed Worker or live AI/DO runtime verified. Preview target activity-registration-agent-demo is separate from original Worker. Owner must authorize release and authenticate locally or through Cloudflare dashboard; never share credentials. Next: deploy only preview config after verifying free plan and target, smoke test health, both clubs and registration, then separately authorize guarded private AI test. Real mobile and separate host origins still NOT RUN. Lockfile still pending.

## Jumbula integration foundation
A read-only WebConnect HTTP client and deterministic FamilyHub handoff URL builder are implemented on `feat/jumbula-readonly-foundation`. The client sends no bearer token or cookies to the four inspected APIGateway `AllowAnonymous` catalog actions and uses `GetWebConnectFilter` as a fail-closed active-widget preflight before configuration, activity or session reads. The sandbox tenant resolver requires a server-provisioned allowlist entry with `enabled`, `sandboxApproved` and business-owned widget scope; production and partner widgets are rejected in this pilot. A separate private QA-only route and console are prepared but disabled by default; the route is protected by an internal bearer secret, server-side business-widget allowlist and a five-unit upstream budget per QA snapshot (anonymous-token bootstrap plus four catalog reads). The route normalizes the DTOs with field-level provenance. A separate earlier local QA smoke run succeeded; post-hardening live QA has not yet been repeated. The preflight is not atomic; ActivityGate source does not enforce active status on three of the four public reads. API-owner approval and deployed tenant/status controls remain required. See [ADR-001](docs/ADR-001-jumbula-integration.md) and the [private QA console runbook](docs/JUMBULA_QA_CONSOLE.md). The response mapper and route tests use synthetic DTOs and mocked HTTP responses only. See [normalization schema](docs/JUMBULA_ACTIVITY_NORMALIZATION_SCHEMA.md) and [mapper test plan](docs/JUMBULA_RESPONSE_MAPPER_TEST_PLAN.md).

### Jumbula deterministic recommendations
The normalized Jumbula catalog now has a deterministic, source-grounded matcher in `backend/agent/jumbula-discovery.mjs`, plus a strict Workers AI intent extractor in `backend/providers/jumbula-intent.mjs`. A private QA-only `/recommendations` route and console preview support explicit criteria or AI-gated natural-language intent. Unknown age/price/schedule/registration values go to `needsConfirmation`, never silently become matches; waitlist remains separate; capacity is not inferred. AI and QA remain disabled by default, and CI uses mocked Gateway and model responses only. See [recommendation engine design](docs/JUMBULA_RECOMMENDATION_ENGINE.md).


## Jumbula Phase A/B status (2026-12-14)
Owner confirmed Razi Club's `Parviz test` widget is Business-owned, directly assigned to one Activity, published/visible, and approved for independent headless read-only QA access. QA uses test data on `apigateway.greenteaplanet.com`; Master/Production uses `apigateway.jumbula.com` and is out of scope. The private Worker flags remain disabled by default. Do not add the WebConnect GUID to this public repository. See [private QA console runbook](docs/JUMBULA_QA_CONSOLE.md). Live AI inference has not been approved or performed.
