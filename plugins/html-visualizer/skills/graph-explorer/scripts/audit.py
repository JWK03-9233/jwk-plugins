#!/usr/bin/env python3
"""Audit graph-explorer data: structure errors and content-quality warnings.

usage:
  audit.py <project_dir>                 audit the manifest and every graph it lists
  audit.py --graph <file.json>           audit one graph file (what an author runs)
options:
  --strict    warnings also fail (exit 1)
  --json      machine-readable report on stdout

Exit 0 = no errors (and, with --strict, no warnings). Exit 1 otherwise.
Errors break the page or lose data. Warnings make the graph worse to read;
fix them unless there is a reason not to, and say the reason.
"""
import argparse, json, re, sys
sys.dont_write_bytecode = True
from collections import Counter, defaultdict
from pathlib import Path

import bundle
from common import ID_RE, check_manifest, read_json, setup

COLORS = {"gray", "green", "blue", "orange", "teal", "red", "ink"}
DASHES = {"solid", "dashed", "dotted", "long"}
HEX = re.compile(r"^#[0-9a-fA-F]{3,8}$")
MAX_NODES = 600  # the page refuses more
NODE_KEYS = {"id", "label", "sub", "kind", "desc", "facts", "detail", "code", "x", "y"}
EDGE_KEYS = {"from", "to", "type", "label", "shape", "desc", "via"}


def width(s, wide, narrow):
    return sum(wide if ord(c) > 0x2E80 else narrow for c in str(s))


def shape_errors(g):
    """Wrong JSON types. Anything listed here would break the page or the checks below."""
    E = []
    text = lambda v: v is None or isinstance(v, (str, int, float))
    num = lambda v: v is None or (isinstance(v, (int, float)) and not isinstance(v, bool))

    def want(ok, where, what):
        if not ok:
            E.append(f"{where} must be {what}")
        return ok

    if not want(isinstance(g, dict), "top level", "an object"):
        return E
    want(isinstance(g.get("nodes"), list) and g["nodes"], "nodes", "a non-empty array")
    for k, t in (("meta", dict), ("kinds", dict), ("edgeTypes", dict), ("edges", list), ("groups", list)):
        want(g.get(k) is None or isinstance(g[k], t), k, "an object" if t is dict else "an array")
    if E:
        return E
    meta = g.get("meta") or {}
    for k in ("title", "summary", "note", "start"):
        want(text(meta.get(k)), f"meta.{k}", "text")
    want(meta.get("overview") is None or isinstance(meta["overview"], dict), "meta.overview", "an object")
    for k in ("kinds", "edgeTypes"):
        for i, v in (g.get(k) or {}).items():
            if want(isinstance(v, dict), f"{k}.{i}", "an object"):
                for f in ("label", "color", "dash"):
                    want(v.get(f) is None or isinstance(v[f], str), f"{k}.{i}.{f}", "a string")
    for k, ids, texts, nums in (("nodes", ("id",), ("label", "sub", "kind", "desc", "code"), ("x", "y")),
                                ("edges", ("from", "to"), ("type", "label", "shape", "desc"), ("via",))):
        for i, v in enumerate(g.get(k) or []):
            if want(isinstance(v, dict), f"{k}[{i}]", "an object"):
                for f in ids:
                    want(isinstance(v.get(f), str) and v[f].strip() == v[f] != "", f"{k}[{i}].{f}", "a non-empty string without outer spaces")
                for f in texts:
                    want(v.get(f) is None or isinstance(v[f], str), f"{k}[{i}].{f}", "a string")
                for f in nums:
                    want(num(v.get(f)), f"{k}[{i}].{f}", "a number")
    for i, v in enumerate(g.get("groups") or []):
        if want(isinstance(v, dict), f"groups[{i}]", "an object"):
            want(isinstance(v.get("id"), str) and v["id"], f"groups[{i}].id", "a non-empty string")
            want(v.get("parent") is None or isinstance(v["parent"], str), f"groups[{i}].parent", "a string")
            ms = v.get("nodes", [])
            want(isinstance(ms, list) and all(isinstance(m, str) for m in ms), f"groups[{i}].nodes", "an array of node ids")
    return E


def components(ids, edges):
    up = {i: i for i in ids}

    def root(i):
        while up[i] != i:
            i = up[i]
        return i
    for e in edges:
        if e["from"] in up and e["to"] in up:
            up[root(e["from"])] = root(e["to"])
    out = defaultdict(list)
    for i in ids:
        out[root(i)].append(i)
    return sorted(out.values(), key=len)


