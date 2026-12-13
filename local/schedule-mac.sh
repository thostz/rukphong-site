#!/bin/bash
# Mega Project — ตั้งเวลาให้ Claude Code ทำงานเองบน macOS (launchd) ; เทียบเท่า schedule-windows.ps1
# รันครั้งเดียว:  ./schedule-mac.sh
# ลบทั้งหมด:     ./schedule-mac.sh --remove
# งานรันเฉพาะตอนผู้ใช้ล็อกอินอยู่ (Chrome ต้องเปิดได้) ถ้าเครื่องหลับตอนถึงเวลา launchd จะรันรอบที่พลาดทันทีที่เครื่องตื่น
# ⚠️ ตั้งเวลาไว้บนเครื่องเดียวเท่านั้น (Mac หรือ Windows) ถ้าตั้งทั้งสองเครื่อง งานจะรันซ้ำ เช่น ร่างเมลซ้ำ
HERE="$(cd "$(dirname "$0")" && pwd)"
RUNNER="$HERE/run.sh"
AGENTS="$HOME/Library/LaunchAgents"
PREFIX="com.megaproject"
DOMAIN="gui/$(id -u)"

remove_all() {
  for f in "$AGENTS/$PREFIX".*.plist; do
    [ -e "$f" ] || continue
    launchctl bootout "$DOMAIN" "$f" 2>/dev/null
    rm -f "$f"
    echo "ลบแล้ว: $(basename "$f" .plist)"
  done
}

if [ "$1" = "--remove" ]; then remove_all; exit 0; fi
chmod +x "$RUNNER"
mkdir -p "$AGENTS" "$HERE/logs"

# add_job NAME SKILLS "weekday:hour:minute ..."   (weekday: 0=อาทิตย์ 1=จันทร์ ... 5=ศุกร์)
add_job() {
  local name="$1" skills="$2" times="$3" label="$PREFIX.$1" plist="$AGENTS/$PREFIX.$1.plist" t wd hh mm
  {
    echo '<?xml version="1.0" encoding="UTF-8"?>'
    echo '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">'
    echo '<plist version="1.0"><dict>'
    echo "  <key>Label</key><string>$label</string>"
    echo "  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$RUNNER</string><string>$skills</string></array>"
    echo "  <key>WorkingDirectory</key><string>$HERE</string>"
    echo "  <key>StandardOutPath</key><string>$HERE/logs/launchd.log</string>"
    echo "  <key>StandardErrorPath</key><string>$HERE/logs/launchd.log</string>"
    echo '  <key>StartCalendarInterval</key><array>'
    for t in $times; do
      IFS=: read -r wd hh mm <<< "$t"
      echo "    <dict><key>Weekday</key><integer>$wd</integer><key>Hour</key><integer>$((10#$hh))</integer><key>Minute</key><integer>$((10#$mm))</integer></dict>"
    done
    echo '  </array>'
    echo '</dict></plist>'
  } > "$plist"
  launchctl bootout "$DOMAIN" "$plist" 2>/dev/null
  launchctl bootstrap "$DOMAIN" "$plist" && echo "ตั้งแล้ว: $label  →  /${skills//,/ /}"
}

weekdays_at() { local d; for d in 1 2 3 4 5; do printf '%s:%s ' "$d" "$1"; done; }

# 1) เช้าวันทำงาน 06:50: อ่านเมล → Morning Brief
add_job Morning "inbox-triage,morning-brief" "$(weekdays_at 06:50)"

# 2) ทุกชั่วโมง 08:00-18:00 วันทำงาน: เมลใหม่, capture, คำสั่งเลขา, รายการที่อนุมัติแล้ว
hourly=""; for h in 08 09 10 11 12 13 14 15 16 17 18; do hourly+="$(weekdays_at "$h:00")"; done
add_job Hourly "inbox-triage,process-captures,directive,process-approved" "$hourly"

# 3) 17:00 วันทำงาน: ทวง follow-up ที่เกินกำหนด
add_job FollowUps "follow-ups" "$(weekdays_at 17:00)"

# 4) ศุกร์ 15:30: PSR, timesheet, สรุปสัปดาห์
add_job Weekly "psr-draft,timesheet,weekly-review" "5:15:30"

# 5) จันทร์ 06:30: ดึงรายชื่อโปรเจกต์จาก Sandbox
add_job SyncProjects "sync-projects" "1:06:30"

echo
echo "ดูงานที่ตั้ง: launchctl list | grep $PREFIX   |   log อยู่ที่ local/logs/"
