# Optional pinned Windows x64 runtime. Only install into a new directory.
$ErrorActionPreference = 'Stop'
$target = Join-Path $env:LOCALAPPDATA 'GracePath'
if (Test-Path -LiteralPath (Join-Path $env:LOCALAPPDATA 'LittleLamp')) { throw 'Existing installation detected. Reuse it or rename its folder to GracePath before setup.' }
if (Test-Path -LiteralPath $target) { throw 'GracePath already exists. Check the existing install before continuing.' }
$stage = Join-Path $env:TEMP ('grace-path-' + [guid]::NewGuid())
New-Item -ItemType Directory -Path $stage | Out-Null
$zip = Join-Path $stage 'llama.zip'
$model = Join-Path $stage 'model.gguf'
function Get-VerifiedDownload($uri, $path, $sha) {
    curl.exe --fail --location --retry 2 --output $path $uri
    if ($LASTEXITCODE -ne 0 -or (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $sha) {
        throw 'Download failed or checksum mismatch. Nothing installed.'
    }
}
Get-VerifiedDownload 'https://github.com/ggml-org/llama.cpp/releases/download/b13683/llama-b13683-bin-win-cpu-x64.zip' $zip 'ccda6033fdd95d62093ff3239e4ffc5edaf4eb08691e7457c2bc840f85c8e545'
Get-VerifiedDownload 'https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/90862c4b9d2787eaed51d12237eafdfe7c5f6077/Qwen3-1.7B-Q8_0.gguf' $model '061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a'
Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $stage 'bin')
New-Item -ItemType Directory -Path $target | Out-Null
Copy-Item -LiteralPath (Join-Path $stage 'bin') -Destination $target -Recurse
Copy-Item -LiteralPath $model -Destination $target
Write-Output "Ready. Restart the app. Temporary download directory: $stage"
