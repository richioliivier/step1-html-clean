# Wasmer Deployment Verification Script
# This script verifies the deployment at https://bundesliga-2.wasmer.app/

$baseUrl = "https://bundesliga-2.wasmer.app/"

Write-Host "Verifying Wasmer Edge deployment..." -ForegroundColor Cyan
Write-Host "Base URL: $baseUrl" -ForegroundColor Yellow
Write-Host ""

Write-Host "Testing root endpoint..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri $baseUrl -UseBasicParsing -TimeoutSec 30
    Write-Host "✓ Root endpoint: HTTP $($response.StatusCode)" -ForegroundColor Green
    Write-Host "  Response length: $($response.Content.Length) bytes" -ForegroundColor Gray

    # Check if it's HTML content
    if ($response.Content.Length -gt 100) {
        Write-Host "  Content preview: $($response.Content.Substring(0, [Math]::Min(100, $response.Content.Length)))..." -ForegroundColor Gray
    }
} catch {
    Write-Host "✗ Root endpoint failed: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "  HINT: Check if the app is still deploying or if secrets are configured" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Testing /snipped.css endpoint..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "$baseUrl/snipped.css" -UseBasicParsing -TimeoutSec 30
    Write-Host "✓ CSS endpoint: HTTP $($response.StatusCode)" -ForegroundColor Green
    Write-Host "  CSS length: $($response.Content.Length) bytes" -ForegroundColor Gray

    if ($response.Content.Length -gt 0) {
        Write-Host "  Content preview: $($response.Content.Substring(0, [Math]::Min(50, $response.Content.Length)))..." -ForegroundColor Gray
    }
} catch {
    Write-Host "✗ CSS endpoint failed: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host ""
Write-Host "Testing /socket.io/ endpoint..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "$baseUrl/socket.io/" -UseBasicParsing -TimeoutSec 30
    Write-Host "✓ Socket.io endpoint: HTTP $($response.StatusCode)" -ForegroundColor Green
} catch {
    Write-Host "✗ Socket.io endpoint failed: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host ""
Write-Host "Testing /socket.io/socket.io.js endpoint..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "$baseUrl/socket.io/socket.io.js" -UseBasicParsing -TimeoutSec 30
    Write-Host "✓ Socket.io.js endpoint: HTTP $($response.StatusCode)" -ForegroundColor Green
    Write-Host "  Script length: $($response.Content.Length) bytes" -ForegroundColor Gray
} catch {
    Write-Host "✗ Socket.io.js endpoint failed: $($_.Exception.Message)" -ForegroundColor Red
}

Write-Host ""
Write-Host "Verification complete!" -ForegroundColor Green
Write-Host "If all tests passed, your app is working correctly." -ForegroundColor Cyan
