import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('private QA deploy script is pinned to the isolated Worker and preserves Dashboard variables',async()=>{
 const script=await readFile(new URL('../scripts/deploy-private-qa.ps1',import.meta.url),'utf8');
 assert.match(script,/activity-registration-agent-ai-test/);
 assert.match(script,/wrangler\.ai-test\.toml/);
 assert.ok(script.includes('keep_vars'));
 assert.match(script,/wrangler deploy --config \$ConfigPath --keep-vars/);
 assert.match(script,/ENABLE_AI[\s\S]*false/);
 assert.match(script,/ACCOUNT-MATCH/);
 assert.match(script,/DEPLOY-QA-WORKER/);
 assert.match(script,/git status --porcelain/);
 assert.doesNotMatch(script,/jumbula\.com|apigateway\.jumbula\.com/);
});

test('private QA Wrangler config keeps dashboard variables and AI disabled by default',async()=>{
 const config=await readFile(new URL('../wrangler.ai-test.toml',import.meta.url),'utf8');
 assert.match(config,/^name = "activity-registration-agent-ai-test"$/m);
 assert.match(config,/^keep_vars = true$/m);
 assert.match(config,/^ENABLE_AI = "false"$/m);
 assert.match(config,/^JUMBULA_QA_ENABLED = "false"$/m);
 assert.match(config,/^JUMBULA_TENANT_MAP = "\{\}"$/m);
});


test('GitHub deployment workflow is manual, branch-guarded and targets only the private QA Worker',async()=>{
 const workflow=await readFile(new URL('../.github/workflows/deploy-private-qa.yml',import.meta.url),'utf8');
 assert.match(workflow,/workflow_dispatch:/);
 assert.match(workflow,/confirm_deploy/);
 assert.match(workflow,/feat\/parent-agent-phase-b-verify/);
 assert.match(workflow,/activity-registration-agent-ai-test/);
 assert.match(workflow,/CLOUDFLARE_API_TOKEN/);
 assert.match(workflow,/CLOUDFLARE_ACCOUNT_ID/);
 assert.match(workflow,/183c64b1a03661d51722dcff19e8d9e9/);
 assert.match(workflow,/GITHUB_REF/);
 assert.match(workflow,/wrangler\.private-qa\.generated\.toml/);
 assert.match(workflow,/wrangler deploy --config wrangler\.private-qa\.generated\.toml --keep-vars/);
 assert.match(workflow,/wrangler deploy --dry-run --config wrangler\.private-qa\.generated\.toml/);
 assert.match(workflow,/Prepare private QA deployment configuration/);
 assert.match(workflow,/verify_qa_settings/);
 assert.match(workflow,/tokens\/verify/);
 assert.match(workflow,/ENABLE_AI = "false"/);
 assert.match(workflow,/JUMBULA_QA_ENABLED = "false"/);
 assert.doesNotMatch(workflow,/apigateway\.jumbula\.com/);
});
