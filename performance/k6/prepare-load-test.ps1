$ErrorActionPreference = 'Stop'

$testEmail = if ($env:K6_TEST_EMAIL) { $env:K6_TEST_EMAIL } else { 'k6-load@local.test' }
$testPassword = if ($env:K6_TEST_PASSWORD) { $env:K6_TEST_PASSWORD } else { 'NexaLoad!Test2026' }
$baseUrl = if ($env:BASE_URL) { $env:BASE_URL.TrimEnd('/') } else { 'http://localhost:8000' }
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = $utf8NoBom
[Console]::OutputEncoding = $utf8NoBom

$body = @{
    email = $testEmail
    password = $testPassword
    name = 'K6 Load Test'
    company = 'Nexa Load Test'
    termsAccepted = $true
    privacyAccepted = $true
} | ConvertTo-Json

try {
    $response = Invoke-RestMethod -Uri "$baseUrl/api/auth/register" -Method Post `
        -ContentType 'application/json' -Body $body
    Write-Host "Conta de carga criada: $testEmail"
} catch {
    if ($_.Exception.Response.StatusCode.value__ -ne 409) {
        throw
    }
    Write-Host "Conta de carga ja existe: $testEmail"
}

Get-Content "$PSScriptRoot\seed-test-data.sql" -Raw |
    docker compose exec -T db psql -U nexa -d nexa -v ON_ERROR_STOP=1 -v "test_email=$testEmail"
if ($LASTEXITCODE -ne 0) {
    throw "Falha ao preparar dataset de carga (psql exit code $LASTEXITCODE)."
}

Write-Host 'Dataset de carga preparado: 1000 clientes, 1000 produtos, 1000 lotes e 5000 vendas.'
