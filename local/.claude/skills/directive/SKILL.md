---
name: directive
description: เลขา (Chief of Staff): รับคำสั่งระดับ vision/mission จากผู้ใช้ แตกงานให้แผนก (subagents) ทำแบบขนาน แล้วรวมผลเป็นรายงานเดียว ใช้เมื่อมี directive ใหม่บนเว็บ หรือผู้ใช้พิมพ์คำสั่งตามหลัง /directive
---

# /directive — เลขาสั่งงานแผนกและรวมผล

คำสั่งจากผู้ใช้: $ARGUMENTS

1. หา directive ที่ต้องทำ
   - ถ้ามีข้อความด้านบน: สร้าง directive ใหม่ก่อน `python os_api.py save '{"kind":"directive","room":"lobby","type":"mission","title":"<ข้อความ>","status":"new"}'`
   - แล้ว `python os_api.py list --kind directive` เอาตัวที่ status = new หรือ working (ทำทีละตัว เก่าสุดก่อน, ไม่เกิน 3 ตัวต่อรอบ)
   - ไม่มีเลย → จบ (ไม่ต้องสร้างอะไร)
2. ดูบริบท: `python os_api.py list --open` (เฉพาะโปรเจกต์ใน directive ถ้าระบุ) และ `python os_api.py list --kind dtask` ของ directive นี้
3. วางแผน (ถ้ายังไม่มี dtask): แตกเป็น 1-6 งาน เฉพาะแผนกที่เกี่ยวจริง แต่ละงานบอกชัดว่าต้องส่งผลอะไรกลับ
   บันทึกเป็น batch: `{"kind":"dtask","room":"<pmo|func|tech|train|presales|career|personal>","project":"...","type":"<id directive>","title":"...","detail":"<คำสั่งงาน>","owner":"<ชื่อแผนก>","status":"todo"}`
   แล้ว `update` directive: `{"status":"working","result":"แผนของเลขา: <สรุปความเข้าใจ 1-2 ประโยค>"}`
4. สั่งงานแผนก: ใช้ Agent tool เรียก subagent ตามแผนก (pmo, functional, technical, training-docs, presales, career, personal)
   **ทุกงานในข้อ 3 เรียกพร้อมกันในข้อความเดียว** ส่งให้แต่ละแผนก: คำสั่งผู้ใช้, งานของแผนก, id ของ dtask, ข้อมูลที่เกี่ยวข้องจากข้อ 2
   ถ้าแผนกต้องใช้ข้อมูลจาก Outlook/Teams เลขาเป็นคนเปิด Chrome หาเองแล้วส่งต่อ (subagent ไม่ใช้ browser)
5. รับผล: `update` dtask แต่ละตัว `{"status":"done","result":"<ผลงานแผนก>"}` ถ้าแผนกเสนอรายการงาน (followup, raid, milestone ฯลฯ) ให้บันทึกเข้าห้องนั้นด้วย
   สิ่งที่ต้องส่งออกไปหาคนอื่น → `kind=approval, status=pending` เท่านั้น
6. รวมผล: `update` directive `{"status":"done","result":"<รายงาน>"}` รายงานมี
   1) สรุปผู้บริหาร 3-5 บรรทัด 2) ผลจากแต่ละแผนก (สั้น) 3) จุดที่แผนกขัดกันหรือยังขาด 4) สิ่งที่ต้องให้ผู้ใช้ตัดสินใจ 5) ขั้นต่อไปพร้อมผู้รับผิดชอบ
7. ตรวจ: `list --kind dtask` ของ directive ต้องเป็น done ทั้งหมด และ directive มี result แล้วจึงจบ ตอบสั้นๆ ว่าทำ directive ไหน กี่แผนก
