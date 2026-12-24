# rukphong-site

แดชบอร์ดส่วนตัว: รายจ่าย งาน โน้ต การลงทุน + LINE Bot

```
LINE ──► Cloudflare Worker (cloudflare-worker/worker.js) ──► Google Apps Script (google-apps-script/Code.gs) ──► Google Sheet
                                                                        ▲
เว็บ / PWA (docs/, GitHub Pages) ─────────────────────────────────────┘
```

- **เว็บ:** https://thostz.github.io/rukphong-site/ (ไฟล์ใน `docs/`)
- **Backend:** `google-apps-script/Code.gs` — วางใน Apps Script แล้ว Deploy เป็น Web app (Execute as: Me, Who has access: Anyone)
  - Script Properties: `SPREADSHEET_ID`, `LINE_TOKEN`, `OS_TOKEN` (รหัส API ต้องตั้ง ไม่งั้นเว็บใช้ไม่ได้ หน้าเว็บจะถามครั้งเดียวต่อเครื่อง), `LINE_OWNER_ID` (บอทรับเฉพาะ LINE user ID นี้), `GEMINI_API_KEY` (ข้อความสั้นใน LINE ใช้กฎในโค้ดก่อน เรียก Gemini เฉพาะที่ไม่รู้จัก เพิ่มคำได้ที่ `QUICK_WORDS`)
  - ปุ่มสแกนสลิปบนเว็บ: อ่าน QR + OCR ในเครื่อง (`docs/slip-reader.js`) ไม่ใช้ API แล้วเติมฟอร์มให้ตรวจก่อน Save
  - สลิปที่ส่งทาง LINE: ใช้ OCR ของ Drive (ฟรี มีจำกัดจำนวนครั้ง) ไม่ใช้ Gemini: Services → เพิ่ม **Drive API v2** (ชื่อ `Drive`) แล้วกด Run `getSS` หนึ่งครั้งเพื่ออนุญาต **ก่อน** Deploy
  - แก้โค้ดแล้วต้อง Deploy → Manage deployments → Edit → **New version** (URL เดิมไม่เปลี่ยน)
- **URL ของ Apps Script:** ตั้งใน `docs/config.js` (`GS_URL`)
- **LINE:** Webhook URL ชี้ไปที่ Cloudflare Worker (ตั้ง `GS_URL` ใน Worker) หรือชี้ตรงไป Apps Script
- **เมนู LINE (ไม่บังคับ):** `python setup_rich_menu.py` (ดู `.env.example`)

## Mega Project (`docs/os.html` + `local/`)
ระบบบริหารงานส่วนตัว PM/Consultant ต่อยอด Consultant Office: Lobby (Morning Brief, สั่งงานเลขา), Approval Queue, PMO รายโปรเจกต์ และห้อง Functional / Technical / Training & Docs / Pre-sales / Career / Personal
- ข้อมูล: ชีต `OS-ข้อมูล` ผ่าน action `osrecords`, `saveOsRecord`, `saveOsBatch`, `deleteOsRecord`, `osAssist` ใน `Code.gs`
- ใช้ `OS_TOKEN` ตัวเดียวกับ API ทั้งหมด ; Trigger ใหม่ (ไม่บังคับ): `osDailyBrief` รายวัน
- งานที่ต้องใช้ Claude (อ่าน Outlook/Teams ผ่าน Chrome, เลขาแจกงานแผนก) รันบนเครื่องด้วย Claude Code: ดู [`local/README.md`](local/README.md)
