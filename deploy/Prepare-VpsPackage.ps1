# Prepara um pacote privado; nao conecta nem altera a VPS.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$privateRoot = Join-Path $PSScriptRoot 'private/vps'
$exportRoot = Join-Path $privateRoot ('export-' + [Guid]::NewGuid().ToString('N'))
$releaseRoot = Join-Path $privateRoot 'release'
$archive = Join-Path $privateRoot 'whatsappdocs-vps.tar.gz'
if (Test-Path -LiteralPath $releaseRoot) { throw 'A pasta release ja existe. Preserve o pacote anterior antes de preparar outro.' }
New-Item -ItemType Directory -Force -Path $exportRoot, $releaseRoot | Out-Null

function Invoke-Docker {
    & docker @args
    if ($LASTEXITCODE -ne 0) { throw 'Uma etapa Docker falhou. Pacote nao concluido.' }
}

try {
    & (Join-Path $PSScriptRoot 'Start-TestStack.ps1') -ProjectName whatsappdocs-vps
    $vpsEnv = Join-Path $PSScriptRoot '.env.whatsappdocs-vps'
    Invoke-Docker exec whatsappdocs-teste-n8n-1 n8n export:workflow --all --output=/tmp/whatsappdocs-vps-workflows.json
    Invoke-Docker exec whatsappdocs-teste-n8n-1 n8n export:credentials --all --decrypted --output=/tmp/whatsappdocs-vps-credentials.json
    Invoke-Docker cp whatsappdocs-teste-n8n-1:/tmp/whatsappdocs-vps-workflows.json (Join-Path $exportRoot 'workflows-source.json')
    Invoke-Docker cp whatsappdocs-teste-n8n-1:/tmp/whatsappdocs-vps-credentials.json (Join-Path $exportRoot 'credentials-source.json')
    $credentials = Get-Content -LiteralPath (Join-Path $exportRoot 'credentials-source.json') -Raw | ConvertFrom-Json
    foreach ($credential in $credentials) {
        if ($credential.id -notmatch '^[A-Za-z0-9_-]+$') { throw 'ID de credencial invalido.' }
        $serialized = ConvertTo-Json -InputObject @($credential) -Depth 100
        [IO.File]::WriteAllText((Join-Path $exportRoot "credential-$($credential.id).json"), $serialized, [Text.UTF8Encoding]::new($false))
    }
    & node (Join-Path $PSScriptRoot 'Prepare-N8nImport.cjs') $vpsEnv $exportRoot
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao adaptar configuracao da VPS.' }

    $deployTarget = Join-Path $releaseRoot 'deploy'
    $importTarget = Join-Path $deployTarget 'private/import'
    New-Item -ItemType Directory -Force -Path $importTarget, (Join-Path $deployTarget 'postgres') | Out-Null
    foreach ($name in @('compose.test.yml', 'compose.vps.yml', 'compose.vpn.yml', 'compose.public.yml')) {
        Copy-Item -LiteralPath (Join-Path $root $name) -Destination (Join-Path $releaseRoot $name)
    }
    Copy-Item -LiteralPath $vpsEnv -Destination (Join-Path $deployTarget '.env.whatsappdocs-vps')
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'postgres/init-services.sh') -Destination (Join-Path $deployTarget 'postgres/init-services.sh')
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Configure-EvolutionTest.cjs') -Destination $deployTarget
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Caddyfile') -Destination $deployTarget
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'Configure-Demo.sh') -Destination $deployTarget
    foreach ($name in @('workflows-target.json', 'credentials-target.json', 'integration-target.json')) {
        Copy-Item -LiteralPath (Join-Path $exportRoot $name) -Destination $importTarget
    }
    # Normalizar LF no script executado pelo Postgres Linux.
    $initScript = Join-Path $deployTarget 'postgres/init-services.sh'
    [IO.File]::WriteAllText($initScript, [IO.File]::ReadAllText($initScript).Replace("`r`n", "`n"), [Text.UTF8Encoding]::new($false))
    $demoScript = Join-Path $deployTarget 'Configure-Demo.sh'
    [IO.File]::WriteAllText($demoScript, [IO.File]::ReadAllText($demoScript).Replace("`r`n", "`n"), [Text.UTF8Encoding]::new($false))

    Invoke-Docker image save --output (Join-Path $releaseRoot 'whatsappdocs-images.tar') whatsappdocs-api:teste whatsappdocs-frontend:teste
    & tar -czf $archive -C $releaseRoot .
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao compactar o pacote.' }
    $digest = Get-FileHash -LiteralPath $archive -Algorithm SHA256
    Write-Host "Pacote privado: $archive"
    Write-Host "Tamanho MB: $([math]::Round((Get-Item -LiteralPath $archive).Length / 1MB, 1))"
    Write-Host "SHA256: $($digest.Hash.ToLowerInvariant())"
} finally {
    # Somente arquivos temporarios com nomes conhecidos, criados por este script.
    & docker exec --user root whatsappdocs-teste-n8n-1 node -e "const fs=require('fs');for(const p of ['/tmp/whatsappdocs-vps-workflows.json','/tmp/whatsappdocs-vps-credentials.json']){if(fs.existsSync(p))fs.unlinkSync(p)}"
    $resolvedExport = [IO.Path]::GetFullPath($exportRoot)
    $resolvedPrivate = [IO.Path]::GetFullPath($privateRoot)
    if (-not $resolvedExport.StartsWith($resolvedPrivate + [IO.Path]::DirectorySeparatorChar)) { throw 'Diretorio temporario fora da area privada.' }
    foreach ($file in (Get-ChildItem -LiteralPath $exportRoot -File)) {
        if ($file.Name -match '^(workflows-source|credentials-source|workflows-target|credentials-target|integration-target|credential-[A-Za-z0-9_-]+)\.json$') {
            Remove-Item -LiteralPath $file.FullName -Force
        }
    }
}
