
import json
from pathlib import Path

json_file = Path("chat1.json")
md_file = Path("Copilot_Conversation.md")

with json_file.open("r", encoding="utf-8") as f:
    data = json.load(f)

lines = ["# GitHub Copilot Conversation\n"]

def extract(obj):
    if isinstance(obj, dict):
        for key, value in obj.items():
            if key.lower() in ("role", "author"):
                if isinstance(value, str):
                    lines.append(f"\n## {value}\n")
            elif key.lower() in ("text", "content", "message"):
                if isinstance(value, str) and value.strip():
                    lines.append(value.strip() + "\n")
                else:
                    extract(value)
            elif isinstance(value, (dict, list)):
                extract(value)
    elif isinstance(obj, list):
        for item in obj:
            extract(item)

extract(data)

md_file.write_text("\n".join(lines), encoding="utf-8")
print(f"Created: {md_file}")



