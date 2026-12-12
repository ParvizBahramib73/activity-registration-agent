# Activity Registration Agent

Independent, unofficial proof of concept for an embeddable AI assistant that helps parents discover children's activities and navigate a simulated registration flow.

**Status (2026-12-12): infrastructure smoke test passed; catalog and discovery API implemented; widget not yet implemented.** Budget target: USD 0. Public repository approved by owner. All demo catalog and account data must be synthetic.

## Start here
- [AGENTS.md](AGENTS.md): instructions for coding agents.
- [Project context](docs/PROJECT_CONTEXT.md): requirements, architecture, decisions and roadmap.
- [Setup and troubleshooting](docs/SETUP.md): actual setup history, observed errors and recovery.
- [Verification plan](docs/VERIFICATION.md): evidence and acceptance criteria.

Catalog tests: `node --test tests/program-service.test.mjs` (Node 22 or compatible newer; runtime verification pending). See [catalog contract](docs/CATALOG_CONTRACT.md). Do not confuse the deployed Cloudflare starter template with the finished agent. No employer affiliation, production integration or endorsement is claimed.

## Phase 2 update (2026-12-12)
Discovery handler, bounded single-call Workers AI adapter, deterministic mock fallback and eight additional tests implemented. See [Agent API](docs/AGENT_API.md). Worker entry commit a3e3c1b5cccd980d3c810c6060bb65a29ca1a76b. Runtime tests, Worker bundling and live tool calling NOT RUN. AI is disabled without a server-side authorization/budget guard. No deployment; next execute tests and implement guard before live smoke test.
