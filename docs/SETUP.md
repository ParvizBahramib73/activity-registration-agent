# Setup history and operational notes

Date: 2026-12-12. Evidence: owner-provided setup messages, sanitized Cloudflare exception and successful response JSON; repository metadata checked through GitHub. No independent deployment or billing verification was performed.

## Completed steps
1. Owner chose a free-only prototype and created a Cloudflare account.
2. Owner created Worker named activity-registration-agent using a starter AI example, and supplied its workers.dev URL. Account identifier and personal subdomain omitted from public docs; obtain current URL from owner/dashboard.
3. Initial request produced Error 1101 (Worker threw exception). Owner opened Worker Observability logs.
4. Logs showed AiError 5028: @cf/meta/llama-3-8b-instruct deprecated on 2026-05-30. Stack pointed to Ai.run in worker.js. A favicon GET also invoked inference.
5. Owner replaced the model identifier with @cf/openai/gpt-oss-20b in the starter Worker and deployed. Subsequent user-provided JSON showed successful inference.
6. Owner created public GitHub repository ParvizBahramib73/activity-registration-agent. GitHub metadata showed size 0, default branch master, push/admin permission. Owner explicitly accepted public visibility.

## Smoke test observations
- Prompt completion: "Tell me a joke about Cloudflare"; 7 input + 256 output tokens, finish_reason length, repetitive output, 7.1091 neurons.
- Chat completion: system helpful assistant, user "Who won the world series in 2020?"; 83 input + 150 output tokens, finish_reason stop, correct Los Angeles Dodgers response, 5.6000 neurons.
- Combined 496 tokens, approximately 12.71 neurons. Actual invoice/billing not inspected.
- Raw template exposed provider metadata and reasoning fields; production/demo API must only return approved user-facing content.
- Function calling, tenant enforcement, custom routes and registration have NOT RUN; no application code yet.

## Reproduce / troubleshoot
In Cloudflare dashboard select Workers & Pages -> activity-registration-agent -> code editor/Bindings/Observability (labels may change). Inspect current deployment and AI binding; do not assume binding name until checked. Starter inference worked after the model replacement. For 1101 inspect exception details before changes; for 5028 consult current catalog and choose an eligible active model, test chat and tool compatibility, and document change. Avoid repeated calls to the old template: GET / and favicon may spend free quota. First custom Worker should return health/static responses without inference and only accept bounded validated chat POSTs; handle provider failure without raw errors. Use Workers AI binding instead of exposing API keys. Never enable paid plans without approval. Before public demo add abuse prevention and an inference kill switch.

## References for implementation (verify current versions)
- https://developers.cloudflare.com/workers-ai/models/
- https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/
- https://developers.cloudflare.com/workers-ai/platform/pricing/
- https://developers.cloudflare.com/workers/
- https://docs.github.com/en/pages

No local dependencies, Wrangler config, deploy credentials or CI workflow exist at the initial baseline. Do not invent commands or store tokens in this repository. Record exact verified setup commands once implemented.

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
