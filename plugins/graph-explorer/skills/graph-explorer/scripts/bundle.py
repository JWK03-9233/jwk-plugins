#!/usr/bin/env python3
"""Audit data/ and embed it into the project's index.html. Run after every change to data/.

usage:
  bundle.py <project_dir>                      audit, then update <project_dir>/index.html
  bundle.py <project_dir> <out.html>           same, and also write a copy to send under that name
  bundle.py --extract <page.html> <new_dir>    rebuild a project (index.html + data/) from a finished page;
                                               the page itself is only read
  bundle.py --upgrade <project_dir>            swap in the skill's current template, then do the first form;
                                               the old page is kept as index.before-upgrade.html

data/*.json is the source; index.html carries a copy, so that one file works
anywhere. If the audit finds errors nothing is written and the old page stays.
"""
import html as H, json, re, sys
sys.dont_write_bytecode = True
from pathlib import Path

from common import check_manifest, parse, read_json, setup, write_text

BLOCK = re.compile(r'(<script type="application/json" id="inline-data">)(.*?)(</script>)', re.S)
VERSION = re.compile(r"graph-explorer template v(\d+)")
TEMPLATE = Path(__file__).resolve().parent.parent / "assets" / "template" / "index.html"
TITLE = re.compile(r"<title>.*?</title>", re.S)


def read_data(root):
    man = read_json(root / "data" / "graphs.json")
    return {"manifest": man, "graphs": {
        g["id"]: read_json(root / "data" / (g.get("file") or f"{g['id']}.json")) for g in man["graphs"]}}


def embedded(page):
    """The data a page carries, or None. Raises ValueError if it is damaged."""
    m = BLOCK.search(page)
    return parse(m.group(2)) if m and m.group(2).strip() else None


def version(page):
    m = VERSION.search(page)
    return int(m.group(1)) if m else 1


def changes(old, new):
    """What this run changes for the reader, so an edit to one tab can be seen to touch only that tab."""
    a, b = (old or {}).get("graphs", {}), new["graphs"]
    for word, ids in (("added", [i for i in b if i not in a]), ("changed", [i for i in b if i in a and a[i] != b[i]]),
                      ("removed", [i for i in a if i not in b]), ("unchanged", [i for i in b if i in a and a[i] == b[i]])):
        if ids:
            print(f"tabs {word}: {', '.join(ids)}")
    if old and old.get("manifest") != new["manifest"]:
        print("tab list, tab names or page title changed")


def embed(page, data):
    blob = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")).replace("<", "\\u003c")
    page = BLOCK.sub(lambda m: m.group(1) + blob + m.group(3), page, count=1)
    title = H.escape(str(data["manifest"].get("title") or "Graph explorer"))
    return TITLE.sub(lambda m: f"<title>{title}</title>", page, count=1)


def extract(src, root):
    page = Path(src).read_text(encoding="utf-8")
    data = embedded(page)
    if not data:
        sys.exit(f"{src} carries no embedded graphs")
    errs = check_manifest(data.get("manifest"))
    if errs:
        sys.exit("\n".join(errs))
    d = root / "data"
    if (d / "graphs.json").exists() or (root / "index.html").exists():
        sys.exit(f"{root} already holds a page; extract into a new folder")
    d.mkdir(parents=True, exist_ok=True)
    for g in data["manifest"]["graphs"]:
        write_text(d / (g.get("file") or f"{g['id']}.json"),
                   json.dumps(data["graphs"][g["id"]], ensure_ascii=False, indent=1))
    write_text(d / "graphs.json", json.dumps(data["manifest"], ensure_ascii=False, indent=1))
    write_text(root / "index.html", page)
    print(f"extracted {len(data['graphs'])} graphs to {root}")
    if version(page) < version(TEMPLATE.read_text(encoding="utf-8")):
        print(f"this page uses an older template: run bundle.py --upgrade {root} before adding scenarios")
    for g in data["manifest"]["graphs"]:
        print(f"  {g.get('title') or g['id']}: data/{g.get('file') or g['id'] + '.json'}")


def main():
    setup()
    a = sys.argv[1:]
    try:
        if len(a) == 3 and a[0] == "--extract":
            return extract(a[1], Path(a[2]))
        upgrade = len(a) == 2 and a[0] == "--upgrade"
        if upgrade:
            a = a[1:]
        if len(a) not in (1, 2) or a[0].startswith("-"):
            sys.exit(__doc__)
        import audit
        root = Path(a[0])
        page = (root / "index.html").read_text(encoding="utf-8")
        try:
            old = embedded(page)
        except ValueError:
            old = None
        if upgrade:
            before, page = page, TEMPLATE.read_text(encoding="utf-8")
        rep = audit.audit_project(root, embedded=False, page=page)
        audit.show(rep)
        if any(r["errors"] for r in rep):
            sys.exit("nothing written: fix the errors above, then run this again")
        data = read_data(root)
        if upgrade:
            write_text(root / "index.before-upgrade.html", before)
        page = embed(page, data)
        for out in [root / "index.html"] + [Path(x) for x in a[1:]]:
            out.parent.mkdir(parents=True, exist_ok=True)
            write_text(out, page)
            print(f"embedded {len(data['graphs'])} graphs in {out} ({len(page.encode()) // 1024} KB)")
        changes(old, data)
    except (OSError, ValueError) as x:
        sys.exit(f"error: {x}")


if __name__ == "__main__":
    main()
