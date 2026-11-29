"""Output formats. Each format = Google Sheet columns + the instruction sent to Sonnet.

Add a new format by adding one entry to SCHEMAS (key, Thai header) pairs.
"""

SCHEMAS = {
    "script": {
        "label": "บทละคร",
        # one row = one line of dialogue or one stage direction
        "columns": [
            ("scene", "ฉาก"),
            ("location_time", "สถานที่/เวลา"),
            ("character", "ตัวละคร"),
            ("dialogue", "บทพูด"),
            ("action", "การกระทำ/ทิศทาง"),
            ("note", "หมายเหตุ"),
        ],
        "instruction": (
            "แปลงข้อความที่ผู้ใช้ส่งมาเป็นบทละครแบบตาราง "
            "1 แถว = 1 บทพูด หรือ 1 การกระทำ/ทิศทางเวที เรียงตามลำดับเดิม "
            "ห้ามแต่งเนื้อหาเพิ่ม ห้ามตัดเนื้อหาออก ถ้าไม่มีข้อมูลในช่องใดให้ใส่สตริงว่าง "
            "ใช้ภาษาเดียวกับต้นฉบับ แล้วเรียก tool save_rows เพื่อส่งผลลัพธ์"
        ),
    },
    "worklog": {
        "label": "บันทึกงาน",
        # one row = one task / activity
        "columns": [
            ("date", "วันที่"),
            ("project", "โปรเจกต์"),
            ("task", "งานที่ทำ"),
            ("result", "ผลลัพธ์"),
            ("status", "สถานะ"),
            ("owner", "ผู้รับผิดชอบ"),
            ("hours", "ชั่วโมง"),
            ("note", "หมายเหตุ"),
        ],
        "instruction": (
            "แปลงข้อความที่ผู้ใช้ส่งมาเป็นบันทึกงานแบบตาราง "
            "1 แถว = 1 งาน เรียงตามลำดับเดิม "
            "ห้ามแต่งข้อมูลที่ไม่มีในต้นฉบับ (เช่น วันที่ ชั่วโมง ผู้รับผิดชอบ) "
            "ถ้าไม่มีข้อมูลในช่องใดให้ใส่สตริงว่าง "
            "ใช้ภาษาเดียวกับต้นฉบับ แล้วเรียก tool save_rows เพื่อส่งผลลัพธ์"
        ),
    },
}
