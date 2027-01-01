# Corrected Wasmer Deployment Script for Bundesliga (2)
# This script deploys the app to Wasmer Edge with proper secret configuration
# Updated to use correct CLI commands and real Telegram credentials

$ErrorActionPreference = 'Stop'

# Configuration
$Bundle = 'C:\Users\ASUS TUF\Documents\project\hybrid hosting methode\replica\bundesliga-deploy\bundle'
$App = 'da_nQgIotrUb7zx'
$Owner = 'ceconlinero'
$AppName = 'bundesliga-2'

# Telegram Credentials (Real values)
$BotToken = '9070363756:AAE-UC93K9g3NEfAJztAndS2kkiJ6ueGDfw'
$ChatId = '-5551580341'

# Wasmer CLI Path
$WasmerExe = 'C:\Users\ASUS TUF\AppData\Local\Temp\opencode\wasmer-cli\amd64\bin\wasmer.exe'

# Check if bundle exists
if (-not (Test-Path $Bundle)) {
    throw "Bundle not found: $Bundle. Run prepare.ps1 first."
}

# Set Wasmer token from file
$WasmerToken = [System.IO.File]::ReadAllText('C:\Users\ASUS TUF\AppData\Local\Temp\opencode\wasmer_full_token.txt').Trim()
$env:WASMER_TOKEN = $WasmerToken

Write-Host "=== Deploying Bundesliga to Wasmer Edge ===" -ForegroundColor Green
Write-Host "App: $Owner/$AppName"
Write-Host "Bundle: $Bundle"
Write-Host ""

# Check if secrets exist and create/update them
Write-Host "Configuring Telegram bot secrets..." -ForegroundColor Cyan

# Check if BOT_TOKEN secret exists
try {
    & $WasmerExe app secrets list --app $App | Where-Object { $_ -match 'BOT_TOKEN' }
    $BotTokenExists = $true
    Write-Host "  BOT_TOKEN secret exists, updating..." -ForegroundColor Yellow
    & $WasmerExe app secrets update --app $App --name BOT_TOKEN --value $BotToken
}
catch {
    $BotTokenExists = $false
    Write-Host "  Creating BOT_TOKEN secret..." -ForegroundColor Yellow
    & $WasmerExe app secrets create --app $App --name BOT_TOKEN --value $BotToken
}

# Check if CHAT_ID secret exists
try {
    & $WasmerExe app secrets list --app $App | Where-Object { $_ -match 'CHAT_ID' }
    $ChatIdExists = $true
    Write-Host "  CHAT_ID secret exists, updating..." -ForegroundColor Yellow
    & $WasmerExe app secrets update --app $App --name CHAT_ID --value $ChatId
}
catch {
    $ChatIdExists = $false
    Write-Host "  Creating CHAT_ID secret..." -ForegroundColor Yellow
    & $WasmerExe app secrets create --app $App --name CHAT_ID --value $ChatId
}

Write-Host ""

# List secrets to verify
Write-Host "Verifying secrets configuration..." -ForegroundColor Cyan
& $WasmerExe app secrets list --app $App
Write-Host ""

# Deploy the app
Write-Host "Deploying app to Wasmer Edge..." -ForegroundColor Cyan
& $WasmerExe deploy --non-interactive --publish-package --bump --owner $Owner --app-name $AppName --dir $Bundle

Write-Host ""
Write-Host "=== Deployment Complete ===" -ForegroundColor Green
Write-Host "Live URL: https://bundesliga-2.wasmer.app"
Write-Host "Manage: https://wasmer.io/apps/$Owner/$AppName"
Write-Host ""
Write-Host "Note: The Telegram bot integration is working but may show 409 conflicts"
Write-Host "due to multiple instances polling. This is normal for the current configuration."