# ShellMentor local edition installer for Windows 10/11 (64-bit).
#
#   irm __SHELLMENTOR_URL__/download/install.ps1 | iex
#
# Asks before changing anything. It:
#   1. checks memory, disk and Docker Desktop (installs it with winget if missing; needs WSL 2);
#   2. sets up your AI: uses Ollama or LM Studio if you have one, or installs Ollama
#      with winget and downloads a model that fits your memory;
#   3. downloads ShellMentor, checks it, builds and starts it at https://localhost:8443;
#   4. adds the `shellmentor` command; prints the one-time unlock code and opens the setup page.
#
# Options (when saved as a file: .\install.ps1 -Ai ollama -Model qwen2.5:3b):
#   -Ai ollama|lmstudio|freellmapi|none  -Model NAME  -Port N  -Bundle FILE|URL  -Yes  -NoBrowser
param(
  [string]$Ai = "", [string]$Model = "", [int]$Port = 0, [string]$Bundle = "",
  [switch]$Yes, [switch]$NoBrowser
)
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"   # Invoke-WebRequest is far faster without its progress bar
$ShellMentorUrl = if ($env:SHELLMENTOR_URL) { $env:SHELLMENTOR_URL } else { "__SHELLMENTOR_URL__" }
$SmHome = if ($env:SHELLMENTOR_HOME) { $env:SHELLMENTOR_HOME } else { Join-Path $env:LOCALAPPDATA "ShellMentor" }
$Project = "shellmentor"

