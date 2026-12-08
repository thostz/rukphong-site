---
name: inbox-triage
description: อ่านเมลใหม่ในโฟลเดอร์ In-Laptop ของ Outlook web แล้วจัดเป็นงานในระบบ (inbox, raid, followup, milestone, opp ฯลฯ) โดยไม่แตะเมล
---

# /inbox-triage

1. `python os_api.py list --kind project` (รายชื่อโปรเจกต์) และ `python os_api.py list --kind inbox` (กันซ้ำ: เทียบหัวข้อ+ผู้ส่ง)
2. Chrome → https://outlook.office.com/mail/ → โฟลเดอร์ **In-Laptop** อ่านเมลตั้งแต่รอบที่แล้ว (ถ้าไม่รู้ ใช้ 24 ชม.) สูงสุด 40 ฉบับ
   อ่านแค่ที่จำเป็น ห้ามลบ ย้าย ติดธง หรือ mark-as-read ถ้าเปิดแล้วเมลถูก mark-as-read เอง ให้ mark-as-unread คืน
3. ทุกฉบับที่สำคัญ: บันทึก `kind=inbox, room=lobby, type=ต้องตอบ|รอคนอื่น|FYI, title=<subject>, owner=<ผู้ส่ง>, project=<ถ้าจับได้>, detail=<สรุป 1-3 บรรทัด>`
4. แยกงานจากเนื้อเมล (ถ้ามีจริง): risk/issue/decision → raid, คำขอให้ใครทำ → followup, วันสำคัญ → milestone, RFP/โอกาสขาย → opp (room presales), case support → case (room func), defect → defect
5. ถ้าต้องตอบและตอบได้ชัด ร่างคำตอบเป็น `kind=approval, type=email, status=pending, owner=<อีเมลผู้รับ>, title=RE: <subject>`
6. บันทึกเป็น batch ครั้งเดียว ตรวจผล ok แล้วตอบสั้นๆ ว่าอ่านกี่ฉบับ สร้างอะไรกี่รายการ
