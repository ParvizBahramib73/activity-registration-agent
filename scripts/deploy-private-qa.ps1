$ErrorActionPreference = "Stop"

$WorkerName = "activity-registration-agent-ai-test"
$ConfigPath = Join-Path $PSScriptRoot "..\wrangler.ai-test.toml"

if (-not (Test-Path -LiteralPath $ConfigPath)) {
    throw "Missing wrangler.ai-test.toml. Run this script from a complete Phase B worktree."
}

$config = Get-Content -LiteralPath $ConfigPath -Raw
if ($config -notmatch '(?m)^name\s*=\s*"activity-registration-agent-ai-test"\s*$') {
    throw "Safety stop: Wrangler config does not target the private QA Worker."
}
if ($config -notmatch '(?m)^keep_vars\s*=\s*true\s*$') {
    throw "Safety stop: keep_vars must be true to preserve Dashboard variables."
}
if ($config -notmatch '(?m)^\s*ENABLE_AI\s*=\s*"false"\s*$') {
    throw "Safety stop: AI must remain disabled in the checked-in QA config."
}
if ($config -notmatch '(?m)^\s*JUMBULA_QA_ENABLED\s*=\s*"false"\s*$') {
    throw "Safety stop: QA must remain disabled in the checked-in config; Dashboard vars are preserved by keep_vars."
}

$gitStatus = & git status --porcelain
if ($LASTEXITCODE -ne 0) { throw "Unable to inspect Git worktree status." }
if ($gitStatus) { throw "Safety stop: worktree is not clean. Do not deploy unreviewed local changes." }

$origin = & git remote get-url origin
if ($LASTEXITCODE -ne 0 -or $origin -notmatch 'github\.com[:/]ParvizBahramib73/activity-registration-agent(?:\.git)?$') {
    throw "Safety stop: this is not the expected Parent Agent repository."
}

Write-Host ""
Write-Host "Target Worker: $WorkerName" -ForegroundColor Cyan
Write-Host "Config: wrangler.ai-test.toml"
Write-Host "AI in source config: disabled"
Write-Host "QA and console vars in source config: disabled; Dashboard values will be preserved."
Write-Host ""

& npm exec --yes --package=wrangler@4.102.0 -- wrangler whoami
if ($LASTEXITCODE -ne 0) { throw "Cloudflare authentication check failed. No deployment was attempted." }

$accountConfirmation = Read-Host "If the account shown above owns $WorkerName, type ACCOUNT-MATCH"
if ($accountConfirmation -cne "ACCOUNT-MATCH") {
    throw "Stopped before deployment because the Cloudflare account was not confirmed."
}

Write-Host ""
Write-Warning "This deploy updates only $WorkerName. It does not target Jumbula Master/Production."
$deploymentConfirmation = Read-Host "Type DEPLOY-QA-WORKER to publish the reviewed code"
if ($deploymentConfirmation -cne "DEPLOY-QA-WORKER") {
    throw "Deployment cancelled."
}

& npm exec --yes --package=wrangler@4.102.0 -- wrangler deploy --config $ConfigPath --keep-vars
if ($LASTEXITCODE -ne 0) { throw "Wrangler deployment failed. Keep AI disabled and inspect the error." }

Write-Host ""
Write-Host "Deployment command completed for $WorkerName." -ForegroundColor Green
Write-Host "AI remains disabled. Do not run a live AI smoke test without separate approval."
