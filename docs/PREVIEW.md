# Phase 7 — local mock preview and browser QA

Node 22+; run node scripts/preview.mjs from repository root, then open http://127.0.0.1:8787. No package installation, account, model inference or Cloudflare access required for preview. Local-only server uses the same API handler and an explicit static asset allowlist. It is not a production server.

Browser QA: npm install --ignore-scripts --no-audit --no-fund, npx playwright install chromium, npm run test:browser. Playwright pinned to 1.58.2; transitive lockfile not yet generated. CI runs desktop registration and mobile viewport discovery/refinement/reset. Actual device, separate host origin, Cloudflare bundling and live AI tests remain separate gates. Existing worker unchanged. Baseline 32 Node tests passed on commit 12a6fbe69e97a18e97040ffa4b38108400f63b56, run https://github.com/ParvizBahramib73/activity-registration-agent/actions/runs/48992118628. New browser CI pending. No deploy authorized by this change.