STEP_KEYS = {"actor", "node", "title", "sees", "in", "out", "ask", "choices", "did", "why", "board"}


def audit_scenario(c, at, nodes, pairs, err, warn):
    """One role experience. Its messages must be real edges, so it can't contradict the graph."""
    text = lambda o, k: isinstance(o.get(k), str) and o[k].strip()
    if not isinstance(c, dict):
        err(f"{at} must be an object"); return
    for k in ("id", "title", "problem"):
        if not text(c, k):
            err(f"{at}.{k} must be a non-empty string")
    end = c.get("ending")
    if not isinstance(end, dict) or not text(end, "title") or not text(end, "desc"):
        err(f"{at}.ending needs title and desc")
    for k in ("actors", "steps"):
        if not isinstance(c.get(k), list) or not c[k] or not all(isinstance(x, dict) for x in c[k]):
            err(f"{at}.{k} must be a non-empty array of objects"); return
    actors = [a.get("id") for a in c["actors"]]
    for i, a in enumerate(c["actors"]):
        for k in ("id", "name", "role", "mission"):
            if not text(a, k):
                err(f"{at}.actors[{i}].{k} must be a non-empty string")
        if not any(s.get("actor") == a.get("id") and s.get("choices") for s in c["steps"]):
            warn(f"{at}: actor {a.get('id')!r} never decides anything; drop the actor or give it a choice")
    if len(set(map(str, actors))) != len(actors):
        err(f"{at}: duplicate actor ids")
    if len(c["steps"]) > 12:
        warn(f"{at}: {len(c['steps'])} scenes; a reader loses the thread after about 10")
    rows = None
    for i, o in enumerate([c] + c["steps"]):
        if "board" not in o:
            if i == 0:
                warn(f"{at}: no board; without it the reader can't see the whole situation")
            continue
        b, here = o["board"], f"{at}.steps[{i - 1}]" if i else at
        if not (isinstance(b, list) and b and all(isinstance(r, list) and len(r) == 2 and all(isinstance(x, str) and x.strip() for x in r) for r in b)):
            err(f"{here}.board must be an array of [name, state]"); continue
        names = [r[0] for r in b]
        if rows and names != rows:
            err(f"{here}.board: rows {names} differ from {rows}; keep the same rows in the same order in every scene")
        rows = rows or names
    first = 0
    for i, s in enumerate(c["steps"]):
        here = f"{at}.steps[{i}]"
        for k in s:
            if k not in STEP_KEYS:
                warn(f"{here}: unknown key {k!r} is ignored")
        for k in ("title", "sees", "did"):
            if not text(s, k):
                err(f"{here}.{k} must be a non-empty string")
        if s.get("actor") not in actors:
            err(f"{here}: actor {s.get('actor')!r} is not in actors")
        if not isinstance(s.get("node"), str) or s["node"] not in nodes:
            err(f"{here}: node {s.get('node')!r} does not exist")
        for k in ("in", "out"):
            v = s.get(k, [])
            if not isinstance(v, list):
                err(f"{here}.{k} must be an array of [from, to]"); continue
            for e in v:
                if not (isinstance(e, list) and len(e) in (2, 3) and all(isinstance(x, str) for x in e)):
                    err(f"{here}.{k}: {e!r} must be [from, to] or [from, to, label]")
                elif tuple(e[:2]) not in pairs:
                    err(f"{here}.{k}: no edge {e[0]}→{e[1]} in this graph" + (" (it exists the other way round)" if (e[1], e[0]) in pairs else ""))
        if "choices" not in s:
            continue
        ch = s["choices"]
        if not isinstance(ch, list) or not all(isinstance(x, dict) and text(x, "text") and text(x, "result") for x in ch):
            err(f"{here}.choices: each needs text and result"); continue
        right = [j for j, x in enumerate(ch) if x.get("ok") is True]
        if len(right) != 1:
            err(f"{here}.choices: exactly one must have \"ok\": true, found {len(right)}"); continue
        if len(ch) < 2:
            err(f"{here}.choices: one option is not a decision")
        if not text(s, "ask"):
            err(f"{here}.ask is missing: the question above the choices")
        if not text(s, "why"):
            warn(f"{here}: no why; it is the lesson of the step")
        first += right[0] == 0
    asked = sum(bool(s.get("choices")) for s in c["steps"])
    if asked >= 4 and first > asked * .6:
        warn(f"{at}: the right answer is the first option in {first} of {asked} steps; vary its position")


