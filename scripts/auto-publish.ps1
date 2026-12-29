# LUNA NEWS auto publish (no AI). Triggered by Task Scheduler "LunaArticleAutoPublish".
# pull -> build -> auto-article.py (reel metadata only) -> build/check -> commit/push -> wrangler deploy -> verify.
param([switch]$NoDeploy)
$ErrorActionPreference = 'Continue'
$NL = [string][char]10
$Repo = 'C:\Users\imaga\luna-migrate'
$Workspace = 'C:\Users\imaga\Documents\Codex\動画生成+SNS投稿\comfyui-video-sns-automation-news'
$LogDir = 'C:\Users\imaga\Documents\luna-auto-logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$Log = Join-Path $LogDir ((Get-Date -Format 'yyyyMMdd') + '.log')
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$OutputEncoding = [Text.Encoding]::UTF8
$env:PYTHONIOENCODING = 'utf-8'
function W([string]$m) { $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $m"; Add-Content -Path $Log -Value $line -Encoding utf8; Write-Output $line }
function Run([string]$label, [scriptblock]$cmd) {
  $out = & $cmd 2>&1 | Out-String
  $rc = $LASTEXITCODE
  W "[$label] rc=$rc"
  if ($out.Trim()) { Add-Content -Path $Log -Value ($out.TrimEnd() -split "\r?\n" | Select-Object -Last 40 | ForEach-Object { "    $_" }) -Encoding utf8 }
  return @{ rc = $rc; out = $out }
}
function Fail([string]$m, [int]$code = 1) { W "FAILED: $m"; Remove-Item $Lock -ErrorAction SilentlyContinue; exit $code }

$Lock = Join-Path $LogDir 'running.lock'
if ((Test-Path $Lock) -and ((Get-Date) - (Get-Item $Lock).LastWriteTime).TotalMinutes -lt 60) { W 'another run is in progress; skip'; exit 0 }
Set-Content -Path $Lock -Value $PID
W "=== start (pid $PID)"
Set-Location $Repo

$dirty = git status --porcelain
if ($dirty) { Fail ("working tree not clean; leaving it untouched: " + ($dirty -join ' | ')) 2 }
$r = Run 'git pull --ff-only' { git pull --ff-only origin main }
if ($r.rc -ne 0) { Fail 'git pull --ff-only failed' }
$r = Run 'build (refresh manifest)' { node build.mjs }
if ($r.rc -ne 0) { Fail 'initial build failed' }

$gen = & python scripts\auto-article.py --workspace $Workspace 2>&1
$genRc = $LASTEXITCODE
$genLines = @($gen | ForEach-Object { "$_" })
Add-Content -Path $Log -Value ($genLines | ForEach-Object { "    $_" }) -Encoding utf8
W "[auto-article] rc=$genRc"
if ($genRc -ne 0) { Fail 'article generator failed (see above)' 3 }
$json = ($genLines | Where-Object { $_ -like '{*' } | Select-Object -Last 1) | ConvertFrom-Json
foreach ($s in $json.skipped) { W "skipped: $($s.contentId)$($s.mediaId) $($s.reason)" }
if (-not $json.added -or @($json.added).Count -eq 0) {
  W 'no new reels to publish'
  Remove-Item $Lock -ErrorAction SilentlyContinue; W '=== done (nothing new)'; exit 0
}
$added = @($json.added)
foreach ($a in $added) { W "generated: $($a.slug) ($($a.shortcode), $($a.title))" }

function Undo {
  git checkout -- reel-articles.mjs 2>&1 | Out-Null
  foreach ($a in $added) { foreach ($d in 'assets\reels', 'assets\reels-thumb') { $f = Join-Path $d "$($a.shortcode).jpg"; if (-not (git ls-files $f)) { Remove-Item $f -ErrorAction SilentlyContinue } } }
  W 'reverted generated files'
}
$r = Run 'build' { node build.mjs }
if ($r.rc -ne 0) { Undo; Fail 'build failed after generation' }
$r = Run 'check' { node check.mjs }
if ($r.rc -ne 0) { Undo; Fail 'site check failed after generation' }

git add reel-articles.mjs | Out-Null
foreach ($a in $added) { git add "assets/reels/$($a.shortcode).jpg" "assets/reels-thumb/$($a.shortcode).jpg" | Out-Null }
$msg = "自動：リール記事を追加（$($added.Count)本・$((Get-Date).ToString('M月d日HH:mm'))）" + $NL + $NL + (($added | ForEach-Object { "- $($_.title) / $($_.slug)" }) -join $NL) + $NL + $NL + 'scripts/auto-article.py がリールの台本・出典メタデータのみから生成（AI不使用）'
$msgFile = Join-Path $env:TEMP 'luna-auto-commit-msg.txt'
[IO.File]::WriteAllText($msgFile, $msg, (New-Object Text.UTF8Encoding($false)))
$r = Run 'git commit' { git commit -q -F $msgFile }
if ($r.rc -ne 0) { Fail 'git commit failed' }
$r = Run 'git push' { git push origin main }
if ($r.rc -ne 0) {
  $r = Run 'git pull --rebase (retry once)' { git pull --rebase origin main }
  if ($r.rc -ne 0) { git rebase --abort 2>&1 | Out-Null; Fail 'push rejected and rebase failed (commit kept locally, not force-pushed)' }
  $r = Run 'build after rebase' { node build.mjs }
  $r = Run 'git push (retry)' { git push origin main }
  if ($r.rc -ne 0) { Fail 'git push failed (commit kept locally, not force-pushed)' }
}
W "pushed $(git rev-parse --short HEAD)"

if ($NoDeploy) { W 'NoDeploy: skipping wrangler'; Remove-Item $Lock -ErrorAction SilentlyContinue; exit 0 }
# The CLOUDFLARE_API_TOKEN env var lacks Pages permission; use wrangler's saved OAuth login instead.
$saved = $env:CLOUDFLARE_API_TOKEN
Remove-Item Env:CLOUDFLARE_API_TOKEN -ErrorAction SilentlyContinue
$r = Run 'wrangler pages deploy' { npx --yes wrangler pages deploy dist --project-name luna-news-jp --branch main --commit-dirty=true }
if ($saved) { $env:CLOUDFLARE_API_TOKEN = $saved }
if ($r.rc -ne 0) { Fail 'wrangler deploy failed (commit is pushed; rerun the task or deploy manually)' }

$bad = @()
foreach ($a in $added) {
  foreach ($origin in 'https://news.t-i.jp', 'https://luna-news-jp.pages.dev') {
    $url = "$origin/articles/$($a.slug)/"; $code = 0
    for ($i = 0; $i -lt 6; $i++) {
      try { $code = (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 30 -Headers @{ 'Cache-Control' = 'no-cache' }).StatusCode } catch { $code = [int]$_.Exception.Response.StatusCode }
      if ($code -eq 200) { break }; Start-Sleep -Seconds 20
    }
    W "verify $url -> $code"
    if ($code -ne 200) { $bad += $url }
  }
}
if ($bad.Count) { Fail ("not reachable after deploy: " + ($bad -join ', ')) }
Remove-Item $Lock -ErrorAction SilentlyContinue
W "=== done (published $($added.Count))"
exit 0
