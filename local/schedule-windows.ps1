# Mega Project — ตั้งเวลาให้ Claude Code ทำงานเองบน Windows (Task Scheduler)
# รันครั้งเดียว:  powershell -ExecutionPolicy Bypass -File schedule-windows.ps1
# ลบทั้งหมด:     powershell -ExecutionPolicy Bypass -File schedule-windows.ps1 -Remove
# งานจะรันเฉพาะตอนผู้ใช้ล็อกอินอยู่ (Chrome ต้องเปิดได้) ถ้าเครื่องปิด/หลับ Task Scheduler จะรันทันทีที่เปิดเครื่อง (StartWhenAvailable)
param([switch]$Remove)
$runner = Join-Path $PSScriptRoot "run.ps1"
$prefix = "MegaProject-"
$weekdays = "Monday","Tuesday","Wednesday","Thursday","Friday"

if ($Remove) {
  Get-ScheduledTask -TaskName "$prefix*" -ErrorAction SilentlyContinue | Unregister-ScheduledTask -Confirm:$false
  Write-Host "ลบงานตั้งเวลา $prefix* แล้ว"; exit 0
}

function Add-Job($name, $skills, $trigger) {
  $action = New-ScheduledTaskAction -Execute "powershell.exe" `
    -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$runner`" -Skills `"$skills`"" `
    -WorkingDirectory $PSScriptRoot
  $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -DontStopIfGoingOnBatteries -AllowStartIfOnBatteries `
    -ExecutionTimeLimit (New-TimeSpan -Hours 1) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName ($prefix + $name) -Action $action -Trigger $trigger -Settings $settings `
    -Description "Mega Project: /$($skills -replace ',', ' /')" -Force | Out-Null
  Write-Host ("ตั้งแล้ว: " + $prefix + $name + "  →  /" + ($skills -replace ",", " /"))
}

# 1) เช้าวันทำงาน 06:50: อ่านเมล → Morning Brief
Add-Job "Morning" "inbox-triage,morning-brief" (New-ScheduledTaskTrigger -Weekly -DaysOfWeek $weekdays -At "06:50")

# 2) ทุกชั่วโมง 08:00-18:00 วันทำงาน: เมลใหม่, capture, คำสั่งเลขา, รายการที่อนุมัติแล้ว
$t = New-ScheduledTaskTrigger -Weekly -DaysOfWeek $weekdays -At "08:00"
$t.Repetition = (New-ScheduledTaskTrigger -Once -At "08:00" -RepetitionInterval (New-TimeSpan -Hours 1) -RepetitionDuration (New-TimeSpan -Hours 10)).Repetition
Add-Job "Hourly" "inbox-triage,process-captures,directive,process-approved" $t

# 3) 17:00 วันทำงาน: ทวง follow-up ที่เกินกำหนด
Add-Job "FollowUps" "follow-ups" (New-ScheduledTaskTrigger -Weekly -DaysOfWeek $weekdays -At "17:00")

# 4) ศุกร์ 15:30: PSR, timesheet, สรุปสัปดาห์
Add-Job "Weekly" "psr-draft,timesheet,weekly-review" (New-ScheduledTaskTrigger -Weekly -DaysOfWeek Friday -At "15:30")

# 5) จันทร์ 06:30: ดึงรายชื่อโปรเจกต์จาก Sandbox
Add-Job "SyncProjects" "sync-projects" (New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday -At "06:30")

Write-Host "`nดูงานที่ตั้ง: Get-ScheduledTask -TaskName '$prefix*'   |   log อยู่ที่ local\logs\"