def audit_graph(g, name):
    E, W = shape_errors(g), []
    if E:
        return E, W
    err, warn = E.append, W.append
    nodes = g["nodes"]
    if len(nodes) > MAX_NODES:
        err(f"{len(nodes)} nodes: the page draws at most {MAX_NODES}")
    for k in g:
        if k not in {"meta", "kinds", "edgeTypes", "groups", "nodes", "edges", "scenarios", "notes"}:
            warn(f"unknown top-level key {k!r} is ignored")

    kinds = g.get("kinds") or {}
    types = g.get("edgeTypes") or {}
    for label, table, extra in (("kinds", kinds, set()), ("edgeTypes", types, {"dash", "width"})):
        for k, v in table.items():
            if not v.get("label"):
                warn(f"{label}.{k} has no label; the raw id {k!r} will show")
            c = v.get("color")
            if c is not None and c not in COLORS and not HEX.match(str(c)):
                err(f"{label}.{k}.color {c!r} is not one of {sorted(COLORS)} or #hex")
            elif c is not None and HEX.match(str(c)):
                warn(f"{label}.{k}.color {c}: a #hex colour does not adapt to dark mode; prefer a named colour")
            if "dash" in v and v["dash"] not in DASHES:
                err(f"edgeTypes.{k}.dash {v['dash']!r} is not one of {sorted(DASHES)}")
            if label == "kinds" and ({"dash", "width"} & set(v)):
                warn(f"kinds.{k}: dash/width only apply to edgeTypes")

    by = {}
    for i, n in enumerate(nodes):
        nid = n["id"]
        if nid in by:
            err(f"duplicate node id {nid!r}"); continue
        by[nid] = n
        if not ID_RE.match(nid):
            warn(f"node id {nid!r}: use letters, digits and single hyphens so it can appear in the page address")
        for k in n:
            if k not in NODE_KEYS:
                warn(f"node {nid}: unknown key {k!r} is ignored (did you mean one of {sorted(NODE_KEYS)}?)")
        if n.get("kind") and n["kind"] not in kinds:
            warn(f"node {nid}: kind {n['kind']!r} is not declared in kinds (shows uncoloured, raw id as label)")
        lab = n.get("label") or nid
        if width(lab, 15.5, 9) > 190:
            warn(f"node {nid}: label {lab!r} is long; keep it to a short noun (≈12 Korean chars / 20 Latin)")
        if width(n.get("sub", ""), 7.4, 7.4) > 190:
            warn(f"node {nid}: sub is long; it is a one-line tag, not a sentence")
        d = str(n.get("desc", ""))
        if not d:
            warn(f"node {nid}: no desc")
        elif len(d) < 40:
            warn(f"node {nid}: desc is very short ({len(d)} chars); say what it does and why it matters")
        f = n.get("facts")
        if f is not None and not (isinstance(f, dict) or (isinstance(f, list) and all(isinstance(x, list) and len(x) == 2 for x in f))):
            err(f"node {nid}: facts must be [[key, value], ...] or an object")
        dt = n.get("detail")
        if dt is not None and not (isinstance(dt, list) and all(isinstance(x, list) and len(x) == 2 and all(isinstance(y, str) and y.strip() for y in x) for x in dt)):
            err(f"node {nid}: detail must be [[heading, text], ...], all non-empty strings")
    bare = [nid for nid, n in by.items() if not n.get("detail")]
    if bare:
        warn(f"{len(bare)} of {len(by)} nodes have no detail, so their card is only a summary: {', '.join(bare[:8])}{' …' if len(bare) > 8 else ''}")
    has_xy = [nid for nid, n in by.items() if n.get("x") is not None and n.get("y") is not None]
    if has_xy and len(has_xy) != len(by):
        miss = [i for i in by if i not in has_xy]
        err(f"this graph has a hand layout but {miss} lack x/y, which would discard every coordinate: give them x/y near their neighbours, or remove x/y from all nodes")
    if not has_xy:
        if any(e.get("via") is not None for e in g.get("edges") or []):
            warn("edges use via but nodes have no coordinates: via is ignored in auto layout")

    edges = g.get("edges") or []
    deg = Counter()
    seen = Counter()
    for i, e in enumerate(edges):
        s, t = e["from"], e["to"]
        tag = f"edge {s}→{t}"
        for k in e:
            if k not in EDGE_KEYS:
                warn(f"{tag}: unknown key {k!r} is ignored (source/target are spelled from/to)")
        if s not in by or t not in by:
            err(f"edges[{i}] {tag}: {'from' if s not in by else 'to'} names no node (the page drops this edge)"); continue
        if s == t:
            warn(f"{tag}: the focus view cannot show a self-loop; describe it in the node's desc instead")
        deg[s] += 1; deg[t] += 1
        ty = e.get("type")
        if ty and ty not in types:
            warn(f"{tag}: type {ty!r} is not declared in edgeTypes (grey, raw id as label)")
        if not ty and types:
            warn(f"{tag}: no type")
        seen[(s, t, ty)] += 1
        if not e.get("label"):
            warn(f"{tag}: no label (the short name shown on the edge)")
        elif width(e["label"], 13, 7.2) > 170:
            warn(f"{tag}: label is long; it sits on the line, keep it a few words")
        d = str(e.get("desc", ""))
        if not d:
            warn(f"{tag}: no desc (the sidebar's relation card is then empty)")
        elif len(d) < 25:
            warn(f"{tag}: desc is very short; say what passes and what the target does with it")
    for (s, t, ty), c in seen.items():
        if c > 1:
            warn(f"edge {s}→{t} ({ty}) appears {c} times; merge them or give them different types")
    for part in components(list(by), edges)[:-1]:
        warn(f"not connected to the rest of the graph: {part}; is a relation missing?")

    groups = g.get("groups") or []
    gids, member_of = {}, defaultdict(list)
    for gr in groups:
        gid = gr["id"]
        if gid in gids:
            err(f"duplicate group id {gid!r}")
        gids[gid] = gr
        for m in gr.get("nodes", []):
            if m not in by:
                err(f"group {gid}: node {m!r} does not exist")
            member_of[m].append(gid)
    for gid, gr in gids.items():
        p, hops = gr.get("parent"), 0
        if p and p not in gids:
            err(f"group {gid}: parent {p!r} does not exist")
        while p and p in gids and hops < 50:
            if p == gid:
                err(f"group {gid}: parent chain loops"); break
            p, hops = gids[p].get("parent"), hops + 1
        if not gr.get("nodes") and not any(x.get("parent") == gid for x in gids.values()):
            warn(f"group {gid}: empty")
    for m, gs in member_of.items():
        if len(gs) > 1:
            warn(f"node {m} is listed in groups {gs}: list it only in its innermost group (parents include children)")

    meta = g.get("meta") or {}
    if not meta.get("title"):
        warn("meta.title is missing")
    if not (meta.get("summary") or (meta.get("overview") or {}).get("desc")):
        warn("meta has neither summary nor overview.desc; the overview panel will be bare")
    st = meta.get("start")
    if st and st not in by:
        err(f"meta.start {st!r} names no node")
    for k in (set(kinds) - {n.get("kind") for n in by.values()}):
        warn(f"kinds.{k} is unused")
    for k in (set(types) - {e.get("type") for e in edges}):
        warn(f"edgeTypes.{k} is unused")

    sc = g.get("scenarios")
    if sc is not None and not isinstance(sc, list):
        err("scenarios must be an array")
    for i, c in enumerate(sc if isinstance(sc, list) else []):
        audit_scenario(c, f"scenarios[{i}]", by, {(e["from"], e["to"]) for e in edges}, err, warn)

    nt = g.get("notes")
    if nt is not None and not isinstance(nt, list):
        err("notes must be an array")
    for i, x in enumerate(nt if isinstance(nt, list) else []):
        if not isinstance(x, dict) or not all(isinstance(x.get(k), str) and x[k].strip() for k in ("q", "a")):
            err(f"notes[{i}] needs q and a, both non-empty strings"); continue
        if x.get("node") is not None and (not isinstance(x["node"], str) or x["node"] not in by):
            err(f"notes[{i}]: node {x['node']!r} does not exist")
        for k in set(x) - {"node", "q", "a", "date"}:
            warn(f"notes[{i}]: unknown key {k!r} is ignored")

    n = len(by)
    if n > 60:
        warn(f"{n} nodes: past about 60 a graph is hard to read; split it into tabs")
    return E, W


