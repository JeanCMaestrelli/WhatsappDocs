param(
    [ValidatePattern('^[a-z][a-z0-9-]{0,39}$')]
    [string]$ProjectName = 'whatsappdocs-teste',
    [switch]$Start
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent
$settingsFile = Join-Path $PSScriptRoot ".env.$ProjectName"
$composeFile = Join-Path $projectRoot 'compose.test.yml'

function New-Secret {
    $bytes = New-Object byte[] 32
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    return ([BitConverter]::ToString($bytes)).Replace('-', '').ToLowerInvariant()
}

if (-not (Test-Path -LiteralPath $settingsFile)) {
    # Hexadecimal evita caracteres reservados em URLs e connection strings.
    $configuration = @"
# Credenciais exclusivas desta stack de teste. Nao versionar nem compartilhar.
# Digests correspondem as imagens da matriz inspecionadas em 31/10/2026.
POSTGRES_IMAGE=postgres@sha256:cf2a05fe40887b721e4b3dbac8fd32673c08292dcc8ba6b62b52b7f640433bd0
N8N_IMAGE=n8nio/n8n@sha256:37d6559a03d8d24a01317148aca3909686e76527bb5f84387ff7cf2ce04bb09d
EVOLUTION_IMAGE=evoapicloud/evolution-api@sha256:6b195676b09abbbd8ac9372cd961674dea2587f23dc9bc1d1e6a595372556fb1
REDIS_IMAGE=redis@sha256:73dad4271642c5966db88db7a7585fae7cf10b685d1e48006f31e0294c29fdd7
APP_VERSION=teste
FRONTEND_PORT=8088
N8N_PORT=5680
EVOLUTION_PORT=8089
EVOLUTION_INSTANCE=teste
APP_DB_PASSWORD=$(New-Secret)
SERVICES_DB_PASSWORD=$(New-Secret)
N8N_DB_PASSWORD=$(New-Secret)
EVOLUTION_DB_PASSWORD=$(New-Secret)
N8N_ENCRYPTION_KEY=$(New-Secret)
EVOLUTION_API_KEY=$(New-Secret)
"@
    [IO.File]::WriteAllText($settingsFile, $configuration.Replace("`r`n", "`n") + "`n", [Text.UTF8Encoding]::new($false))
    Write-Host "Configuracao criada em $settingsFile. Credenciais nao foram exibidas."
} else {
    Write-Host 'Configuracao existente preservada.'
}

Write-Host "Projeto: $ProjectName"
if (-not $Start) {
    Write-Host 'Preparacao concluida. Para subir os servicos:'
    Write-Host ".\deploy\Start-TestStack.ps1 -ProjectName $ProjectName -Start"
    return
}

& docker compose --env-file $settingsFile --project-name $ProjectName -f $composeFile config --quiet
if ($LASTEXITCODE -ne 0) { throw 'Revise a configuracao da stack antes de iniciar.' }
& docker compose --env-file $settingsFile --project-name $ProjectName -f $composeFile up -d --build
if ($LASTEXITCODE -ne 0) { throw 'A stack nao iniciou completamente. Consulte docker compose ps e logs.' }
Write-Host 'Servicos iniciados. Fluxos, credenciais de integracoes e WhatsApp serao configurados na segunda etapa.'
& docker compose --env-file $settingsFile --project-name $ProjectName -f $composeFile ps
