---
name: timesheet
description: เติม timesheet รายสัปดาห์จากปฏิทิน Outlook และ Work Log ใน Office แล้วรออนุมัติ (ไม่ submit เอง)
---

# /timesheet

1. `python os_api.py office-logs` ของสัปดาห์นี้ (จันทร์-ศุกร์) และปฏิทิน Outlook สัปดาห์นี้ (ถ้ามี Chrome)
2. รวมชั่วโมงต่อวันต่อโปรเจกต์ บอกจุดที่ไม่ครบ 8 ชม./วัน หรือมีนัดแต่ไม่มี log
3. ถ้าผู้ใช้สั่งให้เติม log ที่ขาด: `python os_api.py add-log ...` เฉพาะที่มีหลักฐานจากปฏิทิน
4. บันทึก `kind=approval, type=timesheet, room=pmo, title="Timesheet week <YYYY-MM-DD>", detail=<ตาราง วัน|โปรเจกต์|ชม.|งาน>, status=pending`
5. ห้ามเปิดระบบ timesheet ของบริษัทเพื่อ submit เอง