def audit_file(path, **extra):
    r = {"name": path.name, "errors": [], "warnings": [], **extra}
    try:
        data = read_json(path)
    except OSError:
        r["errors"].append(f"cannot read {path}")
    except ValueError as x:
        r["errors"].append(f"invalid JSON: {x}")
    else:
        r["errors"], r["warnings"] = audit_graph(data, path.name)
        if isinstance(data, dict):
            r["stats"] = {k: len(data[k]) if isinstance(data.get(k), list) else 0 for k in ("nodes", "edges")}
            for k in ("scenarios", "notes"):
                r[k] = len(data[k]) if isinstance(data.get(k), list) else 0
            r["detail"] = sum(isinstance(n, dict) and bool(n.get("detail")) for n in data["nodes"]) if isinstance(data.get("nodes"), list) else 0
    return r


def audit_project(root, embedded=True, page=None):
    """embedded: also require index.html to carry the current data/. page: text to judge instead of index.html."""
    top = {"name": "manifest", "errors": [], "warnings": []}
    E, W = top["errors"], top["warnings"]
    try:
        page = page or (root / "index.html").read_text(encoding="utf-8")
        if "graph-explorer template" not in page or not bundle.BLOCK.search(page):
            E.append("index.html is not the graph-explorer template")
        elif bundle.version(page) < bundle.version(bundle.TEMPLATE.read_text(encoding="utf-8")):
            W.append("index.html is an older template (missing features and fixes): run bundle.py --upgrade <project_dir>; it keeps the old page as index.before-upgrade.html")
    except (OSError, ValueError):
        E.append("index.html is missing or unreadable: run new_project.py")
    try:
        man = read_json(root / "data" / "graphs.json")
    except OSError:
        E.append("data/graphs.json is missing"); return [top]
    except ValueError as x:
        E.append(f"data/graphs.json: {x}"); return [top]
    bad = check_manifest(man)
    if bad:
        E += bad; return [top]
    if not man["graphs"]:
        E.append("manifest lists no graphs")
    if not man.get("title"):
        W.append("manifest title is missing")
    files = [g.get("file") or f"{g['id']}.json" for g in man["graphs"]]
    report = [top] + [audit_file(root / "data" / f, tab=g["id"]) for f, g in zip(files, man["graphs"])]
    for key, since in (("scenarios", 2), ("detail", 3), ("notes", 3)):
        if page and bundle.version(page) < since and any(r.get(key) for r in report):
            E.append(f"a graph has {key} but this index.html is too old to show them: run bundle.py --upgrade <project_dir>")
    if embedded and not any(r["errors"] for r in report):
        try:
            fresh = bundle.embedded(page) == bundle.read_data(root)
        except ValueError:
            fresh = False
        if not fresh:
            E.append("index.html does not carry the current data/: run bundle.py <project_dir>")
    for p in sorted((root / "data").glob("*.json")):
        if p.name != "graphs.json" and p.name not in files:
            W.append(f"data/{p.name} is not listed in graphs.json, so no tab shows it")
    return report


