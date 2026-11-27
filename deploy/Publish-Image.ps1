param(
    [Parameter(Mandatory)]
    [ValidateSet('frontend', 'backend')]
    [string]$Component,
    [Parameter(Mandatory)]
    [ValidatePattern('^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$')]
    [string]$Version,
    [ValidatePattern('^[a-z0-9][a-z0-9_-]*/[a-z0-9][a-z0-9_.-]*$')]
    [string]$Repository = 'jeanmaestrelli/whatsappdocs',
    # Informar para publicar exatamente uma imagem ja validada, sem recompilar.
    [string]$SourceImage,
    # Sem -Push, apenas prepara a imagem local. Criar repositorio privado antes.
    [switch]$Push
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$image = "${Repository}:${Component}-${Version}"
if ($SourceImage) {
    & docker image tag $SourceImage $image
} else {
    $contextDirectory = if ($Component -eq 'frontend') { 'frontend' } else { 'WhatsappDocsAPI' }
    & docker build --platform linux/amd64 --tag $image (Join-Path $root $contextDirectory)
}
if ($LASTEXITCODE -ne 0) { throw 'Falha ao preparar a imagem. Nada foi publicado.' }
Write-Host "Imagem preparada: $image"
if ($Push) {
    & docker push $image
    if ($LASTEXITCODE -ne 0) { throw 'Falha no envio. Confira o repositorio privado e o login Docker.' }
    Write-Host "Imagem publicada: $image"
} else {
    Write-Host 'Para publicar, executar novamente com -Push depois de criar o repositorio privado e fazer login.'
}
