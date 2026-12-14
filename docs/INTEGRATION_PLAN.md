# Platform integration proposal — independent demo, not an internal API contract

## Current prototype
Vanilla JS iframe widget, Cloudflare Worker, bounded GPT-OSS-20B tool extraction, synthetic catalog and stateless registration simulation. Public demo is mock-only. No employer systems, credentials, actual family data or payments.

## Proposed pilot sequence
1. Obtain product/security approval and an authorized sandbox, confirm supported host origins and CSP.
2. Agree on a read-only catalog adapter: tenant identity from trusted server configuration, program IDs, age rules, schedule/timezone, currency, fees, availability and publication status. Map actual contracts only after review. Never trust a model-generated price or ID.
3. Add authenticated family selection via existing platform identity. Use scoped short-lived sessions, no passwords or payment details in chat, no family information sent to the model unless explicitly authorized and minimized.
4. Create a registration draft only after eligibility and availability revalidation. Use explicit parent confirmation and server idempotency; prefer existing hosted checkout for real payments. Handle expiration, capacity races, cancellation and errors.
5. Confirm success only from authoritative backend state. Define audit, retention, privacy, access revocation, operational monitoring and rollback before launch.

## Proposed pilot acceptance
No cross-tenant access, invented prices, unauthorized writes or duplicate charges in tested scenarios. Evaluate representative prompts against a frozen expected-results dataset; target at least 95% correct matching, not yet measured. Measure discovery-to-registration conversion, completion time, human support escalation, fallback frequency, latency and cost per successful session against an agreed baseline. Business benefits are hypotheses, not established results.

## Open decisions
Actual API contracts, platform authentication, legal/privacy requirements, real fee and capacity semantics, data residency, model/provider approval, quotas and budget, accessibility, cross-origin host compatibility, pilot owner and support/escalation process. No production authorization or integration has been obtained.

## Rollback
Disable inference, remove widget snippet or disable approved tenant configuration, preserve existing registration flow. Real checkout rollback and data retention must be specified with platform owners before pilot.

## Evidence-based update — 2026-12-14
The WebConnect/FamilyHub audit is available outside this repository. See the separate ADR-001 for the source-confirmed read-only endpoints and FamilyHub handoff format. A safe foundation is being added on branch `feat/jumbula-readonly-foundation`: injected-token WebConnect client and deterministic FamilyHub URL builder. It is not wired to public/private routes and makes no live requests. Token acquisition/HMAC, tenant mapping, response schema normalization and authorized sandbox access remain blockers. Public MockProgramService is unchanged.