def show(rep):
    for r in rep:
        st = r.get("stats")
        print(f"\n== {r['name']}" + (f"  [{st['nodes']} nodes, {st['edges']} edges" + "".join(f", {r[k]} {k}" for k in ("scenarios", "notes") if r.get(k)) + "]" if st else ""))
        for x in r["errors"]:
            print(f"  ERROR  {x}")
        for x in r["warnings"]:
            print(f"  warn   {x}")
        if not r["errors"] and not r["warnings"]:
            print("  ok")
    print(f"\n{sum(len(r['errors']) for r in rep)} errors, {sum(len(r['warnings']) for r in rep)} warnings")


def main():
    setup()
    ap = argparse.ArgumentParser(description="Audit a graph-explorer project or one graph file.")
    ap.add_argument("project_dir", nargs="?")
    ap.add_argument("--graph")
    ap.add_argument("--strict", action="store_true")
    ap.add_argument("--json", action="store_true")
    a = ap.parse_args()
    if not (a.graph or a.project_dir):
        ap.error("give a project_dir or --graph")
    rep = [audit_file(Path(a.graph))] if a.graph else audit_project(Path(a.project_dir))
    ne, nw = (sum(len(r[k]) for r in rep) for k in ("errors", "warnings"))
    if a.json:
        print(json.dumps({"errors": ne, "warnings": nw, "files": rep}, ensure_ascii=False, indent=1))
    else:
        show(rep)
    sys.exit(1 if ne or (a.strict and nw) else 0)


if __name__ == "__main__":
    main()
