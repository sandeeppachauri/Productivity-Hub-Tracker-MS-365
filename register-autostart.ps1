# Run this ONCE as Administrator to register auto-start on login
# Right-click → "Run as Administrator"

Add-Type -AssemblyName System.Windows.Forms

$action = New-ScheduledTaskAction `
    -Execute "powershell.exe" `
    -Argument "-WindowStyle Hidden -ExecutionPolicy Bypass -File `"D:\Claude\productivity\start-background.ps1`""

$trigger = New-ScheduledTaskTrigger -AtLogOn

$settings = New-ScheduledTaskSettingsSet `
    -ExecutionTimeLimit (New-TimeSpan -Hours 0) `
    -RestartCount 3 `
    -RestartInterval (New-TimeSpan -Minutes 1)

$principal = New-ScheduledTaskPrincipal `
    -UserId $env:USERNAME `
    -LogonType Interactive `
    -RunLevel Highest

Register-ScheduledTask `
    -TaskName "ProductivityHubServers" `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -Principal $principal `
    -Description "Starts Productivity Hub local server and SSL proxy on login" `
    -Force

Write-Host "✅ Task registered! Productivity Hub will auto-start on next login."
Write-Host "   To run now without rebooting, starting servers manually..."

# Start immediately too
& "D:\Claude\productivity\start-background.ps1"
