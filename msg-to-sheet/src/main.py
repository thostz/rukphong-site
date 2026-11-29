"""CLI: paste a message -> Claude Sonnet -> Google Sheet.

Examples
  python src/main.py --type script  --file input.txt
  pbpaste | python src/main.py --type worklog
  python src/main.py --type script --file input.txt --dry-run   # no Sheet, just print rows
"""

import argparse
import os
import sys

from dotenv import load_dotenv

from schemas import SCHEMAS
from sheets import create_sheet
from transform import transform


def main():
    p = argparse.ArgumentParser(description="Message -> Sonnet -> Google Sheet")
    p.add_argument("--type", choices=SCHEMAS.keys(), required=True, help="script = บทละคร, worklog = บันทึกงาน")
    p.add_argument("--file", help="ไฟล์ข้อความ (ถ้าไม่ใส่จะอ่านจาก stdin)")
    p.add_argument("--title", help="ชื่อชีต (ถ้าไม่ใส่ใช้ชื่อที่โมเดลตั้งให้)")
    p.add_argument("--dry-run", action="store_true", help="แปลงอย่างเดียว ไม่สร้างชีต")
    args = p.parse_args()

    load_dotenv()
    model = os.getenv("MODEL", "claude-sonnet-5-5")
    max_tokens = int(os.getenv("MAX_OUTPUT_TOKENS", "4096"))

    if args.file:
        with open(args.file, encoding="utf-8") as f:
            text = f.read()
    else:
        text = sys.stdin.read()
    text = text.strip()
    if not text:
        sys.exit("ไม่มีข้อความนำเข้า")

    spec = SCHEMAS[args.type]
    title, rows, usage = transform(text, args.type, model, max_tokens)
    print(f"แปลงแล้ว: {len(rows)} แถว | tokens เข้า {usage.input_tokens} / ออก {usage.output_tokens}")

    headers = [h for _, h in spec["columns"]]
    if args.dry_run:
        print(" | ".join(headers))
        for r in rows:
            print(" | ".join(r))
        return

    creds = os.getenv("GOOGLE_SERVICE_ACCOUNT_FILE")
    if not creds:
        sys.exit("ตั้ง GOOGLE_SERVICE_ACCOUNT_FILE ใน .env ก่อน (หรือใช้ --dry-run)")
    url = create_sheet(
        f"{spec['label']} - {args.title or title}",
        headers,
        rows,
        creds,
        folder_id=os.getenv("DRIVE_FOLDER_ID") or None,
        share_email=os.getenv("SHARE_EMAIL") or None,
    )
    print("สร้างชีตแล้ว:", url)


if __name__ == "__main__":
    main()
