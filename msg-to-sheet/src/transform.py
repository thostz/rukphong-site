"""Message -> structured rows, using ONE Claude call with a forced tool (structured output)."""

import anthropic

from schemas import SCHEMAS


def build_tool(kind):
    keys = [k for k, _ in SCHEMAS[kind]["columns"]]
    return {
        "name": "save_rows",
        "description": "บันทึกผลลัพธ์เป็นชื่อเรื่องและแถวของตาราง",
        "input_schema": {
            "type": "object",
            "properties": {
                "title": {"type": "string", "description": "ชื่อเรื่องสั้นๆ ใช้เป็นชื่อไฟล์"},
                "rows": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {k: {"type": "string"} for k in keys},
                        "required": keys,
                    },
                },
            },
            "required": ["title", "rows"],
        },
    }


def transform(text, kind, model, max_tokens):
    """Return (title, rows_as_lists, usage)."""
    spec = SCHEMAS[kind]
    client = anthropic.Anthropic()  # reads ANTHROPIC_API_KEY
    resp = client.messages.create(
        model=model,
        max_tokens=max_tokens,
        system=spec["instruction"],
        tools=[build_tool(kind)],
        tool_choice={"type": "tool", "name": "save_rows"},
        messages=[{"role": "user", "content": text}],
    )
    if resp.stop_reason == "max_tokens":
        raise RuntimeError(
            "ผลลัพธ์ถูกตัดเพราะชน MAX_OUTPUT_TOKENS — เพิ่มค่าใน .env หรือแบ่งข้อความเป็นช่วงสั้นลง"
        )
    data = next((b.input for b in resp.content if b.type == "tool_use"), None)
    if data is None:
        raise RuntimeError("โมเดลไม่ได้ส่งผลลัพธ์กลับมาในรูปแบบ tool")

    keys = [k for k, _ in spec["columns"]]
    rows = [[str(r.get(k, "")) for k in keys] for r in data.get("rows", [])]
    return data.get("title", spec["label"]), rows, resp.usage
