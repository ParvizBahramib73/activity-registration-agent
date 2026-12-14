import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('private QA deploy script is pinned to the isolated Worker and preserves Dashboard variables',async()=>{
 const script=await readFile(new URL('../scripts/deploy-private-qa.ps1',import.meta.url),'utf8');
 assert.match(script,/activity-registration-agent-ai-test/);
 assert.match(script,/wrangler\.ai-test\.toml/);
 assert.match(script,/keep_vars\s*=\s*true/);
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
