$productivity = "D:\Claude\productivity"

# Create logs folder if missing
New-Item -ItemType Directory -Force -Path "$productivity\logs" | Out-Null

# Kill ONLY our productivity server (by port), not all node processes
$existing4242 = Get-NetTCPConnection -LocalPort 4242 -ErrorAction SilentlyContinue
$existing4243 = Get-NetTCPConnection -LocalPort 4243 -ErrorAction SilentlyContinue

foreach ($conn in @($existing4242, $existing4243)) {
    if ($conn) {
        $proc = Get-Process -Id $conn.OwningProcess -ErrorAction SilentlyContinue
        if ($proc) {
            Write-Host "Stopping existing process on port $($conn.LocalPort): $($proc.Name) (PID $($proc.Id))"
            Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
        }
    }
}

Start-Sleep -Seconds 2

# Start server (handles both HTTP 4242 + HTTPS 4243)
Start-Process -FilePath "node" `
    -ArgumentList "`"$productivity\server.js`"" `
    -WindowStyle Hidden `
    -RedirectStandardOutput "$productivity\logs\server.log" `
    -RedirectStandardError "$productivity\logs\server-error.log"

Write-Host "⏳ Starting server..."
Start-Sleep -Seconds 4

# Check status
$s = (Test-NetConnection -ComputerName 127.0.0.1 -Port 4242 -InformationLevel Quiet -WarningAction SilentlyContinue)
$p = (Test-NetConnection -ComputerName 127.0.0.1 -Port 4243 -InformationLevel Quiet -WarningAction SilentlyContinue)

Write-Host ""
Write-Host "=== Productivity Hub Server Status ==="
Write-Host "HTTP  server (4242): $(if($s){'✅ RUNNING'}else{'❌ NOT RUNNING'})"
Write-Host "HTTPS server (4243): $(if($p){'✅ RUNNING'}else{'❌ NOT RUNNING (openssl may be missing)'})"
Write-Host ""
Write-Host "--- server.log ---"
Get-Content "$productivity\logs\server.log" -ErrorAction SilentlyContinue
Write-Host "--- server-error.log ---"
Get-Content "$productivity\logs\server-error.log" -ErrorAction SilentlyContinue

if ($p) {
    Write-Host ""
    Write-Host "✅ HTTPS ready! Now open this URL in Chrome/Edge and click 'Advanced → Proceed':"
    Write-Host "   https://localhost:4243/sync.json"
}
