# msg-to-sheet — Blueprint

วางข้อความ → Claude **Sonnet** (API) แปลงเป็นตาราง → สร้าง **Google Sheet** ใน Drive
เน้น 2 รูปแบบ: **บทละคร** (`script`) และ **บันทึกงาน** (`worklog`)

> โฟลเดอร์นี้คือ **CLI (Python)** และแยกอิสระจากส่วนอื่นของ repo
> ส่วน **หน้าเว็บ** อยู่ที่ `docs/msg-to-sheet.html` (เมนู Msg → Sheet) และทำงานผ่าน `google-apps-script/Code.gs` (action `msgToSheet`) — คอลัมน์ใน `Code.gs` ต้องตรงกับ `src/schemas.py`
> หน้าเว็บมีอีกโหมด **ไฟล์ JSON สำหรับ Infor CloudSuite WMS** (action `msgToJson`): วางข้อมูล + ตัวอย่าง request body จาก API Gateway Documentation แล้วได้ไฟล์ `.json` ให้ดาวน์โหลด (ไม่ได้ส่งเข้า WMS) โหมดนี้ไม่มีใน CLI

## ภาพรวมการทำงาน

```
ข้อความ (วาง/ไฟล์)
      │
      ▼
 transform.py ── 1 คำขอ → Sonnet (บังคับ tool `save_rows` = JSON ตาม schema)
      │
      ▼
 แถวของตาราง (title + rows)
      │
      ▼
 sheets.py ── service account → สร้าง Google Sheet ในโฟลเดอร์ Drive ที่กำหนด
      │
      ▼
 ลิงก์ชีต
```

| ไฟล์ | หน้าที่ |
|---|---|
| `src/schemas.py` | นิยามคอลัมน์ + คำสั่งของแต่ละรูปแบบ (เพิ่มรูปแบบใหม่ที่นี่) |
| `src/transform.py` | เรียก Sonnet 1 ครั้ง ได้ผลลัพธ์เป็นโครงสร้างตายตัว |
| `src/sheets.py` | สร้างชีต เขียนข้อมูล ตั้งหัวตารางตัวหนา/freeze |
| `src/main.py` | CLI ต่อทุกอย่างเข้าด้วยกัน |

## คอลัมน์ในชีต (ร่างเริ่มต้น แก้ได้ใน `schemas.py`)

**บทละคร** (1 แถว = 1 บทพูดหรือ 1 ทิศทางเวที)
`ฉาก | สถานที่/เวลา | ตัวละคร | บทพูด | การกระทำ/ทิศทาง | หมายเหตุ`

**บันทึกงาน** (1 แถว = 1 งาน)
`วันที่ | โปรเจกต์ | งานที่ทำ | ผลลัพธ์ | สถานะ | ผู้รับผิดชอบ | ชั่วโมง | หมายเหตุ`

## ลดการใช้ token

- ใช้ Sonnet (ตั้งค่าที่ `MODEL` ใน `.env`)
- 1 ข้อความ = 1 คำขอ ไม่มีการวนถามซ้ำ
- ผลลัพธ์เป็น JSON ตาม schema ไม่มีข้อความอธิบายเกินจำเป็น
- จำกัดเพดานด้วย `MAX_OUTPUT_TOKENS` (ถ้าถูกตัด โปรแกรมจะแจ้ง ไม่เขียนชีตครึ่งๆ)
- สคริปต์พิมพ์จำนวน token เข้า/ออกทุกครั้ง เพื่อดูต้นทุนจริง
- ข้อความยาวมาก: แบ่งเป็นช่วงแล้วรันทีละช่วง (ยังไม่ได้ทำให้อัตโนมัติ)

## ตั้งค่าให้เสร็จใน 15 นาที

**1. (≈3 นาที) ติดตั้ง**
```bash
cd msg-to-sheet
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

**2. (≈2 นาที) Anthropic key** — ใส่ `ANTHROPIC_API_KEY` ใน `.env`

**3. (≈7 นาที) Google service account**
1. Google Cloud Console → สร้างโปรเจกต์ → เปิด **Google Sheets API** และ **Google Drive API**
2. IAM → Service Accounts → สร้างบัญชี → Keys → สร้าง JSON key → บันทึกเป็น `msg-to-sheet/service-account.json`
3. ใน Google Drive สร้างโฟลเดอร์ปลายทาง → แชร์ให้อีเมลของ service account (ลงท้าย `iam.gserviceaccount.com`) เป็น **Editor**
4. คัดลอก ID โฟลเดอร์ (ส่วนท้าย URL) ใส่ `DRIVE_FOLDER_ID` และใส่อีเมลตัวเองใน `SHARE_EMAIL`

**4. (≈3 นาที) ทดสอบ**
```bash
# ลองแปลงโดยยังไม่สร้างชีต
python src/main.py --type worklog --file sample.txt --dry-run

# สร้างชีตจริง
python src/main.py --type script --file sample.txt
```

## ความปลอดภัย

- repo นี้เป็น **Public** — ห้าม commit `.env` และ `service-account.json` (ถูกกันไว้ใน `.gitignore` ของโฟลเดอร์นี้แล้ว)
- ถ้า key หลุดไปแล้ว ให้ยกเลิกและสร้างใหม่ทันที

## สถานะ

ต้นแบบเริ่มต้น: โครงโค้ดเขียนแล้ว แต่ **ยังไม่ได้รันกับ Anthropic API และ Google จริง** (ต้องใช้ key ของคุณ)

## ขั้นต่อไป (ยังไม่ทำ)

- หน้าเว็บให้วางข้อความแทน CLI
- แบ่งข้อความยาวอัตโนมัติ
- เพิ่มแถวต่อท้ายชีตเดิมแทนการสร้างไฟล์ใหม่ (สำหรับบันทึกงานรายวัน)
