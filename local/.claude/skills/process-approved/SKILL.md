---
name: process-approved
description: ทำต่อกับรายการที่ผู้ใช้อนุมัติแล้วใน Approval Queue: อีเมลสร้างเป็น draft ใน Outlook (หรือส่ง ถ้า SEND_MODE=send)
---

# /process-approved

1. `python os_api.py list --kind approval --status approved`
2. `python os_api.py config` ดู `SEND_MODE` (ค่าเริ่มต้น draft)
3. ต่อรายการ ตาม type:
   - email / mom / psr: Chrome → Outlook web → New mail → ถึง = `owner`, subject = `title` (ตัด "ทวง: " ออก), body = `detail` ตามที่ผู้ใช้แก้แล้วทุกตัวอักษร
     SEND_MODE=draft → บันทึกเป็น draft แล้วปิดหน้าต่าง | SEND_MODE=send → กด Send
     ถ้า owner ไม่ใช่อีเมลหรือไม่ชัด → ไม่ทำ, `update` result = "ต้องใส่อีเมลผู้รับ"
   - timesheet / claim / doc: ห้ามส่งเอง `update` result = "รอผู้ใช้ submit เอง" (status คง approved)
4. สำเร็จ → `update {"status":"done","result":"draft ใน Outlook <YYYY-MM-DD HH:MM>"}` (หรือ "ส่งแล้ว ...")
5. ตรวจใน Outlook ว่า draft/ส่งแล้วจริงก่อน update
