$ErrorActionPreference = 'Continue'
Set-Location C:\dev\_wr_sub_main
$log = 'C:\dev\_wr_sub_main\.watch-key.log'
"start $(Get-Date)" | Out-File $log
$base = [DateTimeOffset]::Parse('2026-10-15T14:00:22Z').ToUnixTimeMilliseconds()  # updatedAt cu
for ($i = 0; $i -lt 90; $i++) {
  $j = cmd /c "vercel api /v10/projects/writeright-sub/env --scope writeright 2>nul" | Out-String
  $s = $j.IndexOf('{')
  if ($s -ge 0) {
    $o = $j.Substring($s) | ConvertFrom-Json
    $e = $o.envs | Where-Object { $_.key -eq 'ANTHROPIC_API_KEY' -and $_.target -contains 'production' }
    if ($e -and $e.updatedAt -gt $base + 60000) {
      "key updated $(Get-Date) -> deploying" | Out-File $log -Append
      cmd /c "vercel deploy --prod --yes --scope writeright 2>&1" | Out-File $log -Append
      "done $(Get-Date)" | Out-File $log -Append
      exit 0
    }
  }
  Start-Sleep 20
}
"timeout $(Get-Date)" | Out-File $log -Append
