#!/usr/bin/env python3
"""ينقل ما نشره المالك من لوحة الإدارة إلى ملفات الريبو.

    يُحفظ ناتج https://fiqhpedia.pages.dev/api/live في ملف، ثم:
    python3 tools/bake_edits.py live.json

كل تعديل يُدمج حقلاً حقلاً مع ما في الريبو: ما غيّره طرف واحد يُؤخذ، وما غيّره
الاثنان يبقى فيه نصّ الريبو ويُطبع ليراجَع، ولا يُسجَّل التعديل منقولاً حتى يُحسم
(--mine يأخذ كلام المالك). والمنقول يُسجَّل وقته في data/baked.json، فيعرف الموقع
أن نسخته المبنيّة أحدث من المحفوظ في القاعدة.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SHARED = {"theology": ("core.json", "theology"), "glossary": ("core.json", "glossary"), "quiz": ("quiz.json", "questions")}
MISSING = object()


def merge(base, mine, theirs, path=""):
    if mine == theirs or mine == base:
        return theirs, []
    if theirs == base:
        return mine, []
    if all(isinstance(x, dict) for x in (base, mine, theirs)):
        out, clashes = {}, []
        for k in list(theirs) + [k for k in mine if k not in theirs]:
            v, c = merge(base.get(k, MISSING), mine.get(k, MISSING), theirs.get(k, MISSING), f"{path}.{k}")
            clashes += c
            if v is not MISSING:
                out[k] = v
        return out, clashes
    if all(isinstance(x, list) for x in (base, mine, theirs)) and len(base) == len(mine) == len(theirs):
        parts = [merge(*x, f"{path}[{n}]") for n, x in enumerate(zip(base, mine, theirs))]
        return [p[0] for p in parts], [c for p in parts for c in p[1]]
    return (mine if "--mine" in sys.argv else theirs), ([] if "--mine" in sys.argv else [path])


def read(p):
    return json.loads(p.read_text(encoding="utf-8"))


def write(p, data, like=True):
    nl = "\n" if not p.exists() or p.read_text(encoding="utf-8").endswith("\n") else ""
    p.write_text(json.dumps(data, ensure_ascii=False, indent=2) + nl, encoding="utf-8")


def main():
    rows = read(Path(sys.argv[1]))["rows"]
    baked_path = ROOT / "data" / "baked.json"
    baked = read(baked_path)
    stuck = 0
    for r in sorted(rows, key=lambda r: r["saved"]):
        key = r["key"]
        if baked.get(key, "") >= r["saved"]:
            continue
        kind = key.split("-")[0]
        if kind in SHARED:
            name, field = SHARED[kind]
            path = ROOT / "data" / "content" / name
            whole = read(path)
            at = next((n for n, x in enumerate(whole[field]) if f"{kind}-{x['id']}" == key), None)
            if at is None:
                print(f"✗ {key}: ليست في الريبو"); stuck += 1; continue
            whole[field][at], clashes = merge(r["from"], r["data"], whole[field][at])
            result = whole
        else:
            path = ROOT / "data" / "content" / ("issues" if key[0] == "F" else "articles") / f"{key}.json"
            if r["from"] is None and path.exists() and read(path) != r["data"]:
                print(f"✗ {key}: جديدة من المالك، والرقم مأخوذ في الريبو"); stuck += 1; continue
            result, clashes = merge(r["from"], r["data"], read(path)) if path.exists() else (r["data"], [])
        if clashes:
            print(f"✗ {key}: تغيّر في الجهتين: {'، '.join(clashes)}"); stuck += 1; continue
        write(path, result)
        baked[key] = r["saved"]
        print(f"✓ {key}")
    write(baked_path, dict(sorted(baked.items())))
    return 1 if stuck else 0


if __name__ == "__main__":
    raise SystemExit(main())
