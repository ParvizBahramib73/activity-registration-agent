# Executive demonstration runbook

## Purpose
Demonstrate an independent proof of concept for helping parents find suitable activities and navigate simulated registration. Not an official product, production integration, or measured commercial outcome.

## Five-minute public presentation
1. Open https://activity-registration-agent-demo.rozbehb73.workers.dev/ and introduce the parent discovery problem.
2. BrightKids: open the widget and send "Soccer for my 8-year-old on Saturday under $150." Expect Soccer Beginners, USD 120 listed price, age 7–10, Saturday 10:00, with reasons.
3. V3.1: tap Age 8, select 11 and Update; verify previous match is disabled and Saturday/budget retained. Undo to restore age 8. Select Register (demo), continue as demo parent, choose sample child age 8, review and confirm simulation. Expect reference and explicit no-charge/no-seat-reservation notice.
4. Future Minds: same soccer prompt should return no matches. Select Explore other activities; verify age/day/budget remain and only academy programs appear.
5. Studio: change assistant name, color and welcome, apply preview, open the assistant, copy embed code. Explain per-embed customization, not an authenticated admin panel.
6. Explain architecture and proposed read-only sandbox pilot using INTEGRATION_PLAN.md. Ask for approval to investigate actual platform contracts privately.

Public demo remains mock-only. The previous console smoke tests observed two real AI tool calls, but the newer private widget and style selection have not yet been verified live. Do not describe the public mock as live AI.

## Owner-only live test gate
Before enabling: confirm latest CI is green, deployed version is current, AI-test Worker is on free plan with available quota and no billing activation, and existing secret/budget bindings remain. Never enable the public Worker. Record account usage before/after; account-wide changes are not per-call attribution.
Private route: https://activity-registration-agent-ai-test.rozbehb73.workers.dev/widget/frame.html?club=brightkids&v=3.1&debug=1
Enable ENABLE_AI=true on AI-test only. Open the launcher and enter the existing secret locally in the password field (never share or screenshot the secret). Request live AI, then send one fictional prompt. Verify mode AI-assisted, search_programs, expected catalog matches. If needed, use at most two additional requests including an academy no-match or refinement test. Lock and reset, disable ENABLE_AI immediately even on failure. Capture sanitized results only. Do not run exhaustion testing on live inference. Confirm flag and account usage.

## Release gate
Latest CI green, hosted pages and assets checked, real mobile registration and studio tested, private widget smoke documented, AI disabled after tests, no actual credentials or personal data exposed. Cross-origin deployment, real Durable Object concurrency, billing and full model evaluation remain separate gates for a pilot. Keep feature branch and draft PR; do not merge or connect real employer systems without separate approval.

## Rollback
Disable AI on test Worker, restore last known-good deployment via authorized dashboard if needed, remove embed snippet. Public mock presentation does not need live inference. Never modify real registration systems.
