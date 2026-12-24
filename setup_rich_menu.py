"""
สร้าง Rich Menu ภาพด้านล่าง LINE Chat
รัน:  python setup_rich_menu.py
"""
import os
import json
import glob
import requests
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from dotenv import load_dotenv

load_dotenv()

TOKEN = os.environ["LINE_CHANNEL_ACCESS_TOKEN"]
HEADERS_JSON = {"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"}

# ── ขนาดภาพ Rich Menu (2 แถว 4 คอลัมน์ ปุ่มกว้างใช้ span) ─────────────────────────────────────
W, H = 2500, 843
COLS, ROWS = 4, 2
CW, CH = W // COLS, H // ROWS  # 625 x 421

WEB_URL = "https://thostz.github.io/rukphong-site/"
# อ่านสลิปในมือถือ ไม่ใช้ API — openExternalBrowser=1 ให้ LINE เปิดในเบราว์เซอร์หลัก (ใส่รหัส API ครั้งเดียว)
SCAN_URL = WEB_URL + "expense.html?openExternalBrowser=1#slipBtn"

# ทุกปุ่มต้องเป็นข้อความที่บอท Apps Script (google-apps-script/Code.gs → buildReply) ตอบได้
# การบันทึกต้องพิมพ์ครบในบรรทัดเดียว (เช่น "จ่าย 150 อาหาร") จึงให้ปุ่ม "คำสั่ง" แสดงวิธีพิมพ์
ITEMS = [
    {"icon": "scan",         "label": "สแกนสลิป",        "action": {"type": "uri", "uri": SCAN_URL},                   "color": "#0891B2", "span": 2},
    {"icon": "money",        "label": "รายจ่ายวันนี้",   "action": {"type": "message", "text": "ดูรายจ่าย"},            "color": "#0D9488"},
    {"icon": "chart",        "label": "รายจ่ายเดือนนี้", "action": {"type": "message", "text": "ดูรายจ่าย เดือนนี้"},   "color": "#EA580C"},
    {"icon": "list_work",    "label": "งานค้าง",         "action": {"type": "message", "text": "ดูงาน"},                "color": "#2563EB"},
    {"icon": "list_expense", "label": "โน้ตล่าสุด",      "action": {"type": "message", "text": "ดูโน้ต"},               "color": "#7C3AED"},
    {"icon": "globe",        "label": "เปิดแดชบอร์ด",    "action": {"type": "uri", "uri": WEB_URL},                    "color": "#DB2777"},
    {"icon": "help",         "label": "คำสั่ง/วิธีบันทึก", "action": {"type": "message", "text": "help"},             "color": "#475569"},
]


def layout():
    """ตำแหน่งปุ่ม (x, y, กว้าง, สูง) เรียงซ้ายไปขวา บนลงล่าง — ใช้ทั้งวาดภาพและพื้นที่กด"""
    cells, slot = [], 0
    for item in ITEMS:
        span = item.get("span", 1)
        cells.append((slot % COLS * CW, slot // COLS * CH, CW * span, CH))
        slot += span
    assert slot == COLS * ROWS, "จำนวนช่องไม่พอดีกับเมนู"
    return cells


SS = 2  # วาดใหญ่ 2 เท่าแล้วย่อลง เพื่อให้ขอบเรียบ
BG, CARD, TEXT = "#EEF1F6", "#FFFFFF", "#1E293B"


def find_thai_font(size: int) -> ImageFont.FreeTypeFont:
    candidates = [  # (ไฟล์, index ของน้ำหนักตัวหนาใน .ttc)
        ("/System/Library/Fonts/Supplemental/SukhumvitSet.ttc", 4),
        ("/System/Library/Fonts/Supplemental/Thonburi.ttc", 1),
        ("/System/Library/Fonts/Thonburi.ttc", 1),
        ("C:/Windows/Fonts/LeelawUI.ttf", 0),
        ("C:/Windows/Fonts/leelawdb.ttf", 0),
        ("C:/Windows/Fonts/tahomabd.ttf", 0),
    ]
    for path, index in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size, index=index)
    raise RuntimeError("ไม่พบฟอนต์ภาษาไทย — เพิ่ม path ฟอนต์ใน find_thai_font()")


def draw_icon(d: ImageDraw.ImageDraw, kind: str, cx: int, cy: int, u: float):
    """ไอคอนเส้นสีขาวบนตาราง 24x24 (u = ขนาด 1 หน่วย)"""
    w = round(2 * u)

    def pt(x, y):
        return (cx + (x - 12) * u, cy + (y - 12) * u)

    def line(*points):
        xy = [pt(*p) for p in points]
        d.line(xy, fill="white", width=w, joint="curve")
        for x, y in (xy[0], xy[-1]):  # ปลายเส้นมน
            d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill="white")

    def box(x0, y0, x1, y1, r):
        d.rounded_rectangle([pt(x0, y0), pt(x1, y1)], radius=r * u, outline="white", width=w)

    def circle(x, y, r, fill=False):
        xy = [pt(x - r, y - r), pt(x + r, y + r)]
        if fill:
            d.ellipse(xy, fill="white")
        else:
            d.ellipse(xy, outline="white", width=w)

    if kind == "money":  # กระเป๋าเงิน
        box(3, 6, 21, 20, 3)
        line((5, 6), (16, 3), (17, 6))
        circle(16.5, 13, 1.4, fill=True)
    elif kind == "chart":  # กราฟแท่ง
        line((4, 20), (20, 20))
        line((7, 16), (7, 11))
        line((12, 16), (12, 5))
        line((17, 16), (17, 8))
    elif kind == "list_work":  # เช็กลิสต์
        for y in (6, 12, 18):
            line((3, y), (4.8, y + 1.6), (8, y - 1.8))
            line((12, y), (21, y))
    elif kind == "list_expense":  # โน้ต
        box(5, 3, 19, 21, 2.5)
        for y, x1 in ((8, 15), (12, 15), (16, 12)):
            line((9, y), (x1, y))
    elif kind == "globe":  # แดชบอร์ด
        for x0, y0, x1, y1 in ((3, 3, 11, 13), (13, 3, 21, 9), (13, 11, 21, 21), (3, 15, 11, 21)):
            box(x0, y0, x1, y1, 1.8)
    elif kind == "scan":  # กรอบสแกน
        for x, y, sx, sy in ((3, 3, 1, 1), (21, 3, -1, 1), (3, 21, 1, -1), (21, 21, -1, -1)):
            line((x, y + 5 * sy), (x, y), (x + 5 * sx, y))
        line((7, 12), (17, 12))
    elif kind == "help":
        circle(12, 12, 10)
        d.arc([pt(8.5, 6), pt(15.5, 13)], start=180, end=45, fill="white", width=w)
        line((14.6, 11.8), (12, 13.6), (12, 14.4))
        circle(12, 17.6, 1.3, fill=True)


