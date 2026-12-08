---
name: weekly-review
description: สรุปสัปดาห์ (เสร็จอะไร เลื่อนอะไร สัปดาห์หน้า) และเก็บผลงานเข้า Achievement Log
---

# /weekly-review

1. `python os_api.py list` (ทั้งหมด) ดูรายการที่ updated ใน 7 วัน + `office-logs` 7 วัน
2. เขียนสรุป: เสร็จแล้ว / เลื่อนหรือเกินกำหนด / ความเสี่ยงที่โตขึ้น / แผนสัปดาห์หน้า / ชั่วโมงต่อโปรเจกต์
3. บันทึก `kind=brief, room=lobby, type=weekly, title="Weekly Review <YYYY-MM-DD>", status=done`
4. ผลงานที่เด่นจริง (ปิด milestone, go-live, แก้ปัญหาใหญ่) → `kind=achievement, room=career, project, due=<วันที่>, detail=<ผลกระทบ>` (กันซ้ำก่อน)
