# Makes POCRPA reachable from other computers on the same network. Run via share.bat (as Administrator).
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root 'env\dev.env'
$port = ((Get-Content $envFile | Where-Object { $_ -match '^WEB_PORT=' }) -replace 'WEB_PORT=', '').Trim()
if (-not $port) { $port = '8081' }

# 1. find this laptop's LAN address (the adapter that has the default gateway)
$cfg = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1
if (-not $cfg) { Write-Host 'No network connection found. Connect to Wi-Fi or LAN and run again.'; exit 1 }
$ip = $cfg.IPv4Address.IPAddress
Write-Host "This laptop's address: $ip"

# 2. open the firewall for the portal port (Private + Domain networks only)
Get-NetFirewallRule -DisplayName 'POCRPA web' -ErrorAction SilentlyContinue | Remove-NetFirewallRule
New-NetFirewallRule -DisplayName 'POCRPA web' -Direction Inbound -Protocol TCP -LocalPort $port -Action Allow -Profile Private,Domain | Out-Null
Write-Host "Firewall: port $port opened for Private/Domain networks."

# 3. tell the backend which address people will use
$lines = Get-Content $envFile
$new = "APP_BASE_URL=http://${ip}:$port"
if ($lines -match '^APP_BASE_URL=') { $lines = $lines -replace '^APP_BASE_URL=.*', $new } else { $lines += $new }
Set-Content -Path $envFile -Value $lines
Write-Host "Set $new"

# 4. keep the laptop awake while plugged in
powercfg /change standby-timeout-ac 0 | Out-Null
powercfg /change hibernate-timeout-ac 0 | Out-Null
Write-Host 'Sleep disabled while plugged in.'

# 5. restart so the new address takes effect
Push-Location $root
docker compose --env-file env/dev.env up -d
Pop-Location

# 6. warn if the network is Public (firewall rule would not apply)
$cat = (Get-NetConnectionProfile | Select-Object -First 1).NetworkCategory
if ($cat -eq 'Public') { Write-Host "WARNING: this network is marked Public. Settings > Network > your Wi-Fi > set Network profile to Private, then run share.bat again." }

Write-Host ''
Write-Host '=============================================='
Write-Host "  Share this link:  http://${ip}:$port"
Write-Host '=============================================='
Set-Clipboard "http://${ip}:$port"
Write-Host '(copied to clipboard)'
