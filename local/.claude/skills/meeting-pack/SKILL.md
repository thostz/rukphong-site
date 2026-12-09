---
name: meeting-pack
description: เตรียม agenda ก่อนประชุม และสรุป MoM + action items หลังประชุม จากปฏิทิน Outlook หรือโน้ตที่ผู้ใช้ให้
---

# /meeting-pack

โน้ต/หัวข้อประชุม: $ARGUMENTS

1. ถ้าไม่มีโน้ต: เปิดปฏิทิน Outlook ดูนัดวันนี้-พรุ่งนี้ที่เกี่ยวกับโปรเจกต์ (`list --kind project`) สร้าง/อัปเดต `kind=meeting, status=planned, due=<วันประชุม>, detail=<agenda>` จาก RAID/follow-up ที่เปิดอยู่
2. ถ้ามีโน้ต (หรือ meeting ที่ status=held มี detail เป็นโน้ต): สรุป MoM (Attendees, Decisions, Action items, Next meeting)
   - `update` meeting `{"status":"done","result":"<MoM>"}`
   - action items → `kind=followup` (owner, due ถ้ามี)
   - decision → `kind=raid, type=Decision`
   - MoM ส่งลูกค้า → `kind=approval, type=mom, status=pending`
