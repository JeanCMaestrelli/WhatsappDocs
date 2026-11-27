# Apenas backup de recursos locais antigos. Nao remove containers ou volumes.
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$backupRoot = Join-Path $PSScriptRoot ('backups/legacy-docker-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
if (Test-Path -LiteralPath $backupRoot) { throw 'Diretorio de backup ja existe.' }
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
$names = @('evolution-whats', 'n8n', 'postgres_alt', 'redis', 'postgres-cadastros')
$metadataText = docker inspect @names
if ($LASTEXITCODE -ne 0) { throw 'Nao foi possivel identificar todos os containers antigos.' }
$containers = $metadataText | ConvertFrom-Json
foreach ($container in $containers) {
    if ($container.State.Running -or $container.Config.Labels.'com.docker.compose.project' -eq 'whatsappdocs-teste') {
        throw "Backup interrompido: recurso ativo ou protegido: $($container.Name)"
    }
}
# Arquivo privado de recuperacao: inclui configuracoes e segredos. Nunca exibir no chat.
[IO.File]::WriteAllText((Join-Path $backupRoot 'containers-private.json'), ($metadataText -join "`n"), [Text.UTF8Encoding]::new($false))

function Save-ContainerDirectory([string]$Container, [string]$Directory, [string]$FileName) {
    # Copia o stream TAR como bytes; evita corromper binarios por redirecionamento de texto.
    $archivePath = Join-Path $backupRoot $FileName
    $startInfo = [Diagnostics.ProcessStartInfo]::new()
    $startInfo.FileName = (Get-Command docker).Source
    $startInfo.UseShellExecute = $false
    $startInfo.RedirectStandardOutput = $true
    $startInfo.RedirectStandardError = $true
    foreach ($argument in @('cp', "${Container}:$Directory", '-')) { $startInfo.ArgumentList.Add($argument) }
    $process = [Diagnostics.Process]::new()
    $process.StartInfo = $startInfo
    $stream = [IO.File]::Create($archivePath)
    try {
        $null = $process.Start()
        $errorTask = $process.StandardError.ReadToEndAsync()
        $process.StandardOutput.BaseStream.CopyTo($stream)
        $process.WaitForExit()
        $errorText = $errorTask.GetAwaiter().GetResult()
        if ($process.ExitCode -ne 0) { throw "Falha ao copiar $Container/$Directory : $errorText" }
    } finally {
        $stream.Dispose()
        $process.Dispose()
    }
    Write-Host "Arquivos preservados: $FileName"
}

Save-ContainerDirectory 'n8n' '/home/node/.n8n' 'n8n-state.tar'
Save-ContainerDirectory 'evolution-whats' '/evolution/instances' 'evolution-instances.tar'

$volumes = @($containers | ForEach-Object { $_.Mounts | Where-Object Type -eq volume } | Select-Object -ExpandProperty Name -Unique)
foreach ($volume in $volumes) {
    if ($volume -like 'whatsappdocs-teste_*') { throw 'Volume do ambiente atual encontrado. Operacao interrompida.' }
    $fileName = "volume-$volume.tar.gz"
    & docker run --rm --network none --read-only `
        --mount "type=volume,source=$volume,target=/source,readonly" `
        --mount "type=bind,source=$backupRoot,target=/backup" `
        --entrypoint tar postgres:16 -czf "/backup/$fileName" -C /source .
    if ($LASTEXITCODE -ne 0) { throw "Falha no backup do volume $volume" }
    Write-Host "Volume preservado: $volume"
}

$sourceProject = $containers | Where-Object { $_.Name -eq '/n8n' } | Select-Object -First 1
$composePath = $sourceProject.Config.Labels.'com.docker.compose.project.config_files'
if ($composePath -and (Test-Path -LiteralPath $composePath -PathType Leaf)) {
    Copy-Item -LiteralPath $composePath -Destination (Join-Path $backupRoot 'legacy-compose-private.yml')
    $initSql = Join-Path (Split-Path $composePath -Parent) 'init.sql'
    if (Test-Path -LiteralPath $initSql -PathType Leaf) {
        Copy-Item -LiteralPath $initSql -Destination (Join-Path $backupRoot 'legacy-init-private.sql')
    }
}

$hashes = Get-ChildItem -LiteralPath $backupRoot -File | Get-FileHash -Algorithm SHA256
$hashes | ForEach-Object { "$($_.Hash.ToLowerInvariant())  $([IO.Path]::GetFileName($_.Path))" } |
    Set-Content -LiteralPath (Join-Path $backupRoot 'SHA256SUMS.txt') -Encoding utf8
@'
BACKUP PRIVADO DO AMBIENTE ANTIGO

Este diretorio contem senhas, chaves, bancos e possiveis dados pessoais.
Nao publicar, versionar ou compartilhar.

Os containers e volumes de origem nao foram removidos ou iniciados.
Os arquivos TAR dos volumes sao backups fisicos de bancos desligados.
Para recuperar PostgreSQL, usar a mesma versao principal, imagem e arquitetura
registradas em containers-private.json. Recuperar tambem a configuracao do n8n
e sua chave de criptografia, preservada em n8n-state.tar.

Os SHA256 verificam a integridade dos arquivos. Este backup ainda nao passou
por uma restauracao completa de verificacao.
'@ | Set-Content -LiteralPath (Join-Path $backupRoot 'LEIA-ME.txt') -Encoding utf8
Write-Host "Backup concluido em $backupRoot"
Get-ChildItem -LiteralPath $backupRoot -File | Select-Object Name, Length
