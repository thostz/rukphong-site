#!/bin/bash
# Mega Project — รัน skill ของ Claude Code แบบไม่ต้องมีคนเฝ้า บน macOS (launchd เรียกไฟล์นี้) ; เทียบเท่า run.ps1
#   ./run.sh "inbox-triage,morning-brief" [mode]
# ต้องการ: claude (ล็อกอินด้วย /login), Chrome เปิดอยู่ + ส่วนขยาย Claude in Chrome ล็อกอินบัญชีเดียวกัน
# mode: auto (ค่าเริ่มต้น) ; ถ้าบัญชีใช้ไม่ได้ ให้ส่ง acceptEdits หรือตั้ง MEGA_MODE=acceptEdits
SKILLS="${1:-morning-brief}"
MODE="${2:-${MEGA_MODE:-auto}}"

HERE="$(cd "$(dirname "$0")" && pwd)"
cd "$HERE" || exit 1
mkdir -p logs logs/bin
LOG="$HERE/logs/$(date +%F).log"
now() { date +%Y-%m-%dT%H:%M:%S; }

# launchd ให้ PATH สั้นมาก: เติมที่อยู่ของ claude / homebrew
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
# skills เรียก `python os_api.py` แต่ macOS มีแค่ python3: ทำ shim ไว้ใน logs/bin (อยู่ใน .gitignore อยู่แล้ว)
if ! command -v python >/dev/null 2>&1 && command -v python3 >/dev/null 2>&1; then
  ln -sf "$(command -v python3)" logs/bin/python
  export PATH="$HERE/logs/bin:$PATH"
fi
export PYTHONIOENCODING=utf-8 LANG="${LANG:-en_US.UTF-8}"

# กันรันซ้อน: ถ้ารอบก่อนยังไม่จบ (lock อายุไม่เกิน 50 นาที) ให้ข้าม
LOCK="$HERE/run.lock"
if [ -f "$LOCK" ] && [ -z "$(find "$LOCK" -mmin +50 2>/dev/null)" ]; then
  echo "$(now) skip: รอบก่อนยังไม่จบ ($SKILLS)" >> "$LOG"
  exit 0
fi
now > "$LOCK"
trap 'rm -f "$LOCK"' EXIT

if ! command -v claude >/dev/null 2>&1; then
  echo "$(now) ERROR: ไม่พบคำสั่ง claude ใน PATH" >> "$LOG"
  exit 1
fi

IFS=',' read -ra LIST <<< "$SKILLS"
for s in "${LIST[@]}"; do
  s="$(echo "$s" | xargs)"; [ -z "$s" ] && continue
  printf '\n===== %s /%s =====\n' "$(now)" "$s" >> "$LOG"
  claude --chrome -p "/$s" --permission-mode "$MODE" --permission-prompts none >> "$LOG" 2>&1
  echo "----- exit $?" >> "$LOG"
done
