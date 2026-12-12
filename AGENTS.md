# Agent operating instructions

Read README.md, docs/PROJECT_CONTEXT.md, docs/SETUP.md and docs/VERIFICATION.md before modifying this repository. Inspect current branch, commit, working tree, manifests, tests and deployment configuration; refresh stale documentation. The initial repository was empty; master was the default branch. Do not assume proposed files or dependencies already exist.

## Non-negotiable constraints
- Zero-dollar budget: no paid plan, billing activation or paid service without explicit owner approval. Verify current free quotas and enforce usage limits.
- Public repo: never commit credentials, account IDs, private logs, employer source, nonpublic API contracts, real parent/child data, or payment details. Do not transmit these to external AI services.
- Synthetic data only until separate authorized integration. Never call real registration/payment endpoints from the demo.
- Backend validates tenant, input, tool authorization and outputs. Never trust model-generated IDs, prices, availability or eligibility. No arbitrary model-controlled network or database access.
- Guest discovery first; authentication before participant selection/creation or checkout. Real passwords/card data never enter chat or model context.
- Use small reviewable changes, tests and documentation; preserve unrelated work. Implementation is not deployment authorization.
- Distinguish OBSERVED, PROPOSED, IMPLEMENTED, TESTED, RELEASED, BLOCKED and NOT RUN. Do not invent evidence.

## Handoff
After each meaningful change update the context/status and verification docs with date, commit, files changed, actual commands/results, unrun checks, decisions, risks and next action. Keep setup troubleshooting current. Prefer existing code/contracts over stale plans, and explicitly document deviations. Never publish raw chain-of-thought or provider reasoning fields.
