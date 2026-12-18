# Palindroid Assist navigation patch for Windows PowerShell 5.1
$ErrorActionPreference = "Stop"
$appPath = Join-Path $PSScriptRoot "app.js"

if (-not (Test-Path -LiteralPath $appPath)) {
  throw "app.js was not found. Extract this package into the root of your new-acc repository."
}

$content = [System.IO.File]::ReadAllText($appPath)
$old = @'
  if (name === "ai") {
    openDialog(aiDialog);
  }
'@
$new = @'
  if (name === "ai") {
    window.location.href = "assist.html";
    return;
  }
'@

if ($content.Contains('window.location.href = "assist.html";')) {
  Write-Host "Palindroid Assist navigation is already configured." -ForegroundColor Green
  exit 0
}
if (-not $content.Contains($old)) {
  throw "Could not find the expected AI navigation block in app.js. No change was made."
}

$updated = $content.Replace($old, $new)
$encoding = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText($appPath, $updated, $encoding)
Write-Host "Updated app.js: AI Assistant now opens assist.html." -ForegroundColor Green