function Step($t) { Write-Host ""; Write-Host "==> " -ForegroundColor Green -NoNewline; Write-Host $t -ForegroundColor White }
function Ok($t) { Write-Host "  + " -ForegroundColor Green -NoNewline; Write-Host $t }
function Info($t) { Write-Host "  $t" }
function Warn($t) { Write-Host "  ! " -ForegroundColor Yellow -NoNewline; Write-Host $t }
function Die($t) { Write-Host ""; Write-Host "x $t" -ForegroundColor Red; exit 1 }
function Ask($q) {
  if ($Yes) { return $true }
  $a = Read-Host "  ? $q [Y/n]"
  return (-not $a) -or ($a -match '^[Yy]')
}
function Have($c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function RandHex($n) {  # secrets: a cryptographic generator, not Get-Random
  $b = New-Object byte[] $n; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  -join ($b | ForEach-Object { '{0:x2}' -f $_ })
}
function Up($url) { try { Invoke-RestMethod -Uri $url -TimeoutSec 3 | Out-Null; $true } catch { $false } }
function WaitFor($seconds, $what, [scriptblock]$test) {
  $t = 0
  while (-not (& $test)) { Start-Sleep 2; $t += 2; if ($t -ge $seconds) { return $false }; if ($t % 20 -eq 0) { Info "still waiting for $what..." } }
  return $true
}
function Winget($id) {
  if (-not (Have winget)) { Die "winget is not available. Install 'App Installer' from the Microsoft Store, then run this again." }
  winget install -e --id $id --accept-package-agreements --accept-source-agreements
}
function RefreshPath { $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User") }

Write-Host ""
Write-Host "  ShellMentor" -ForegroundColor Yellow -NoNewline; Write-Host " - local edition"
Write-Host "  Hands-on cybersecurity labs with an AI mentor, on your own computer."

# ---------------------------------------------------------------- 1. this computer
Step "Checking this computer"
if (-not [Environment]::Is64BitOperatingSystem) { Die "ShellMentor needs 64-bit Windows 10 or 11." }
$ramGb = [math]::Floor((Get-CimInstance Win32_ComputerSystem).TotalPhysicalMemory / 1GB)  # rounded down: "16 GB" reports 15.x
$diskGb = [math]::Floor((Get-PSDrive -Name ($env:LOCALAPPDATA.Substring(0, 1))).Free / 1GB)
Ok "Windows, $ramGb GB memory, $diskGb GB free disk"
if ($ramGb -lt 8) { Warn "Less than 8 GB memory: Docker Desktop, the labs and the AI will be slow." }
if ($diskGb -lt 20) { Warn "ShellMentor needs about 20 GB of disk on Windows; you have $diskGb GB free." }

# ---------------------------------------------------------------- 2. Docker Desktop
Step "Docker Desktop (runs ShellMentor and its practice labs)"
function DockerOk { try { docker info *> $null; ($LASTEXITCODE -eq 0) } catch { $false } }
if (-not (Have docker)) {
  Info "Docker Desktop is not installed. It needs WSL 2; Windows may ask to restart once."
  if (-not (Ask "Install Docker Desktop with winget?")) { Die "Install Docker Desktop from https://www.docker.com/products/docker-desktop/ and run this again." }
  Winget "Docker.DockerDesktop"
  RefreshPath
}
if (-not (DockerOk)) {
  Info "Starting Docker Desktop..."
  $dd = Join-Path $env:ProgramFiles "Docker\Docker\Docker Desktop.exe"
  if (Test-Path $dd) { Start-Process $dd }
  if (-not (WaitFor 300 "Docker Desktop" { DockerOk })) {
    Die "Docker Desktop did not start. Open it once, finish its setup (and restart Windows if it asks), then run this again."
  }
}
Ok ("Docker " + (docker version -f '{{.Server.Version}}'))

# ---------------------------------------------------------------- 3. your AI
Step "Your AI mentor"
$ollamaApi = "http://127.0.0.1:11434/api/version"; $lmsApi = "http://127.0.0.1:1234/v1/models"
$lms = (Get-Command lms -ErrorAction SilentlyContinue).Source
if (-not $lms -and (Test-Path "$env:USERPROFILE\.lmstudio\bin\lms.exe")) { $lms = "$env:USERPROFILE\.lmstudio\bin\lms.exe" }
if (-not $Ai) {
  if ((Have ollama) -or (Up $ollamaApi)) { $Ai = "ollama"; Ok "Found Ollama" }
  elseif ($lms -or (Up $lmsApi)) { $Ai = "lmstudio"; Ok "Found LM Studio" }
  elseif ($Yes) { $Ai = "ollama" }
  else {
    Info "No local AI found. ShellMentor can set one up for you."
    Info "  1) Install Ollama for me (recommended: free, automatic, works offline)"
    Info "  2) Free cloud AI with FreeLLMAPI (no model download; needs internet and free accounts)"
    Info "  3) Install LM Studio for me"
    Info "  4) No local AI for now (the built-in Guide, or your own API key)"
    $c = Read-Host "    Choose [1]"
    $Ai = switch ($c) { "2" { "freellmapi" } "3" { "lmstudio" } "4" { "none" } default { "ollama" } }
  }
}
if (-not $Model) {
  $Model = if ($ramGb -lt 7) { "qwen2.5:1.5b" } elseif ($ramGb -lt 16) { "qwen2.5:3b" } else { "qwen2.5:7b" }
  if ($Ai -eq "lmstudio") { $Model = ($Model -replace ':', '-') + "-instruct" }
  if ($Ai -eq "freellmapi") { $Model = "auto" }
}
switch ($Ai) {
  "ollama" {
    if (-not (Have ollama) -and -not (Up $ollamaApi)) {
      if (-not (Ask "Install Ollama with winget?")) { Die "Run again with -Ai none to continue without a local AI." }
      Winget "Ollama.Ollama"; RefreshPath
    }
    if (-not (Up $ollamaApi)) {
      $app = Join-Path $env:LOCALAPPDATA "Programs\Ollama\ollama app.exe"
      if (Test-Path $app) { Start-Process $app } else { Start-Process ollama -ArgumentList "serve" -WindowStyle Hidden }
      if (-not (WaitFor 60 "Ollama" { Up $ollamaApi })) { Die "Ollama did not start. Open Ollama from the Start menu, then run this again." }
    }
    Ok "Ollama is running"
    $tags = Invoke-RestMethod "http://127.0.0.1:11434/api/tags"
    if ($tags.models.name -contains $Model) { Ok "Model $Model is already downloaded" }
    else { Info "Downloading the model $Model (picked for $ramGb GB memory)..."; ollama pull $Model }
  }
  "lmstudio" {
    if (-not $lms -and -not (Up $lmsApi)) {
      if (Ask "Install LM Studio with winget?") { Winget "ElementLabs.LMStudio" } else { Start-Process "https://lmstudio.ai/download" }
      Read-Host "    Open LM Studio once (finish its first-run screens), then press Enter" | Out-Null
      if (Test-Path "$env:USERPROFILE\.lmstudio\bin\lms.exe") { $lms = "$env:USERPROFILE\.lmstudio\bin\lms.exe" }
    }
    if ($lms) {
      & $lms server start
      Info "Downloading the model $Model in LM Studio..."
      & $lms get $Model; if ($LASTEXITCODE -ne 0) { Warn "Could not download $Model with lms; pick a model in LM Studio's Discover tab." }
    }
    if (WaitFor 30 "LM Studio's server" { Up $lmsApi }) { Ok "LM Studio's server is running" }
    else { Warn "LM Studio's server is not answering. In LM Studio: Developer -> Start server (port 1234)." }
  }
  "freellmapi" {
    Info "FreeLLMAPI runs next to ShellMentor and passes your questions to free AI services"
    Info "(Groq, Google Gemini, Cerebras, Mistral, OpenRouter ...) using free accounts you make yourself."
    Info "Your questions and terminal lines then go over the internet to those services."
    Ok "No model to download"
  }
  "none" { Info "No local AI: the built-in Guide will teach you; you can add an AI later."; $Model = "" }
  default { Die "-Ai must be ollama, lmstudio, freellmapi or none" }
}

# ---------------------------------------------------------------- 4. ShellMentor itself
Step "Getting ShellMentor"
New-Item -ItemType Directory -Force -Path $SmHome | Out-Null
$app = Join-Path $SmHome "app"
$tmp = Join-Path $env:TEMP ("shellmentor-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $tmp | Out-Null
try {
  if (-not $Bundle) {
    if ($ShellMentorUrl.StartsWith("__")) { Die "No download address set. Use the install command from the ShellMentor website, or -Bundle FILE." }
    $Bundle = "$ShellMentorUrl/download/shellmentor-local.tar.gz"
  }
  $tgz = Join-Path $tmp "b.tgz"; $want = ""
  if ($Bundle -match '^https?://') {
    Info "Downloading $Bundle"
    Invoke-WebRequest -Uri $Bundle -OutFile $tgz -UseBasicParsing
    $want = ((Invoke-WebRequest -Uri "$Bundle.sha256" -UseBasicParsing).Content -split '\s+')[0]
  } else {
    Copy-Item $Bundle $tgz
    if (Test-Path "$Bundle.sha256") { $want = ((Get-Content "$Bundle.sha256") -split '\s+')[0] }
  }
  $got = (Get-FileHash $tgz -Algorithm SHA256).Hash.ToLower()
  if ($want) { if ($got -ne $want.ToLower()) { Die "The download is damaged (checksum mismatch). Run this again." }; Ok "Checksum verified" }
  tar -xzf $tgz -C $tmp
  if (-not (Test-Path (Join-Path $tmp "shellmentor\docker\docker-compose.local.yml"))) { Die "This bundle is not a ShellMentor local edition." }
  if (Test-Path "$app.old") { Remove-Item -Recurse -Force "$app.old" }
  if (Test-Path $app) { Move-Item $app "$app.old" }
  Move-Item (Join-Path $tmp "shellmentor") $app
} finally { Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue }
$version = Get-Content (Join-Path $app "VERSION") -ErrorAction SilentlyContinue
Ok "ShellMentor $version in $app"

# ---------------------------------------------------------------- 5. configuration (secrets stay on this computer)
Step "Configuring"
$envf = Join-Path $SmHome "shellmentor.env"
function PortFree($p) { -not (Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue) }
$fwd = $SmHome -replace '\\', '/'
if (Test-Path $envf) {
  Ok "Keeping your settings in $envf"
  $Port = [int]((Select-String -Path $envf -Pattern '^HTTPS_PORT=(\d+)').Matches[0].Groups[1].Value)
} else {
  if (-not $Port) { $Port = 8443; while (-not (PortFree $Port)) { $Port++; if ($Port -gt 8499) { Die "No free port between 8443 and 8499; use -Port." } } }
  $lines = @(
    "# ShellMentor local edition settings, written by the installer. Private: it holds this install's secrets.",
    "COMPOSE_PROJECT_NAME=$Project", "COMPOSE_PROFILES=", "SHELLMENTOR_ENV_FILE=$fwd/shellmentor.env", "SHELLMENTOR_HOME=$fwd",
    "DEPLOYMENT_TARGET=PRODUCTION", "LOCAL_EDITION=1", "HTTPS_PORT=$Port", "ALLOWED_HOSTS=localhost,127.0.0.1",
    "CSRF_TRUSTED_ORIGINS=https://localhost:$Port,https://127.0.0.1:$Port", "TERM_ALLOWED_ORIGINS=https://localhost:$Port,https://127.0.0.1:$Port",
    "DJANGO_SECRET_KEY=$(RandHex 32)", "POSTGRES_DB=shellmentor", "POSTGRES_USER=shellmentor", "POSTGRES_PASSWORD=$(RandHex 24)",
    "POSTGRES_HOST=db", "REDIS_URL=redis://redis:6379/0", "SANDBOX_RUNNER_URL=http://sandbox-runner:8090",
    "SANDBOX_RUNNER_TOKEN=$(RandHex 32)", "TERM_TICKET_SECRET=$(RandHex 32)", "SETUP_UNLOCK_CODE=$(RandHex 8)",
    "LOCAL_RECOMMENDED_MODEL=$Model", "LAB_NAMESPACE=$Project", "NGINX_TARGET=prod", "OLLAMA_URL=http://ollama:11434",
    # Docker Desktop reaches this computer's 127.0.0.1 through host.docker.internal
    "HOST_OLLAMA_URL=http://host.docker.internal:11434", "HOST_LMSTUDIO_URL=http://host.docker.internal:1234/v1",
    "DOCKER_BRIDGE_IP=127.0.0.1", "OLLAMA_BRIDGE_PORT=11445", "LMSTUDIO_BRIDGE_PORT=11446",
    "OLLAMA_MODELS_DIR=$fwd/models", "HOST_UID=1000", "HOST_GID=1000"
  )
  Set-Content -Path $envf -Value $lines -Encoding ascii
  # only this Windows user may read it
  icacls $envf /inheritance:r /grant:r "$($env:USERNAME):(R,W)" | Out-Null
  New-Item -ItemType Directory -Force -Path (Join-Path $SmHome "models") | Out-Null
  Ok "Settings saved to $envf (port $Port)"
}
# FreeLLMAPI: its compose profile, its own encryption key and the address ShellMentor uses
function EnableFreeLLMAPI($f) {
  $t = Get-Content -Path $f
  if (-not ($t -match '^FREELLMAPI_ENCRYPTION_KEY=')) { $t += "FREELLMAPI_ENCRYPTION_KEY=$(RandHex 32)" }
  if (-not ($t -match '^FREELLMAPI_URL=')) { $t += "FREELLMAPI_URL=http://freellmapi:3001/v1" }
  $t = $t | ForEach-Object {
    if ($_ -match '^COMPOSE_PROFILES=(.*)$') {
      $p = @($Matches[1] -split ',' | Where-Object { $_ })
      if ($p -notcontains 'freellmapi') { $p += 'freellmapi' }
      "COMPOSE_PROFILES=" + ($p -join ',')
    } else { $_ }
  }
  Set-Content -Path $f -Value $t -Encoding ascii
}
if ($Ai -eq "freellmapi") { EnableFreeLLMAPI $envf; Ok "FreeLLMAPI turned on" }
$certs = Join-Path $SmHome "certs"
if (-not (Test-Path (Join-Path $certs "dev.crt"))) {
  New-Item -ItemType Directory -Force -Path $certs | Out-Null
  $cnf = "[req]`ndistinguished_name=dn`nx509_extensions=ext`nprompt=no`n[dn]`nCN=ShellMentor on this computer`n[ext]`nsubjectAltName=DNS:localhost,IP:127.0.0.1`nbasicConstraints=critical,CA:TRUE,pathlen:0`nkeyUsage=critical,digitalSignature,keyCertSign`nextendedKeyUsage=serverAuth`n"
  Set-Content -Path (Join-Path $certs "openssl.cnf") -Value $cnf -Encoding ascii
  docker run --rm -v "${certs}:/out" alpine/openssl req -x509 -nodes -newkey rsa:2048 -days 825 -keyout /out/dev.key -out /out/dev.crt -config /out/openssl.cnf 2>$null
  Ok "Made an HTTPS certificate for https://localhost:$Port"
}

function Compose { docker compose -p $Project --env-file $envf -f "$app\docker\docker-compose.yml" -f "$app\docker\docker-compose.local.yml" @args }

# ---------------------------------------------------------------- 6. build and start
Step "Building ShellMentor (the first time takes 10-20 minutes)"
Compose --profile build build workbench tools; if ($LASTEXITCODE -ne 0) { Die "Building the lab images failed." }
Compose build; if ($LASTEXITCODE -ne 0) { Die "Building ShellMentor failed." }
Step "Starting"
Compose up -d --remove-orphans; if ($LASTEXITCODE -ne 0) { Die "ShellMentor did not start." }
# the certificate is self-made, so skip its check just for this local health probe
$probe = { try { & curl.exe -ksf -m 5 -o NUL "https://localhost:$Port/api/auth/csrf/"; $LASTEXITCODE -eq 0 } catch { $false } }
if (-not (WaitFor 300 "ShellMentor to start" $probe)) { Die "ShellMentor did not start. See: shellmentor logs web" }
Ok "Running at https://localhost:$Port"
Info "Getting the practice targets ready (Juice Shop, DVWA)..."
foreach ($img in "bkimminich/juice-shop:latest", "vulnerables/web-dvwa:latest") { docker pull -q $img | Out-Null }
if ($Ai -ne "none") {
  Compose exec -T web python manage.py local_ai "--$Ai" --model $Model
  if ($LASTEXITCODE -eq 0) { if ($Ai -eq "freellmapi") { Ok "ShellMentor uses FreeLLMAPI (model: auto)" } else { Ok "ShellMentor uses your $Ai ($Model)" } } else { Warn "ShellMentor cannot reach your $Ai yet; finish this on the setup page." }
}

# ---------------------------------------------------------------- 7. the shellmentor command
Step "Adding the shellmentor command"
$bin = Join-Path $SmHome "bin"
New-Item -ItemType Directory -Force -Path $bin | Out-Null
$cli = @'
param([string]$Cmd = "help", [string]$A1 = "", [string]$A2 = "")
$SmHome = "__SMHOME__"; $envf = "$SmHome\shellmentor.env"; $app = "$SmHome\app"; $url0 = "__URL__"
function Val($k) { $m = Select-String -Path $envf -Pattern "^$k=(.*)$"; if ($m) { $m.Matches[0].Groups[1].Value } }
$url = "https://localhost:$(Val HTTPS_PORT)"
function Compose { docker compose -p (Val COMPOSE_PROJECT_NAME) --env-file $envf -f "$app\docker\docker-compose.yml" -f "$app\docker\docker-compose.local.yml" @args }
function Labs { $ns = Val LAB_NAMESPACE; docker ps -aq --filter "label=$ns.lab" | ForEach-Object { docker rm -f $_ | Out-Null }; docker network ls -q --filter "label=$ns.lab" | ForEach-Object { docker network rm $_ | Out-Null } }
switch ($Cmd) {
  "start" { Compose up -d; "ShellMentor is starting at $url" }
  "stop" { Labs; Compose stop; "ShellMentor stopped. Your progress is kept." }
  "restart" { Compose up -d --force-recreate; "Restarted: $url" }
  "status" { Compose ps; & curl.exe -ksf -m 5 -o NUL "$url/api/auth/csrf/"; if ($LASTEXITCODE -eq 0) { "ShellMentor is up at $url" } else { "ShellMentor is not answering at $url" } }
  "open" { Start-Process $url; $url }
  "logs" { if ($A1) { Compose logs --tail 200 -f $A1 } else { Compose logs --tail 200 -f } }
  "unlock-code" { "Unlock code: $(Val SETUP_UNLOCK_CODE)"; "Enter it at $url/install (only needed until the first admin account exists)." }
  "ai" { $src = if ($A1) { $A1 } else { "ollama" }
    if ($src -eq "freellmapi") {
      $t = Get-Content -Path $envf
      if (-not ($t -match '^FREELLMAPI_ENCRYPTION_KEY=')) { $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); $t += "FREELLMAPI_ENCRYPTION_KEY=" + (-join ($b | ForEach-Object { '{0:x2}' -f $_ })) }
      if (-not ($t -match '^FREELLMAPI_URL=')) { $t += "FREELLMAPI_URL=http://freellmapi:3001/v1" }
      $t = $t | ForEach-Object { if ($_ -match '^COMPOSE_PROFILES=(.*)$') { $p = @($Matches[1] -split ',' | Where-Object { $_ }); if ($p -notcontains 'freellmapi') { $p += 'freellmapi' }; "COMPOSE_PROFILES=" + ($p -join ',') } else { $_ } }
      Set-Content -Path $envf -Value $t -Encoding ascii
      Compose up -d
      "FreeLLMAPI is at http://localhost:3001: create its account and add your free keys on its Keys page,"
      "then paste its unified key in ShellMentor under Settings -> AI models (or the setup page)."
      "Note: your questions and terminal lines go over the internet to the free AI services you add."
    }
    if ($A2) { Compose exec -T web python manage.py local_ai "--$src" --model $A2 } else { Compose exec -T web python manage.py local_ai "--$src" } }
  "trust-cert" { Import-Certificate -FilePath "$SmHome\certs\dev.crt" -CertStoreLocation Cert:\CurrentUser\Root | Out-Null; "Trusted for Edge and Chrome. Restart the browser." }
  "update" { $env:SHELLMENTOR_URL = $url0; Invoke-Expression ((Invoke-WebRequest -UseBasicParsing "$url0/download/install.ps1").Content) }
  "uninstall" {
    Labs
    if ($A1 -eq "--purge") {
      if ((Read-Host "Delete ShellMentor AND all progress in $SmHome? [y/N]") -notmatch '^[Yy]') { exit 1 }
      Compose down -v --rmi local; Remove-Item -Recurse -Force $SmHome
      "ShellMentor removed. Docker, Ollama/LM Studio and your models were left installed."
    } else { Compose down --rmi local; "ShellMentor removed; progress kept (shellmentor uninstall --purge deletes it)." }
  }
  "version" { Get-Content "$app\VERSION" }
  default { "shellmentor  start | stop | restart | status | open | logs [service] | unlock-code | ai ollama|lmstudio [model] | ai freellmapi | trust-cert | update | uninstall [--purge] | version" }
}
'@
$cli = $cli.Replace("__SMHOME__", $SmHome).Replace("__URL__", $ShellMentorUrl)
Set-Content -Path (Join-Path $bin "shellmentor.ps1") -Value $cli -Encoding utf8
Set-Content -Path (Join-Path $bin "shellmentor.cmd") -Value "@powershell -NoProfile -ExecutionPolicy Bypass -File `"%~dp0shellmentor.ps1`" %*" -Encoding ascii
$userPath = [Environment]::GetEnvironmentVariable("Path", "User")
if (-not ($userPath -split ';' -contains $bin)) { [Environment]::SetEnvironmentVariable("Path", "$userPath;$bin", "User"); Info "Open a new terminal to use the shellmentor command." }
Ok "$bin\shellmentor (try: shellmentor status)"

# ---------------------------------------------------------------- done
$code = (Select-String -Path $envf -Pattern '^SETUP_UNLOCK_CODE=(.*)$').Matches[0].Groups[1].Value
$url = "https://localhost:$Port/install"
Write-Host ""
Write-Host "  ShellMentor is installed." -ForegroundColor Green
Write-Host "  1. Open $url"
Write-Host "  2. Enter this unlock code:  " -NoNewline; Write-Host $code -ForegroundColor Yellow
Write-Host "     (shown again any time with: shellmentor unlock-code)"
Write-Host "  3. Create your admin account and start learning."
if ($Ai -eq "freellmapi") {
  Write-Host "  Free cloud AI: open http://localhost:3001 (FreeLLMAPI), create its account, add your free keys"
  Write-Host "  on its Keys page, then paste its unified key on the setup page's AI step."
}
Write-Host "  Your browser will warn once about the certificate: it was made on this computer for localhost."
Write-Host "  Choose 'Advanced', then continue to localhost. (Or run: shellmentor trust-cert)"
if (-not $NoBrowser) { Start-Process $url }
