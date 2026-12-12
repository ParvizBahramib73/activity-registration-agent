# Phase 2: discovery API and bounded model adapter

2026-12-12. Implemented on feature branch. Runtime checks pending. No deployment.

POST /api/demo/{brightkids|future-minds}/chat, JSON {"message":"Soccer for my 8-year-old on Saturday under $150"}. Public synthetic catalog selection via fixed route is not authentication; real tenant/session authorization is still required for production. GET /health and /favicon.ico never invoke AI. Request body capped at 4096 bytes and message at 500 characters. No CORS policy or cross-origin widget yet.

One optional inference call extracts arguments for search_programs; only allowlisted search filters are accepted and the deterministic catalog supplies all cards and user-facing response. Provider failure or invalid tool call falls back to explicitly labeled mock mode. Mock parser is English-only, single-turn, limited patterns; follow-up memory and nuanced constraints not implemented. No registration or write tools. AI is OFF by default even with a binding; requires server-provided authorizeInference and ENABLE_AI=true. The exported Worker does not configure this guard, so live AI cannot yet be enabled safely by a dashboard flag alone. Implement persistent rate/budget limits and access guard before deployment; do not send real personal information. No raw reasoning returned.

Provider adapter follows Cloudflare model documentation (https://developers.cloudflare.com/workers-ai/models/gpt-oss-20b/) and function calling conventions; exact live tool schema compatibility remains NOT RUN. Worker bundling/configuration and deployment remain NOT RUN. Run node --test tests/*.test.mjs (Node 22+); no packages required for pure API tests. Next: execute tests, add pinned Wrangler setup and guarded live inference smoke test, then widget.
