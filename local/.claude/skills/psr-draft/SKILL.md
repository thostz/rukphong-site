---
name: psr-draft
description: ร่าง Project Status Report (PSR) รายสัปดาห์ของแต่ละโปรเจกต์เข้า Approval Queue
---

# /psr-draft

โปรเจกต์: $ARGUMENTS (ว่าง = ทุกโปรเจกต์ที่ status active)

1. `python os_api.py list --kind project` แล้วต่อโปรเจกต์: `python os_api.py list --project <ชื่อ>` และ `python os_api.py office-logs` (ชั่วโมงสัปดาห์นี้)
2. ถ้ามี Chrome: ค้นเมลใน In-Laptop 7 วันล่าสุดที่เกี่ยวกับโปรเจกต์ เพื่อเติมความคืบหน้า (อ่านอย่างเดียว)
3. ร่าง PSR ภาษาอังกฤษ: Overall status (RAG + เหตุผล), Accomplishments, Next week, Milestones, Risks & Issues, Decisions needed, Hours used vs budget
4. บันทึก `kind=approval, type=psr, room=pmo, project, title="PSR <project> <YYYY-MM-DD>", status=pending`
