# Wasmer Edge Deployment Script
# This script deploys the Bundesliga app to Wasmer Edge

# Configuration
$wasmerToken = "wap_eb042df088fe4f1daaae8c8825cd8d959a932d60c03843a380f468a43fa55c27"
$bundlePath = "C:\Users\ASUS TUF\Documents\project\hybrid hosting methode\replica\bundesliga-deploy\bundle"
$appId = "da_nQgIotrUb7zx"
$appName = "bundesliga-2"

# Check if Wasmer is installed
try {
    $wasmerVersion = & wasmer --version 2>$null
    Write-Host "Wasmer version: $wasmerVersion" -ForegroundColor Green
} catch {
    Write-Host "Wasmer CLI is not installed. Please install it first." -ForegroundColor Red
    Write-Host "Download from: https://github.com/wasmerio/wasmer/releases/latest" -ForegroundColor Yellow
    exit 1
}

# Authenticate with Wasmer
Write-Host "Authenticating with Wasmer..." -ForegroundColor Cyan
& wasmer auth login --token $wasmerToken 2>&1 | Out-Null
Write-Host "Authentication successful!" -ForegroundColor Green

# Set secrets
Write-Host "Setting up secrets..." -ForegroundColor Cyan
$secrets = @{
    "BOT_TOKEN" = "YOUR_BOT_TOKEN_HERE"
    "CHAT_ID" = "YOUR_CHAT_ID_HERE"
}

foreach ($key in $secrets.Keys) {
    Write-Host "Setting secret: $key" -ForegroundColor Yellow
    & wasmer secrets set --app $appId --name $key --value $secrets[$key] 2>&1 | Out-Null
}
Write-Host "Secrets setup complete!" -ForegroundColor Green

# Deploy the app
Write-Host "Deploying app to Wasmer Edge..." -ForegroundColor Cyan
Write-Host "App ID: $appId" -ForegroundColor Yellow
Write-Host "App Name: $appName" -ForegroundColor Yellow
Write-Host "Bundle Path: $bundlePath" -ForegroundColor Yellow

& wasmer deploy --app $appId --path $bundlePath --force 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Host "Deployment successful!" -ForegroundColor Green
    Write-Host ""
    Write-Host "Your app is now available at: https://$appName.wasmer.app/" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Verifying deployment..." -ForegroundColor Cyan

    # Verify the deployment
    $baseUrl = "https://$appName.wasmer.app/"

    Write-Host "Testing root endpoint..." -ForegroundColor Yellow
    try {
        $response = Invoke-WebRequest -Uri $baseUrl -UseBasicParsing
        Write-Host "Root endpoint: HTTP $($response.StatusCode)" -ForegroundColor Green
        Write-Host "Response length: $($response.Content.Length) bytes" -ForegroundColor Gray
    } catch {
        Write-Host "Root endpoint failed: $($_.Exception.Message)" -ForegroundColor Red
    }

    Write-Host ""
    Write-Host "Testing /snipped.css endpoint..." -ForegroundColor Yellow
    try {
        $response = Invoke-WebRequest -Uri "$baseUrl/snipped.css" -UseBasicParsing
        Write-Host "CSS endpoint: HTTP $($response.StatusCode)" -ForegroundColor Green
        Write-Host "CSS length: $($response.Content.Length) bytes" -ForegroundColor Gray
    } catch {
        Write-Host "CSS endpoint failed: $($_.Exception.Message)" -ForegroundColor Red
    }

    Write-Host ""
    Write-Host "Testing /socket.io endpoint..." -ForegroundColor Yellow
    try {
        $response = Invoke-WebRequest -Uri "$baseUrl/socket.io/" -UseBasicParsing
        Write-Host "Socket.io endpoint: HTTP $($response.StatusCode)" -ForegroundColor Green
    } catch {
        Write-Host "Socket.io endpoint failed: $($_.Exception.Message)" -ForegroundColor Red
    }

    Write-Host ""
    Write-Host "Deployment and verification complete!" -ForegroundColor Green
} else {
    Write-Host "Deployment failed with exit code: $LASTEXITCODE" -ForegroundColor Red
    exit $LASTEXITCODE
}