def make_image(out_path: str = "rich_menu.png"):
    img = Image.new("RGB", (W * SS, H * SS), BG)
    pad, radius = 14 * SS, 52 * SS
    cards = [[x * SS + pad, y * SS + pad, (x + w) * SS - pad, (y + h) * SS - pad] for x, y, w, h in layout()]

    # เงานุ่มใต้การ์ด
    shadow = Image.new("L", img.size, 0)
    sd = ImageDraw.Draw(shadow)
    for x0, y0, x1, y1 in cards:
        sd.rounded_rectangle([x0, y0 + 8 * SS, x1, y1 + 8 * SS], radius=radius, fill=45)
    img.paste("#64748B", mask=shadow.filter(ImageFilter.GaussianBlur(12 * SS)))

    draw = ImageDraw.Draw(img)
    font = find_thai_font(70 * SS)
    badge = 196 * SS

    for item, (x0, y0, x1, y1) in zip(ITEMS, cards):
        draw.rounded_rectangle([x0, y0, x1, y1], radius=radius, fill=CARD)
        cx = (x0 + x1) // 2
        by = y0 + 46 * SS
        draw.rounded_rectangle([cx - badge // 2, by, cx + badge // 2, by + badge],
                               radius=60 * SS, fill=item["color"])
        draw_icon(draw, item["icon"], cx, by + badge // 2, badge * 0.6 / 24)
        draw.text((cx, y0 + 318 * SS), item["label"], font=font, fill=TEXT, anchor="mm")

    img.resize((W, H), Image.LANCZOS).save(out_path, "PNG", optimize=True)
    print(f"OK image saved: {out_path}")
    return out_path


def delete_old_menus():
    res = requests.get("https://api.line.me/v2/bot/richmenu/list", headers={"Authorization": f"Bearer {TOKEN}"})
    menus = res.json().get("richmenus", [])
    for m in menus:
        requests.delete(f"https://api.line.me/v2/bot/richmenu/{m['richMenuId']}",
                        headers={"Authorization": f"Bearer {TOKEN}"})
    if menus:
        print(f"🗑️  ลบ rich menu เดิม {len(menus)} รายการ")


def create_menu() -> str:
    areas = []
    for item, (x, y, w, h) in zip(ITEMS, layout()):
        areas.append({
            "bounds": {"x": x, "y": y, "width": w, "height": h},
            "action": item["action"],
        })

    body = {
        "size": {"width": W, "height": H},
        "selected": True,
        "name": "Main Menu",
        "chatBarText": "เมนู 📋",
        "areas": areas,
    }
    res = requests.post(
        "https://api.line.me/v2/bot/richmenu",
        headers=HEADERS_JSON,
        data=json.dumps(body),
    )
    if res.status_code != 200:
        raise RuntimeError(f"Create menu failed: {res.text}")
    menu_id = res.json()["richMenuId"]
    print(f"✅ สร้าง Rich Menu: {menu_id}")
    return menu_id


def upload_image(menu_id: str, img_path: str):
    with open(img_path, "rb") as f:
        res = requests.post(
            f"https://api-data.line.me/v2/bot/richmenu/{menu_id}/content",
            headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "image/png"},
            data=f.read(),
        )
    if res.status_code != 200:
        raise RuntimeError(f"Upload image failed: {res.text}")
    print("✅ อัปโหลดภาพสำเร็จ")


def set_default(menu_id: str):
    res = requests.post(
        f"https://api.line.me/v2/bot/user/all/richmenu/{menu_id}",
        headers={"Authorization": f"Bearer {TOKEN}"},
    )
    if res.status_code != 200:
        raise RuntimeError(f"Set default failed: {res.text}")
    print("✅ ตั้งเป็น Default Rich Menu สำเร็จ")


if __name__ == "__main__":
    print("🚀 เริ่ม setup Rich Menu...\n")
    delete_old_menus()
    img_path = make_image()
    menu_id = create_menu()
    upload_image(menu_id, img_path)
    set_default(menu_id)
    print("\n🎉 Rich Menu พร้อมใช้งานแล้ว! เปิด LINE แล้วดูเมนูด้านล่างได้เลย")
