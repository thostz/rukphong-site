---
name: process-captures
description: แปลงรายการ Quick Capture ที่ผู้ใช้จดไว้บนเว็บ ให้เป็นงานในห้องที่ถูก
---

# /process-captures

1. `python os_api.py list --kind capture --open`
2. ทุกรายการ: ตัดสินว่าเป็น kind อะไร (ดูตารางใน CLAUDE.md) โปรเจกต์ไหน กำหนดเมื่อไหร่ ถ้าไม่ชัดให้คงเป็น capture และเติม result ว่าต้องถามอะไร
3. บันทึกรายการใหม่ (batch) แล้ว `update` capture เดิม `{"status":"done","result":"→ <kind> <title>"}`
4. ตรวจว่า capture ที่แปลงแล้วเป็น done ทั้งหมด
