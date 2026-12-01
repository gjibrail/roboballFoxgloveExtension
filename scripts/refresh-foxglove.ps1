Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class Win32 {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
  [DllImport("user32.dll")] public static extern bool BringWindowToTop(IntPtr hWnd);
  [DllImport("kernel32.dll")] public static extern uint GetCurrentThreadId();
}
"@

function Get-ForegroundProcessName {
  $fgPid = 0
  [void][Win32]::GetWindowThreadProcessId([Win32]::GetForegroundWindow(), [ref]$fgPid)
  (Get-Process -Id $fgPid -ErrorAction SilentlyContinue).ProcessName
}

function Focus-Window($handle) {
  if ([Win32]::IsIconic($handle)) { [void][Win32]::ShowWindow($handle, 9) }
  # Alt tap plus attaching to the active window's input thread lets a background process take focus.
  [Win32]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero)
  [Win32]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero)
  $unused = 0
  $foregroundThread = [Win32]::GetWindowThreadProcessId([Win32]::GetForegroundWindow(), [ref]$unused)
  $currentThread = [Win32]::GetCurrentThreadId()
  [void][Win32]::AttachThreadInput($currentThread, $foregroundThread, $true)
  [void][Win32]::BringWindowToTop($handle)
  [void][Win32]::SetForegroundWindow($handle)
  [void][Win32]::AttachThreadInput($currentThread, $foregroundThread, $false)
}

$window = Get-Process -Name Foxglove -ErrorAction SilentlyContinue |
  Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if (-not $window) {
  Write-Host "Foxglove is not running; skipping window refresh."
  exit 0
}

$handle = $window.MainWindowHandle
$focused = $false
for ($attempt = 0; $attempt -lt 3 -and -not $focused; $attempt++) {
  Focus-Window $handle
  Start-Sleep -Milliseconds 400
  $focused = (Get-ForegroundProcessName) -eq "Foxglove"
}

# Only send the shortcut if Foxglove really is the active window.
if (-not $focused) {
  Write-Host "Could not focus Foxglove; press Ctrl+R in it to load the new version."
  exit 0
}

[System.Windows.Forms.SendKeys]::SendWait("^r")
Write-Host "Refreshed the Foxglove window."
