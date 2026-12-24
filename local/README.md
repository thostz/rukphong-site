# Mega Project — ส่วนที่รันบนเครื่อง (Claude Code)

หน้าเว็บ `docs/os.html` คือที่ทำงานและที่อนุมัติ ส่วนโฟลเดอร์นี้คืองานที่ต้องใช้ Claude:
อ่าน Outlook / Teams / OneDrive ผ่าน Chrome ที่ล็อกอินไว้, ร่างงาน, เลขาแตกงานให้แผนกแล้วรวมผล

```
Outlook web / Teams / ปฏิทิน (Chrome ที่ล็อกอินไว้)
        │  อ่านอย่างเดียว
        ▼
Claude Code บนเครื่อง (local/)  ── skills: /directive /morning-brief /inbox-triage ...
        │  python os_api.py            subagents: pmo functional technical training-docs presales career personal
        ▼
Apps Script ──► Google Sheet "OS-ข้อมูล" ◄── หน้าเว็บ docs/os.html (คุณอ่าน แก้ อนุมัติ)
        ▲
   AI สำรอง (Gemini) ใช้เมื่อ Claude บนเครื่องไม่ได้เปิด
```

## ติดตั้งครั้งแรก (Windows)

1. **Apps Script** (ทำครั้งเดียว ต้องทำก่อน)
   - เปิดโปรเจกต์ Apps Script เดิม วางโค้ดจาก `google-apps-script/Code.gs` ทั้งไฟล์
   - Project Settings → Script Properties → เพิ่ม `OS_TOKEN` = ข้อความลับยาวๆ (**ต้องตั้ง** ไม่งั้น API ปฏิเสธทุกคำขอ เพราะ GS_URL อยู่ใน repo public)
   - Deploy → Manage deployments → Edit → **New version** (URL เดิมไม่เปลี่ยน)
   - (แนะนำ) Triggers → Add Trigger → `osDailyBrief` → Time-driven → Day timer → 7am–8am
     = Morning Brief ทำงานบน Google ทุกเช้า แม้ laptop ปิด
   - เปิด `docs/os.html` ครั้งแรก ใส่ OS token ที่ banner ครั้งเดียว
