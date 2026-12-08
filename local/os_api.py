#!/usr/bin/env python3
"""os_api.py — อ่าน/เขียนข้อมูล Mega Project (ชีต OS-ข้อมูล) ผ่าน Apps Script

ใช้โดย Claude Code บนเครื่อง (โฟลเดอร์ local/) ไม่ต้องติดตั้งแพ็กเกจเพิ่ม (Python 3.8+)

  python os_api.py list [--kind raid,followup] [--room pmo] [--project NAME] [--open] [--status S]
  python os_api.py get ID
  python os_api.py save '{"kind":"raid","room":"pmo","title":"..."}'      # 1 รายการ หรือ [ ... ] หลายรายการ
  python os_api.py save -                                                 # อ่าน JSON จาก stdin
  python os_api.py update ID '{"status":"done","result":"..."}'           # แก้บางช่อง (รวมกับของเดิม)
  python os_api.py delete ID
  python os_api.py office-tasks | office-logs
  python os_api.py add-log --project NAME --hours 2 --detail "..." [--room pmo] [--date YYYY-MM-DD]
  python os_api.py config                                                 # SEND_MODE, SANDBOX_DIR (ไม่แสดง token)

ค่าตั้ง (local/.env หรือ environment):
  OS_GS_URL   URL ของ Apps Script (ถ้าไม่ตั้ง อ่านจาก ../docs/config.js)
  OS_TOKEN    ค่าเดียวกับ Script Property OS_TOKEN (ถ้าตั้งไว้)
ทุกรายการที่บันทึกจากที่นี่จะมี source = "claude" ถ้าไม่ได้ระบุ
"""
import json
import os
import re
import sys
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
CLOSED = {"done", "closed", "paid", "passed", "won", "lost", "live", "signed-off", "reimbursed", "validated", "sent",
          "published", "final", "approved", "rejected", "revoked", "inactive", "agreed", "expired"}


def load_env():
    path = os.path.join(HERE, ".env")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if line and not line.startswith("#") and "=" in line:
                    k, v = line.split("=", 1)
                    os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def gs_url():
    url = os.environ.get("OS_GS_URL", "").strip()
    if url:
        return url
    cfg = os.path.join(HERE, "..", "docs", "config.js")
    with open(cfg, encoding="utf-8") as f:
        m = re.search(r"GS_URL\s*=\s*'([^']+)'", f.read())
    if not m or "YOUR_APPS" in m.group(1):
        sys.exit("ไม่พบ GS_URL: ตั้ง OS_GS_URL ใน local/.env")
    return m.group(1)


def call(method, action, params=None, record=None):
    token = os.environ.get("OS_TOKEN", "")
    url = gs_url()
    if method == "GET":
        q = {"action": action}
        q.update({k: v for k, v in (params or {}).items() if v})
        if token:
            q["token"] = token
        req = urllib.request.Request(url + "?" + urllib.parse.urlencode(q))
    else:
        rec = dict(record or {})
        if token:
            rec["token"] = token
        body = json.dumps({"action": action, "record": rec}, ensure_ascii=False).encode("utf-8")
        # Apps Script ตอบ 302 → urllib ตามไปด้วย GET เองเหมือน browser
        req = urllib.request.Request(url, data=body, method="POST", headers={"Content-Type": "text/plain;charset=utf-8"})
    with urllib.request.urlopen(req, timeout=120) as r:
        data = json.loads(r.read().decode("utf-8"))
    if not data.get("ok", False):
        sys.stderr.write("API error: " + str(data.get("error") or data) + "\n")
        print(json.dumps(data, ensure_ascii=False, indent=1))
        sys.exit(2)
    return data


def records(kind="", room=""):
    return call("GET", "osrecords", {"kind": kind, "room": room}).get("data", [])


def with_source(r):
    r = dict(r)
    r.setdefault("source", "claude")
    return r


def out(x):
    print(json.dumps(x, ensure_ascii=False, indent=1))


def opt(args, name, default=""):
    if name in args:
        i = args.index(name)
        if i + 1 < len(args):
            return args[i + 1]
    return default


def main(argv):
    load_env()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    if not argv or argv[0] in ("-h", "--help", "help"):
        print(__doc__)
        return
    cmd, args = argv[0], argv[1:]
    if cmd == "list":
        rows = records(opt(args, "--kind"), opt(args, "--room"))
        proj, status = opt(args, "--project"), opt(args, "--status")
        if proj:
            rows = [r for r in rows if r.get("project") == proj]
        if status:
            rows = [r for r in rows if r.get("status") == status]
        if "--open" in args:
            rows = [r for r in rows if r.get("status") not in CLOSED]
        out(rows)
    elif cmd == "get":
        hit = [r for r in records() if r.get("id") == args[0]]
        out(hit[0] if hit else None)
    elif cmd == "save":
        raw = sys.stdin.read() if (not args or args[0] == "-") else args[0]
        data = json.loads(raw)
        if isinstance(data, list):
            res = {"ok": True, "results": []}
            for i in range(0, len(data), 100):
                part = call("POST", "saveOsBatch", record={"records": [with_source(r) for r in data[i:i + 100]]})
                res["results"] += part.get("results", [])
            out(res)
        else:
            out(call("POST", "saveOsRecord", record=with_source(data)))
    elif cmd == "update":
        hit = [r for r in records() if r.get("id") == args[0]]
        if not hit:
            sys.exit("ไม่พบ id " + args[0])
        rec = hit[0]
        rec.update(json.loads(args[1]))
        rec["source"] = json.loads(args[1]).get("source", "claude")
        out(call("POST", "saveOsRecord", record=rec))
    elif cmd == "delete":
        out(call("POST", "deleteOsRecord", record={"id": args[0]}))
    elif cmd == "config":
        out({"SEND_MODE": os.environ.get("SEND_MODE", "draft"), "SANDBOX_DIR": os.environ.get("SANDBOX_DIR", ""),
             "token_set": bool(os.environ.get("OS_TOKEN")), "gs_url_from": "env" if os.environ.get("OS_GS_URL") else "docs/config.js"})
    elif cmd == "office-tasks":
        out(call("GET", "officetasks").get("data", []))
    elif cmd == "office-logs":
        out(call("GET", "officelogs").get("data", []))
    elif cmd == "add-log":
        out(call("POST", "saveOfficeLog", record={"date": opt(args, "--date"), "project": opt(args, "--project"),
                                                   "room": opt(args, "--room", "pmo"), "hours": opt(args, "--hours", "0"),
                                                   "detail": opt(args, "--detail")}))
    else:
        sys.exit("ไม่รู้จักคำสั่ง: " + cmd + " (ดู python os_api.py help)")


if __name__ == "__main__":
    main(sys.argv[1:])
