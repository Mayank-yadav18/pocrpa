# Creates env\dev.env from env\dev.env.example with fresh random secrets. Safe to run once on a new computer.
$root = Split-Path -Parent $PSScriptRoot
$target = Join-Path $root 'env\dev.env'
$example = Join-Path $root 'env\dev.env.example'
if (Test-Path $target) { Write-Host 'env\dev.env already exists - leaving it unchanged.'; exit 0 }
function New-Secret([int]$n) { -join ((48..57) + (65..90) + (97..122) | Get-Random -Count $n | ForEach-Object { [char]$_ }) }
$text = Get-Content $example -Raw
$text = $text -replace '(?m)^DB_PASSWORD=.*$', ('DB_PASSWORD=' + (New-Secret 24))
$text = $text -replace '(?m)^JWT_SECRET=.*$', ('JWT_SECRET=' + (New-Secret 48))
$text = $text -replace '(?m)^ADMIN_PASSWORD=.*$', 'ADMIN_PASSWORD=Admin@12345'
Set-Content -Path $target -Value $text -Encoding ascii
Write-Host 'Created env\dev.env (random database password and token secret).'
Write-Host 'First login:  admin@pocrpa.local  /  Admin@12345   (change it after logging in)'
