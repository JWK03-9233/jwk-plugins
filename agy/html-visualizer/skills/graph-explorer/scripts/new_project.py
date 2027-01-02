#!/usr/bin/env python3
"""Scaffold a graph-explorer project: the fixed template plus a data/ folder.

usage: new_project.py <project_dir> [--title "앱 제목"] [--summary "한 줄"]
                      [--graph id:"탭 제목" ...] [--examples]

Creates
  <project_dir>/index.html          (copied verbatim from assets/template; never edit for content)
  <project_dir>/data/graphs.json    (the tab manifest)
  <project_dir>/data/<id>.json      (one stub per --graph, to be filled by an author)
With --examples, also copies the Transformer and Raft sample graphs as tabs.
Existing files are never overwritten; the script says which it kept.
"""
import argparse, json, shutil, sys
sys.dont_write_bytecode = True
from pathlib import Path

from common import ID_RE, RESERVED, check_manifest, read_json, setup, write_text

SKILL = Path(__file__).resolve().parent.parent


def stub(title):
    return {
        "meta": {"title": title, "summary": "", "start": ""},
        "kinds": {},
        "edgeTypes": {},
        "groups": [],
        "nodes": [],
        "edges": [],
    }


def main():
    setup()
    ap = argparse.ArgumentParser()
    ap.add_argument("project_dir")
    ap.add_argument("--title", default="그래프 탐색기")
    ap.add_argument("--summary", default="")
    ap.add_argument("--graph", action="append", default=[], help='id:"탭 제목"')
    ap.add_argument("--examples", action="store_true")
    a = ap.parse_args()

    specs = []
    if a.examples:
        specs += [("transformer", "Transformer 추론", "transformer.json"), ("raft", "Raft 합의", "raft.json")]
    for g in a.graph:
        gid, _, title = g.partition(":")
        gid = gid.strip()
        if not ID_RE.match(gid) or gid != gid.lower() or gid in RESERVED:
            sys.exit(f"bad graph id {gid!r}: use lowercase letters, digits and single hyphens, and none of {sorted(RESERVED)}")
        specs.append((gid, title.strip().strip('"') or gid, None))

    root = Path(a.project_dir)
    data = root / "data"
    data.mkdir(parents=True, exist_ok=True)

    idx = root / "index.html"
    if idx.exists():
        print(f"kept existing {idx}")
    else:
        shutil.copyfile(SKILL / "assets" / "template" / "index.html", idx)
        print(f"wrote {idx}")

    man_path = data / "graphs.json"
    try:
        man = read_json(man_path) if man_path.exists() else {"title": a.title, "summary": a.summary, "graphs": []}
    except (OSError, ValueError) as x:
        sys.exit(f"{man_path}: {x}")
    if check_manifest(man):
        sys.exit("\n".join(check_manifest(man)))
    have = {g["id"] for g in man["graphs"]}

    for gid, title, example in specs:
        f = data / f"{gid}.json"
        if f.exists():
            print(f"kept existing {f}")
        elif example:
            shutil.copyfile(SKILL / "assets" / "examples" / example, f)
            print(f"wrote {f} (example)")
        else:
            write_text(f, json.dumps(stub(title), ensure_ascii=False, indent=1))
            print(f"wrote {f} (stub)")
        if gid not in have:
            man["graphs"].append({"id": gid, "title": title, "file": f"{gid}.json"})
            have.add(gid)

    write_text(man_path, json.dumps(man, ensure_ascii=False, indent=1))
    print(f"wrote {man_path} ({len(man['graphs'])} tabs)")


if __name__ == "__main__":
    main()
