---
name: sync-projects
description: ดึงรายชื่อโปรเจกต์จากโฟลเดอร์ Sandbox บนเครื่องเข้า Project Registry
---

# /sync-projects

1. `python os_api.py config` ดู `SANDBOX_DIR` แล้ว list โฟลเดอร์ย่อยระดับแรก (หนึ่งโฟลเดอร์ = หนึ่งโปรเจกต์) ไม่ต้องอ่านไฟล์ข้างใน เว้นแต่ผู้ใช้สั่ง
2. `python os_api.py list --kind project` ชื่อที่ยังไม่มี → สร้าง `{"kind":"project","room":"pmo","title":"<ชื่อโฟลเดอร์>","project":"<ชื่อโฟลเดอร์>","status":"active"}`
3. โปรเจกต์ที่มีในระบบแต่ไม่มีโฟลเดอร์แล้ว: ไม่ลบ แค่รายงาน
4. ตอบรายการที่เพิ่ม
