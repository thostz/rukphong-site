---
name: follow-ups
description: ตรวจ follow-up ที่เกินกำหนดแล้วร่างเมลทวงเข้า Approval Queue
---

# /follow-ups

1. `python os_api.py list --kind followup --open` เอาตัวที่ due < วันนี้
2. `python os_api.py list --kind approval --status pending` ถ้ามีร่างทวงเรื่องเดิมอยู่แล้ว ข้าม
3. ร่างเมลทวงสุภาพ สั้น ภาษาเดียวกับหัวข้องาน บันทึก `kind=approval, type=email, status=pending, owner=<ผู้รับ>, project, title="ทวง: <งาน>"`
4. ตอบสั้นๆ ว่าร่างกี่ฉบับ
