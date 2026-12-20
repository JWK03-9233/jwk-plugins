"""Shared by the graph-explorer scripts: strict JSON reading, id rules, console setup."""
import json, os, re, sys
from pathlib import Path

ID_RE = re.compile(r"^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$")
FILE_RE = re.compile(r"^[\w.-]+\.json$")
# "graphs" would be data/graphs.json, the manifest; claude.ai keeps the others for itself
RESERVED = {"graphs", "settings", "sidebar", "customize", "upgrade", "downloads"}


def setup():
    """Print any character on any console (Windows code pages included)."""
    for s in (sys.stdout, sys.stderr):
        if hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")


def _no_constant(name):
    raise ValueError(f"{name} is not valid JSON for a browser")


def parse(text):
    data = json.loads(text, parse_constant=_no_constant)
    try:
        json.dumps(data, ensure_ascii=False).encode("utf-8")
    except UnicodeEncodeError:
        raise ValueError("contains half of an emoji (a lone \\ud83d-style escape)") from None
    return data


def read_json(path):
    """Raises OSError or ValueError, never anything else."""
    return parse(Path(path).read_text(encoding="utf-8-sig"))


def write_text(path, text):
    """Replace a file in one step, so a failure leaves the old one intact."""
    path = Path(path)
    raw = text.encode("utf-8")
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_bytes(raw)
    os.replace(tmp, path)


def check_manifest(man):
    """Errors that stop the manifest from being used."""
    if not isinstance(man, dict) or not isinstance(man.get("graphs"), list):
        return ['data/graphs.json must be {"title", "summary", "graphs": [...]}']
    errs, seen = [], set()
    for i, g in enumerate(man["graphs"]):
        if not isinstance(g, dict) or not isinstance(g.get("id"), str):
            errs.append(f"graphs[{i}] needs a string id"); continue
        gid, f = g["id"], g.get("file") or f"{g['id']}.json"
        if gid in seen:
            errs.append(f"tab id {gid!r} is listed twice")
        seen.add(gid)
        if not ID_RE.match(gid):
            errs.append(f"tab id {gid!r}: use letters, digits and single hyphens")
        if gid.lower() in RESERVED:
            errs.append(f"tab id {gid!r} is reserved; rename it")
        if not isinstance(f, str) or not FILE_RE.match(f) or f == "graphs.json":
            errs.append(f"tab {gid!r}: file {f!r} must be a bare .json name in data/ other than graphs.json")
    return errs