2. **เครื่องมือบนเครื่อง**: Claude Code (อัปเดตล่าสุด, ล็อกอินด้วย `/login` บัญชี Pro), Google Chrome + ส่วนขยาย
   [Claude in Chrome](https://chromewebstore.google.com/detail/claude/fcoeoabgfenejglbffodgkkbkcdhcgfn) ล็อกอินบัญชีเดียวกัน, Python 3, Git
3. clone repo แล้วเข้าโฟลเดอร์ `local`
   ```
   git clone https://github.com/thostz/rukphong-site
   cd rukphong-site\local
   copy .env.example .env
   copy .claude\settings.local.example.json .claude\settings.local.json
   ```
   แก้ `.env` (OS_TOKEN, SANDBOX_DIR, SEND_MODE) และ path Sandbox ใน `.claude\settings.local.json`
4. ทดสอบการเชื่อมต่อ: `python os_api.py config` แล้ว `python os_api.py list --open`
5. รันแบบมีคนเฝ้าครั้งแรก (อนุญาตเว็บ Outlook ใน Chrome)
   ```
   claude --chrome
   /chrome          ← เลือกเปิด Chrome by default
   /sync-projects
   /morning-brief
   ```
6. ตั้งเวลาให้ทำเอง: `powershell -ExecutionPolicy Bypass -File schedule-windows.ps1`

## ติดตั้งครั้งแรก (macOS)

ข้อ 1–2 เหมือน Windows (macOS ใช้ `python3` ที่มากับ Xcode Command Line Tools ได้เลย)
1. Sandbox: ล็อกอิน OneDrive บัญชีเดียวกับ Windows โฟลเดอร์จะ sync มาที่
   `~/Library/CloudStorage/OneDrive-<ชื่อ>/Desktop/Sandbox` (ตั้งให้ Always keep on this device ถ้าอยากให้ Claude อ่านตอน offline)
2. clone แล้วตั้งค่า
   ```
   git clone https://github.com/thostz/rukphong-site ~/Desktop/Sandbox/rukphong-site
   cd ~/Desktop/Sandbox/rukphong-site/local
   cp .env.example .env
   cp .claude/settings.local.example.json .claude/settings.local.json
   ```
   แก้ `.env` (OS_TOKEN, SANDBOX_DIR = path OneDrive ข้างบน, SEND_MODE) และ path ใน `.claude/settings.local.json`
3. ทดสอบ: `python3 os_api.py config` แล้ว `python3 os_api.py list --open`
4. รันแบบมีคนเฝ้าครั้งแรก: `claude` → `/login` แล้ว `claude --chrome` → `/chrome` → `/sync-projects` → `/morning-brief`
5. ตั้งเวลา (launchd, เวลาเดียวกับตารางด้านล่าง): `./schedule-mac.sh` ; ลบ: `./schedule-mac.sh --remove` ; รันเองครั้งเดียว: `./run.sh "morning-brief"`
   ถ้า repo อยู่ใน `~/Desktop` (หรือ Documents/Downloads) macOS จะไม่ให้งานตั้งเวลาเข้าถึงโฟลเดอร์นั้น: System Settings → Privacy & Security → Full Disk Access → กด + เพิ่ม `/bin/bash` (ดู error "Operation not permitted" ใน `logs/launchd.log`)

### ใช้สองเครื่อง (Windows + Mac)
- โค้ด / skills: `git pull` ก่อนเริ่มงาน `git push` หลังแก้ ทั้งสองเครื่องใช้ repo เดียวกัน
- ข้อมูลงาน: อยู่ใน Google Sheet อยู่แล้ว เห็นตรงกันทั้งสองเครื่อง ; ไฟล์ลูกค้า: OneDrive Sandbox
- `.env` และ `.claude/settings.local.json` ไม่อยู่ใน git: ต้องตั้งแยกแต่ละเครื่อง (OS_TOKEN ค่าเดียวกัน, path ต่างกัน)
- **ตั้งเวลาไว้บนเครื่องเดียวเท่านั้น** ไม่งั้นงานจะรันซ้ำ (ร่างเมลซ้ำ, approval ถูกทำสองรอบ) ย้ายเครื่อง: ลบบนเครื่องเก่า (`schedule-windows.ps1 -Remove`) แล้วค่อยตั้งบนเครื่องใหม่

## งานที่ตั้งเวลาไว้

| เวลา | skills |
|---|---|
| จ-ศ 06:50 | /inbox-triage → /morning-brief |
| จ-ศ ทุกชั่วโมง 08:00–18:00 | /inbox-triage → /process-captures → /directive → /process-approved |
| จ-ศ 17:00 | /follow-ups |
| ศ 15:30 | /psr-draft → /timesheet → /weekly-review |
| จ 06:30 | /sync-projects |

log อยู่ที่ `local\logs\YYYY-MM-DD.log` ลบงานตั้งเวลา: `schedule-windows.ps1 -Remove` (macOS: `./schedule-mac.sh --remove`)

## สั่งเองเมื่อไหร่ก็ได้ (ใน `claude --chrome`)

| คำสั่ง | ทำอะไร |
|---|---|
| `/directive <คำสั่งระดับ vision/mission>` | เลขาแตกงานให้แผนก (subagents ทำพร้อมกัน) แล้วรวมผลเป็นรายงานเดียว |
| `/morning-brief` | สรุปวันนี้จากระบบ + ปฏิทิน + เมลใหม่ |
| `/inbox-triage` | อ่านโฟลเดอร์ In-Laptop จัดเป็นงาน/RAID/follow-up ร่างคำตอบรออนุมัติ |
| `/process-captures` | แปลงที่จดไว้ใน Quick Capture เป็นงานในห้องที่ถูก |
| `/follow-ups` | ร่างเมลทวงงานที่เกินกำหนด |
| `/psr-draft [โปรเจกต์]` | ร่าง PSR รายสัปดาห์ |
| `/meeting-pack [โน้ต]` | agenda ก่อนประชุม / MoM + action items หลังประชุม |
| `/timesheet` | สรุปชั่วโมงสัปดาห์นี้ รออนุมัติ (ไม่ submit เอง) |
| `/weekly-review` | สรุปสัปดาห์ + เก็บผลงานเข้า Achievement Log |
| `/process-approved` | รายการที่อนุมัติแล้ว: สร้าง draft ใน Outlook (หรือส่ง ถ้า SEND_MODE=send) |
| `/sync-projects` | ดึงรายชื่อโปรเจกต์จากโฟลเดอร์ Sandbox |

## ถ้า Claude บนเครื่องไม่ได้เปิด ยังทำงานได้
- ทุกห้องบนเว็บ เพิ่ม/แก้/ปิดงาน และอนุมัติได้เองครบ
- ปุ่ม **AI สำรอง** บนเว็บ (Gemini ผ่าน Apps Script): สั่งงานเลขา, Morning Brief, ร่าง PSR, MoM จากโน้ต, ร่างเมลทวง, วางเนื้อเมลให้แยกงาน
- Morning Brief ทุกเช้าผ่าน trigger `osDailyBrief` บน Google
- หน้าเว็บบอกว่า Claude บนเครื่องทำงานล่าสุดเมื่อไหร่ ถ้าเงียบเกิน 24 ชม. จะเตือน
- ส่วนที่ทำแทนไม่ได้: อ่าน Outlook/Teams เอง ให้คัดลอกเนื้อเมลไปวางใน Quick Capture → "ให้ AI แยกงานตอนนี้"

## กฎความปลอดภัยที่ฝังไว้
- ไม่มีอะไรส่งออกไปถึงคนอื่นโดยไม่ผ่าน Approval Queue และค่าเริ่มต้นสร้างแค่ draft ใน Outlook
- ไม่ลบ/ย้าย/mark-as-read เมล ไม่ตอบรับนัด ไม่ submit timesheet เอง
- Claude อ่าน `.env` ไม่ได้ (ถูก deny ใน `.claude/settings.json`)
- ข้อมูลลูกค้าอยู่ใน Google Sheet และ Gemini ของบัญชีส่วนตัว: ตรวจ policy บริษัทก่อนใส่ข้อมูลจริง

## ปัญหาที่พบบ่อย
- งานตั้งเวลาไม่แตะ Chrome: Chrome ต้องเปิดอยู่และส่วนขยายล็อกอินบัญชี/องค์กรเดียวกับ `claude` (ดู `/chrome`)
- `--permission-mode auto` ใช้ไม่ได้กับบัญชี: แก้ `$Mode = "acceptEdits"` ใน `run.ps1` แต่ browser อาจถูกปฏิเสธตอนไม่มีคนเฝ้า ให้รันแบบมีคนเฝ้าแทน
- Outlook ขอ security key / MFA: งานรอบนั้นจะข้ามส่วน Outlook และบันทึก capture "ต้องล็อกอิน Outlook ใหม่"
