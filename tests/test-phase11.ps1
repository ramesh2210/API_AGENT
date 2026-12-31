# Phase 11 Test Script
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Phase 11 Test - Retry Failed Tests" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

$baseUrl = "http://localhost:3000/api"

function Invoke-ApiTest {
    param(
        [string]$Description,
        [string]$Method,
        [string]$Endpoint,
        [object]$Body = $null
    )
    
    Write-Host "Test: $Description" -ForegroundColor Yellow
    Write-Host "  -> $Method $Endpoint" -ForegroundColor Gray
    
    try {
        $params = @{
            Uri = "$baseUrl$Endpoint"
            Method = $Method
            ContentType = "application/json"
        }
        
        if ($Body) {
            $params.Body = ($Body | ConvertTo-Json -Depth 10)
        }
        
        $response = Invoke-RestMethod @params
        Write-Host "  Success" -ForegroundColor Green
        return $response
    } catch {
        Write-Host "  Failed: $($_.Exception.Message)" -ForegroundColor Red
        return $null
    }
}

Write-Host "Step 1: Check server..." -ForegroundColor Cyan
try {
    $health = Invoke-RestMethod -Uri "$baseUrl/spec/list" -Method GET -TimeoutSec 2
    Write-Host "  Server is running" -ForegroundColor Green
} catch {
    Write-Host "  Server not running. Start with 'npm start'" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "Step 2: List specs..." -ForegroundColor Cyan
$specs = Invoke-ApiTest -Description "Get specs" -Method "GET" -Endpoint "/spec/list"
if ($specs) {
    Write-Host "  Found $($specs.Count) spec(s)" -ForegroundColor Green
}

Write-Host ""
Write-Host "Step 3: Execute a test run..." -ForegroundColor Cyan
$planBody = @{
    specId = "petstore-v3"
    envName = "dev"
    selection = @{
        mode = "tag"
        tags = @("pet")
    }
}

$runReport = Invoke-ApiTest -Description "Plan and execute" -Method "POST" -Endpoint "/execution/run" -Body $planBody

if ($runReport) {
    Write-Host ""
    Write-Host "Run Results:" -ForegroundColor Cyan
    Write-Host "  RunId: $($runReport.runId)" -ForegroundColor White
    Write-Host "  Total: $($runReport.total)" -ForegroundColor White
    Write-Host "  Passed: $($runReport.passed)" -ForegroundColor Green
    Write-Host "  Failed: $($runReport.failed)" -ForegroundColor Red
    Write-Host "  Errors: $($runReport.errors)" -ForegroundColor Red
    
    if ($runReport.aggregates) {
        Write-Host ""
        Write-Host "  Aggregates: Present" -ForegroundColor Green
        if ($runReport.aggregates.byTag) {
            $tagNames = $runReport.aggregates.byTag.PSObject.Properties.Name
            Write-Host "  By Tag: $($tagNames -join ', ')" -ForegroundColor Gray
        }
        if ($runReport.aggregates.byMethod) {
            $methodNames = $runReport.aggregates.byMethod.PSObject.Properties.Name
            Write-Host "  By Method: $($methodNames -join ', ')" -ForegroundColor Gray
        }
    } else {
        Write-Host ""
        Write-Host "  Aggregates: Missing" -ForegroundColor Red
    }
    
    Write-Host ""
    Write-Host "Step 4: Test Retry Failed Tests..." -ForegroundColor Cyan
    
    $failedCount = $runReport.failed + $runReport.errors
    if ($failedCount -gt 0) {
        Write-Host "  Found $failedCount failed/errored tests to retry" -ForegroundColor Yellow
        
        $retryBody = @{
            runId = $runReport.runId
        }
        
        $retryReport = Invoke-ApiTest -Description "Retry failed" -Method "POST" -Endpoint "/execution/retry-failed" -Body $retryBody
        
        if ($retryReport) {
            Write-Host ""
            Write-Host "Retry Results:" -ForegroundColor Cyan
            Write-Host "  New RunId: $($retryReport.runId)" -ForegroundColor White
            Write-Host "  Total retried: $($retryReport.total)" -ForegroundColor White
            Write-Host "  Passed: $($retryReport.passed)" -ForegroundColor Green
            Write-Host "  Failed: $($retryReport.failed)" -ForegroundColor Red
            Write-Host "  Errors: $($retryReport.errors)" -ForegroundColor Red
            
            Write-Host ""
            Write-Host "Validation:" -ForegroundColor Cyan
            if ($retryReport.total -eq $failedCount) {
                Write-Host "  Retry count OK" -ForegroundColor Green
            } else {
                Write-Host "  Retry count mismatch" -ForegroundColor Red
            }
            
            if ($retryReport.runId -ne $runReport.runId) {
                Write-Host "  New runId generated OK" -ForegroundColor Green
            } else {
                Write-Host "  Same runId (should be different)" -ForegroundColor Red
            }
            
            if ($retryReport.aggregates) {
                Write-Host "  Aggregates present OK" -ForegroundColor Green
            } else {
                Write-Host "  Aggregates missing" -ForegroundColor Red
            }
        }
    } else {
        Write-Host "  All tests passed - no retry needed" -ForegroundColor Yellow
        Write-Host "  Phase 11 retry feature works with failed tests only" -ForegroundColor Gray
    }
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Phase 11 Test Complete" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
