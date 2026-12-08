# Mega Project — รัน skill ของ Claude Code แบบไม่ต้องมีคนเฝ้า (Task Scheduler เรียกไฟล์นี้)
#   powershell -ExecutionPolicy Bypass -File run.ps1 -Skills "inbox-triage,morning-brief"
# ต้องการ: claude (ล็อกอินด้วย /login), Chrome เปิดอยู่ + ส่วนขยาย Claude in Chrome ล็อกอินบัญชีเดียวกัน
param(
  [string]$Skills = "morning-brief",
  # auto = ให้ตัวคัดกรองของ Claude Code อนุมัติแทน (เหมาะกับงานตั้งเวลา) ; ถ้าบัญชีใช้ไม่ได้ ให้เปลี่ยนเป็น acceptEdits
  [string]$Mode = "auto"
)
$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
New-Item -ItemType Directory -Force -Path "logs" | Out-Null
$log = Join-Path $PSScriptRoot ("logs\" + (Get-Date -Format "yyyy-MM-dd") + ".log")

# กันรันซ้อน: ถ้ารอบก่อนยังไม่จบ (lock อายุไม่เกิน 50 นาที) ให้ข้าม
$lock = Join-Path $PSScriptRoot "run.lock"
if ((Test-Path $lock) -and ((Get-Date) - (Get-Item $lock).LastWriteTime).TotalMinutes -lt 50) {
  Add-Content -Path $log -Encoding utf8 -Value "$(Get-Date -Format s) skip: รอบก่อนยังไม่จบ ($Skills)"
  exit 0
}
Set-Content -Path $lock -Value (Get-Date -Format s)

try {
  if (-not (Get-Command claude -ErrorAction SilentlyContinue)) {
    Add-Content -Path $log -Encoding utf8 -Value "$(Get-Date -Format s) ERROR: ไม่พบคำสั่ง claude ใน PATH"
    exit 1
  }
  foreach ($s in ($Skills -split ",")) {
    $s = $s.Trim(); if (-not $s) { continue }
    Add-Content -Path $log -Encoding utf8 -Value "`n===== $(Get-Date -Format s) /$s ====="
    claude --chrome -p "/$s" --permission-mode $Mode --permission-prompts none 2>&1 |
      Out-File -FilePath $log -Append -Encoding utf8
    Add-Content -Path $log -Encoding utf8 -Value "----- exit $LASTEXITCODE"
  }
} finally {
  Remove-Item $lock -ErrorAction SilentlyContinue
}
