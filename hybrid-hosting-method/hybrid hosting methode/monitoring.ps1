# Bundesliga Hybrid Hosting Monitoring Script
# This script monitors all deployment components and handles the JS cookie requirement

Write-Host "=== Bundesliga Hybrid Hosting Monitoring ===" -ForegroundColor Green
Write-Host "Timestamp: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
Write-Host ""

# Function to test with proper headers
function Test-Endpoint {
    param (
        [string]$Name,
        [string]$Url,
        [hashtable]$Headers = @{}
    )
    
    try {
        $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 15 -Headers $Headers
        $status = $response.StatusCode
        
        if ($Name -like "*Hybrid*") {
            $origin = $response.Headers['X-Hybrid-Origin']
            Write-Host "  ✅ $Name ($status) - Origin: $origin" -ForegroundColor Green
        } else {
            Write-Host "  ✅ $Name ($status)" -ForegroundColor Green
        }
        
        return $true
    }
    catch {
        Write-Host "  ❌ $Name ($($_.Exception.Message))" -ForegroundColor Red
        return $false
    }
}

# Test Cloudflare Pages (Static Assets)
Write-Host "Testing Cloudflare Pages (Static Assets):" -ForegroundColor Cyan
$staticTests = @(
    @{name = "CSS File"; url = "https://bundesliga-static.pages.dev/snipped.css" },
    @{name = "JS File"; url = "https://bundesliga-static.pages.dev/js/jq.js" },
    @{name = "Robots.txt"; url = "https://bundesliga-static.pages.dev/robots.txt" }
)

$staticSuccess = 0
foreach ($test in $staticTests) {
    if (Test-Endpoint $test.name $test.url) {
        $staticSuccess++
    }
}

Write-Host ""

# Test Wasmer App (Dynamic Backend)
Write-Host "Testing Wasmer App (Dynamic Backend):" -ForegroundColor Cyan
$dynamicTests = @(
    @{name = "Root (no cookie)"; url = "https://bundesliga-2.wasmer.app/" },
    @{name = "Root (with cookie)"; url = "https://bundesliga-2.wasmer.app/"; headers = @{Cookie = "js_enabled=true"} },
    @{name = "CSS (direct)"; url = "https://bundesliga-2.wasmer.app/snipped.css" }
)

$dynamicSuccess = 0
foreach ($test in $dynamicTests) {
    if (Test-Endpoint $test.name $test.url $test.headers) {
        $dynamicSuccess++
    }
}

Write-Host ""

# Test Cloudflare Worker (Hybrid Router)
Write-Host "Testing Cloudflare Worker (Hybrid Router):" -ForegroundColor Cyan
$hybridTests = @(
    @{name = "Root (dynamic)"; url = "https://bundesliga-hybrid.ceconlinero.workers.dev/" },
    @{name = "Root (with cookie)"; url = "https://bundesliga-hybrid.ceconlinero.workers.dev/"; headers = @{Cookie = "js_enabled=true"} },
    @{name = "CSS (static)"; url = "https://bundesliga-hybrid.ceconlinero.workers.dev/snipped.css" }
)

$hybridSuccess = 0
foreach ($test in $hybridTests) {
    if (Test-Endpoint $test.name $test.url $test.headers) {
        $hybridSuccess++
    }
}

# Summary
Write-Host ""
Write-Host "=== Monitoring Summary ===" -ForegroundColor Green
Write-Host "Cloudflare Pages: $staticSuccess/$($staticTests.Count) tests passed"
Write-Host "Wasmer App: $dynamicSuccess/$($dynamicTests.Count) tests passed"
Write-Host "Cloudflare Worker: $hybridSuccess/$($hybridTests.Count) tests passed"

$totalSuccess = $staticSuccess + $dynamicSuccess + $hybridSuccess
$totalTests = $staticTests.Count + $dynamicTests.Count + $hybridTests.Count

Write-Host ""
Write-Host "Overall: $totalSuccess/$totalTests tests passed"

if ($totalSuccess -eq $totalTests) {
    Write-Host "🎉 All systems operational!" -ForegroundColor Green
} else {
    Write-Host "⚠️ Some components may need attention" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Access URLs:"
Write-Host "  Main Application: https://bundesliga-hybrid.ceconlinero.workers.dev/" -ForegroundColor Yellow
Write-Host "  Static Assets: https://bundesliga-static.pages.dev/" -ForegroundColor Yellow
Write-Host "  Dynamic Backend: https://bundesliga-2.wasmer.app/" -ForegroundColor Yellow