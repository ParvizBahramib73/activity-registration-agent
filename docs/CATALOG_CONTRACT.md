# Catalog contract and phase 1 handoff

2026-12-12 | IMPLEMENTED on feature branch; application deployment NOT RUN.

The synthetic catalog has two fictional clubs and 30 programs, 15 each, including full and inactive examples. Prices are integer USD cents for an entire course; schedules are recurring local weekdays, not date-specific sessions. Availability is a static fixture, not live capacity. The public catalog contains no confidential data.

MockProgramService is a dependency-free JavaScript ES module, chosen to run with Node's built-in tests without installation. TypeScript frontend and Worker remain planned. The service is instantiated with a trusted tenant ID by the future server; this is filtering, not an HTTP authentication boundary. A public caller must never choose this context through unvalidated tool arguments. Both search and details exclude inactive programs; search excludes full programs by default. Filters are exact category (case-insensitive), inclusive age and max price, weekday, level and availability; no semantic inference yet. Search results sorted by price then ID. Missing IDs return null. Invalid filters throw TypeError. All results are copies.

Run from repository root with Node 22 or compatible newer version: node --test tests/program-service.test.mjs . No dependency installation required. Tests added, actual runtime evidence pending unless separately recorded. No Worker routes, AI adapter, tool calling or registration yet. Next: bounded Worker API, validated server tenant context and explicit mock mode, then real model integration. Do not deploy before quota and abuse protection are verified.
