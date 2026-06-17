param(
    [string]$HtmlPath = 'frontend/index.html'
)

$root = $PSScriptRoot
$target = Join-Path $root $HtmlPath

if (-not (Test-Path $target)) {
    Write-Error "HTML file not found: $target"
    exit 1
}

$edgePaths = @(
    'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Microsoft\Edge\Application\msedge.exe'
)

$edge = $edgePaths | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) {
    Write-Error 'Microsoft Edge was not found on this machine.'
    exit 1
}

Start-Process $edge "file:///$($target -replace '\\', '/')"
