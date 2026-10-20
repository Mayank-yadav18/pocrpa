# Quick "is everything up?" check. Usage: .\scripts\healthcheck.ps1 -Url http://localhost:8081
param([string]$Url = "http://localhost:8081")
try {
  $r = Invoke-RestMethod "$Url/actuator/health" -ErrorAction Stop
  Write-Host "Backend health: $($r.status)"
} catch { Write-Host "Backend not reachable via $Url (is the stack running?)" -ForegroundColor Red }
docker compose ps
