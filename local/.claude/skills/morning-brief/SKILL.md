---
name: morning-brief
description: สรุป Morning Brief ประจำวันจากระบบ + Outlook (ปฏิทินและเมลใหม่) แล้วบันทึกให้หน้า Lobby
---

# /morning-brief

1. `python os_api.py list --open` และ `python os_api.py list --kind approval --status pending` และ `python os_api.py office-tasks`
2. ถ้ามี Chrome: เปิด https://outlook.office.com/calendar/ ดูนัดวันนี้ (เวลา, หัวข้อ, โปรเจกต์ที่เดาได้จากหัวข้อ)
   และโฟลเดอร์ In-Laptop ดูเมลที่ยังไม่อ่านตั้งแต่เมื่อวาน (แค่หัวข้อ/ผู้ส่ง ไม่ mark-as-read) ถ้าเปิดไม่ได้ ให้ข้ามและเขียนว่าไม่ได้ดู Outlook
3. เขียน brief ภาษาไทย กระชับ หัวข้อ: นัดวันนี้ / เกินกำหนด-ครบวันนี้ / 7 วันข้างหน้า / Risk-Issue สูง / รออนุมัติ (จำนวน+หัวข้อ) / เมลใหม่ที่ต้องสนใจ / 3 อย่างที่ควรทำก่อน
4. `python os_api.py save '{"kind":"brief","room":"lobby","type":"daily","title":"Morning Brief YYYY-MM-DD","detail":"...","status":"done"}'`
5. ตรวจว่าบันทึกสำเร็จ (ได้ id) ตอบสั้นๆ
