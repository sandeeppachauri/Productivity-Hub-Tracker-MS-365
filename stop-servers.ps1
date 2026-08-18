# Stop all Productivity Hub background servers
Get-Process -Name "node" -ErrorAction SilentlyContinue | Stop-Process -Force
Write-Host "✅ All servers stopped."
Start-Sleep -Seconds 2
