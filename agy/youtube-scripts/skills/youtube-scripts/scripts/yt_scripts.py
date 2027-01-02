# /// script
# requires-python = ">=3.10"
# dependencies = ["yt-dlp", "youtube-transcript-api>=1.2", "python-dotenv>=1.0", "requests"]
# ///
"""YouTube transcript collector. Run with: uv run yt_scripts.py <command>

  list [FILE|-] [--mixed video|playlist]  classify URLs, expand lists, write a plan
  fetch PLAN [filters] [--dry-run]        save transcripts as txt; rerun to resume
  merge PLAN OUT [filters]                join saved transcripts into one file
  setup-key                               enter Webshare credentials in a local form
  check                                   test the connection with one video
  import-done FILE                        mark URLs of an old url_done.md as collected

Data lives in ~/youtube-scripts (override: YOUTUBE_SCRIPTS_DIR).
"""
import argparse
import getpass
import json
import os
import random
import re
import sys
import time
import zipfile
from datetime import datetime
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(os.environ.get("YOUTUBE_SCRIPTS_DIR") or Path.home() / "youtube-scripts").expanduser()
ENV, INDEX = ROOT / ".env", ROOT / "index.jsonl"
KEYS = ("WEBSHARE_USERNAME", "WEBSHARE_PASSWORD")
TABS = ("videos", "shorts", "streams")
FORM_SECONDS = 540
PROGRESS_EVERY = 100
MAX_LOOSE_FILES = 5
URL_RE = re.compile(r"(?:https?://)?(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)/[^\s<>\"'()\[\]]+")
ID_RE = re.compile(r"[\w-]{11}")


class Stop(Exception):
    """The whole run cannot continue; the message is safe to print."""


# ---- URLs ----

def classify(url):
    """Return {kind, url, ...}; kind is video, playlist, mixed, channel or unknown."""
    u = urlparse(url if "://" in url else "https://" + url)
    parts = [p for p in u.path.split("/") if p]
    query = parse_qs(u.query)
    head = parts[0] if parts else ""
    if u.netloc.endswith("youtu.be"):
        raw = head
    elif head == "watch":
        raw = query.get("v", [""])[0]
    elif head in ("shorts", "live", "embed") and len(parts) > 1:
        raw = parts[1]
    else:
        raw = ""
    match = ID_RE.match(raw)
    video = match and match.group()
    playlist = re.match(r"[\w-]*", query.get("list", [""])[0]).group()
    if playlist.startswith("RD") and video:  # endless auto-generated mix
        playlist = ""
    if video:
        out = {"kind": "video", "id": video, "url": f"https://www.youtube.com/watch?v={video}"}
        if playlist:
            out.update(kind="mixed", playlist=f"https://www.youtube.com/playlist?list={playlist}")
        return out
    if playlist:
        return {"kind": "playlist", "url": f"https://www.youtube.com/playlist?list={playlist}"}
    size = 1 if head.startswith("@") and len(head) > 1 else 2 if head in ("channel", "c", "user") else 0
    if size and len(parts) >= size:
        tab = [p for p in parts[size:size + 1] if p in TABS]
        return {"kind": "channel", "url": "https://www.youtube.com/" + "/".join(parts[:size] + tab)}
    return {"kind": "unknown", "url": url}


def find_sources(text):
    found = [classify(m.rstrip(".,;:!?")) for m in URL_RE.findall(text)]
    return list({(s["kind"], s["url"], s.get("playlist")): s for s in found}.values())


# ---- Listing ----

def flatten(info, tab):
    """Yield (video entry, tab) from a yt-dlp result whose channel tabs may be nested."""
    last = (info.get("webpage_url") or "").rstrip("/").rsplit("/", 1)[-1]
    tab = last if last in TABS else tab
    for entry in info.get("entries") or []:
        if not entry:
            continue
        if entry.get("entries") is not None:
            yield from flatten(entry, tab)
        elif entry.get("live_status") not in ("is_live", "is_upcoming"):
            yield entry, tab


def expand(source, lang):
    import yt_dlp
    opts = {"extract_flat": "in_playlist", "quiet": True, "no_warnings": True,
            "extractor_args": {"youtube": {"lang": [lang]}, "youtubetab": {"lang": [lang]}}}
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.sanitize_info(ydl.extract_info(source["url"], download=False))
    owner = info.get("channel") or info.get("uploader")
    source["title"] = info.get("title") or source["url"]
    source["videos"] = [
        {"id": e["id"], "title": e.get("title") or e["id"], "tab": tab, "duration": e.get("duration"),
         "channel": e.get("channel") or e.get("uploader") or owner or "unknown"}
        for e, tab in flatten(info, "videos")]


def describe_video(source):
    """Title and channel of one video from the keyless oEmbed endpoint."""
    import requests
    video = {"id": source["id"], "title": source["id"], "tab": "videos", "duration": None, "channel": "unknown"}
    try:
        r = requests.get("https://www.youtube.com/oembed", params={"url": source["url"], "format": "json"}, timeout=20)
        if r.ok:
            data = r.json()
            video.update(title=data["title"], channel=data["author_name"])
    except requests.RequestException:
        pass
    source["title"], source["videos"] = video["title"], [video]


def cmd_list(a):
    text = sys.stdin.read() if a.input == "-" else Path(a.input).read_text(encoding="utf-8")
    sources = find_sources(text)
    if not sources:
        raise Stop("no YouTube URL found")
    done = load_index()
    for n, s in enumerate(sources, 1):
        if s["kind"] == "mixed" and a.mixed:
            s.update(kind=a.mixed, url=s["playlist"] if a.mixed == "playlist" else s["url"])
        s.update(n=n, videos=[])
        try:
            if s["kind"] == "video":
                describe_video(s)
            elif s["kind"] in ("playlist", "channel"):
                expand(s, a.lang)
        except Exception as e:  # yt-dlp raises many types; one bad list must not lose the others
            s["error"] = type(e).__name__ + ": " + str(e)[:200]
        tabs = {}
        for v in s["videos"]:
            t = tabs.setdefault(v["tab"], [0, 0, 0])
            t[0] += 1
            t[1] += v["duration"] or 0
            t[2] += v["id"] in done
        print(f"[{n}] {s['kind']}  {s.get('title', '')}  {s['url']}")
        for tab, (count, seconds, seen) in tabs.items():
            length = f", {seconds / 3600:.1f}h" if seconds else ""
            print(f"    {tab}: {count} videos{length}, {seen} already handled")
        if s["kind"] == "mixed":
            print("    needs a choice: --mixed video | --mixed playlist")
        if s.get("error"):
            print("    ERROR " + s["error"])
    prepare_root()
    path = ROOT / "plans" / f"{datetime.now():%Y%m%d-%H%M%S-%f}.json"
    write(path, json.dumps({"sources": sources}, ensure_ascii=False, indent=1))
    print(f"plan: {path}")


def choose(a):
    """Apply the filters to a plan. --first counts within each source and tab."""
    plan = json.loads(Path(a.plan).read_text(encoding="utf-8"))
    ids = set(a.ids.split(",")) if a.ids else None
    picked = {}
    for s in plan["sources"]:
        if a.source and s["n"] not in a.source:
            continue
        taken = {}
        for v in s["videos"]:
            if v["tab"] not in a.tabs.split(",") or (ids and v["id"] not in ids):
                continue
            if a.match and not re.search(a.match, v["title"], re.I):
                continue
            taken[v["tab"]] = taken.get(v["tab"], 0) + 1
            if not a.first or taken[v["tab"]] <= a.first:
                picked.setdefault(v["id"], v)
    return list(picked.values())


# ---- Storage ----

def prepare_root():
    ROOT.mkdir(parents=True, exist_ok=True)
    ignore = ROOT / ".gitignore"
    if not ignore.exists():
        ignore.write_text(".env\n", encoding="utf-8")


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text(text, encoding="utf-8")
    tmp.replace(path)


def load_index():
    rows = {}
    if INDEX.exists():
        for line in INDEX.read_text(encoding="utf-8").splitlines():
            try:
                row = json.loads(line)
                rows[row["id"]] = row
            except (ValueError, KeyError):
                continue  # a line cut off by a crash; that video is fetched again
    return rows


def record(video, status, **extra):
    row = {"id": video["id"], "title": video["title"], "status": status,
           "at": datetime.now().isoformat(timespec="seconds"), **extra}
    with INDEX.open("a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")


def safe_name(text, limit=60):
    """A file name valid on Windows, macOS and Linux."""
    text = re.sub(r'[<>:"/\\|?*\x00-\x1f]', " ", text)
    return re.sub(r"\s+", " ", text)[:limit].strip(" .") or "untitled"


def to_text(video, segments, language):
    """Paragraphs end at a sentence after 20s, or at 60s when captions have no punctuation."""
    blocks, words, start = [], [], 0
    for seg in segments:
        if not words:
            start = seg.start
        words.append(" ".join(seg.text.split()))
        length = seg.start + seg.duration - start
        if length >= 60 or (length >= 20 and re.search(r"[.?!。？！]$", words[-1])):
            blocks.append((start, " ".join(words)))
            words = []
    if words:
        blocks.append((start, " ".join(words)))
    url = f"https://www.youtube.com/watch?v={video['id']}"
    lines = [video["title"], f"URL: {url}", f"Channel: {video['channel']}", f"Language: {language}", ""]
    for start, text in blocks:
        s = int(start)
        lines += [f"[{s // 3600:02}:{s // 60 % 60:02}:{s % 60:02}] {text}", ""]
    return "\n".join(lines)


# ---- Transcripts ----

def settings():
    from dotenv import dotenv_values
    return {**dotenv_values(ENV), **os.environ}


def make_api():
    from youtube_transcript_api import YouTubeTranscriptApi
    from youtube_transcript_api.proxies import GenericProxyConfig, WebshareProxyConfig
    env = settings()
    user, password = (env.get(k) for k in KEYS)
    http, https = env.get("PROXY_HTTP_URL"), env.get("PROXY_HTTPS_URL")
    if bool(user) != bool(password):
        raise Stop("only one Webshare value is set; run setup-key")
    if user:
        print("connection: Webshare")
        return YouTubeTranscriptApi(proxy_config=WebshareProxyConfig(user, password))
    if http or https:
        print("connection: generic proxy")
        return YouTubeTranscriptApi(proxy_config=GenericProxyConfig(http or None, https or None))
    print("connection: direct (own IP)")
    return YouTubeTranscriptApi()


def base(code):
    return code.split("-")[0]


def original_language(video_id):
    """Language of the original audio, or None. Dubbed videos have auto captions in every dub."""
    import yt_dlp
    try:
        with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True}) as ydl:
            return ydl.extract_info(f"https://www.youtube.com/watch?v={video_id}", download=False).get("language")
    except Exception:  # only a hint; the fallback order still picks a track
        return None


def pick(transcripts, langs, original=lambda: None):
    """Requested languages first. Otherwise the spoken language, which the auto captions reveal."""
    ts = list(transcripts)
    spoken = list(dict.fromkeys(base(t.language_code) for t in ts if t.is_generated))
    if not langs and len(spoken) > 1:
        wanted = [base(original() or ""), "ko", "en"]
        spoken.sort(key=lambda code: wanted.index(code) if code in wanted else len(wanted))
    for lang in langs or spoken[:1] or ["ko", "en"]:
        same = sorted((t for t in ts if base(t.language_code) == base(lang)), key=lambda t: t.is_generated)
        if same:
            return same[0]
    return None if langs else (ts[0] if ts else None)


def get_transcript(api, video_id, langs):
    """Return (status, segments, language). Raises Stop when no video would work."""
    import requests
    import youtube_transcript_api as y
    try:
        chosen = pick(api.list(video_id), langs, lambda: original_language(video_id))
        if chosen is None:
            return "no_transcript", None, None
        return "ok", chosen.fetch(), chosen.language_code
    except (y.TranscriptsDisabled, y.NoTranscriptFound):
        return "no_transcript", None, None
    except (y.VideoUnavailable, y.AgeRestricted, y.InvalidVideoId, y.VideoUnplayable):
        return "unavailable", None, None
    except y.RequestBlocked:
        raise Stop("YouTube blocked this IP") from None
    except requests.exceptions.RequestException as e:
        # Only the class name: the message may carry the proxy URL with its password.
        raise Stop(f"network or proxy failure ({type(e).__name__})") from None
    except y.YouTubeTranscriptApiException as e:
        return f"error:{type(e).__name__}", None, None


def cmd_fetch(a):
    videos, done = choose(a), load_index()
    langs = a.lang.split(",") if a.lang else None

    def wanted(video_id):
        row = done.get(video_id)
        if not row:
            return True
        if row["status"] == "ok":  # saved in another language than asked for now
            return bool(langs) and base(row.get("language", "")) not in map(base, langs)
        return a.retry_failed and row["status"] in ("no_transcript", "unavailable")

    todo = [v for v in videos if wanted(v["id"])]
    print(f"selected {len(videos)}, already handled {len(videos) - len(todo)}, to fetch {len(todo)}")
    if a.dry_run or not todo:
        if not a.dry_run:
            print_saved(videos)
        return
    prepare_root()
    api, counts, errors_in_row = make_api(), {}, 0
    for i, v in enumerate(todo, 1):
        try:
            status, segments, language = get_transcript(api, v["id"], langs)
        except Stop as e:
            raise Stop(f"{e}; stopped at {i}/{len(todo)}, {counts}. Rerun the same command to resume.") from None
        if status == "ok":
            rel = Path("scripts") / safe_name(v["channel"]) / f"{safe_name(v['title'])} [{v['id']}].{language}.txt"
            write(ROOT / rel, to_text(v, segments, language))
            record(v, status, path=rel.as_posix(), language=language)
        elif not status.startswith("error") and done.get(v["id"], {}).get("status") != "ok":
            record(v, status)
        counts[status] = counts.get(status, 0) + 1
        # One line per video would grow the agent's context with the channel size; index.jsonl has the details.
        if i % PROGRESS_EVERY == 0 and i < len(todo):
            print(f"progress: {i}/{len(todo)} {counts}", flush=True)
        errors_in_row = errors_in_row + 1 if status.startswith("error") else 0
        if errors_in_row == 5:
            raise Stop(f"5 errors in a row; {counts}")
        if i < len(todo):
            time.sleep(2 + random.random())
    print(f"done: {counts}")
    print_saved(videos)


def print_saved(videos):
    """What the agent hands to the user without reading it: a few files, or one zip of many."""
    index = load_index()
    saved = [(v, ROOT / index[v["id"]]["path"]) for v in videos if index.get(v["id"], {}).get("path")]
    saved = [(v, path) for v, path in saved if path.exists()]
    if len(saved) <= MAX_LOOSE_FILES:
        for _, path in saved:
            print(f"file: {path}")
        return
    out = ROOT / "exports" / f"{datetime.now():%Y%m%d-%H%M%S-%f}.zip"
    out.parent.mkdir(parents=True, exist_ok=True)
    listing = [f"{index.get(v['id'], {}).get('status', 'not fetched')}\t{v['title']}\t"
               f"https://www.youtube.com/watch?v={v['id']}" for v in videos]
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for _, path in saved:
            z.write(path, path.relative_to(ROOT / "scripts").as_posix())
        z.writestr("목록.txt", "\n".join(listing) + "\n")
    print(f"file: {out}  ({len(saved)} transcripts)")


def cmd_merge(a):
    index = load_index()
    paths = [ROOT / index[v["id"]]["path"] for v in choose(a) if index.get(v["id"], {}).get("path")]
    paths = [p for p in paths if p.exists()]
    if not paths:
        raise Stop("no saved transcript matches")
    out = Path(a.out).expanduser()
    write(out, "\n\n---\n\n".join(p.read_text(encoding="utf-8").strip() for p in paths) + "\n")
    print(f"merged {len(paths)} files: {out}")


def cmd_check(a):
    status, _, _ = get_transcript(make_api(), "dQw4w9WgXcQ", None)
    print(f"check: {status}")
    if status != "ok":
        raise Stop("connection test failed")


def cmd_import(a):
    prepare_root()
    done, title, count = load_index(), "", 0
    for line in Path(a.file).read_text(encoding="utf-8").splitlines():
        found = [s for s in find_sources(line) if s.get("id")]
        for s in found:
            if s["id"] not in done:
                done[s["id"]] = True
                record({"id": s["id"], "title": title or s["id"]}, "imported")
                count += 1
        title = "" if found else line.strip()
    print(f"imported {count}")


# ---- Credentials ----

def ask_in_window():
    """Masked local form. Returns the values, or None when closed or timed out."""
    import tkinter as tk
    win, result = tk.Tk(), []
    win.title("Webshare 계정 정보")
    win.attributes("-topmost", True)
    tk.Label(win, text=f"입력한 값은 이 PC의 파일에만 저장됩니다.\n{ENV}", justify="left").pack(padx=16, pady=8)
    fields = []
    for label in ("Proxy Username", "Proxy Password"):
        tk.Label(win, text=label, anchor="w").pack(fill="x", padx=16)
        field = tk.Entry(win, show="*", width=44)
        field.pack(padx=16, pady=(0, 8))
        fields.append(field)

    def save(_=None):
        values = [f.get().strip() for f in fields]
        if all(values):
            result.extend(values)
            win.destroy()

    tk.Button(win, text="저장", command=save).pack(pady=(0, 12))
    win.bind("<Return>", save)
    fields[0].focus_force()
    win.after(FORM_SECONDS * 1000, win.destroy)
    win.mainloop()
    return result or None


def save_credentials(values):
    from dotenv import set_key
    prepare_root()
    if not ENV.exists():
        os.close(os.open(ENV, os.O_CREAT | os.O_WRONLY, 0o600))
    for key, value in zip(KEYS, values):
        set_key(ENV, key, value, quote_mode="always")
    os.chmod(ENV, 0o600)


def cmd_setup_key(a):
    if sys.stdin.isatty():
        values = [getpass.getpass(f"{label} (hidden): ").strip() for label in ("Proxy Username", "Proxy Password")]
    else:
        try:
            values = ask_in_window()
        except Exception:  # no tkinter, or no display
            raise Stop("cannot open a window here. The user must run this in their own terminal:\n"
                       f'uv run "{Path(__file__).resolve()}" setup-key') from None
    if not values or not all(values):
        raise Stop("nothing saved")
    save_credentials(values)
    print(f"saved: {ENV}")


def main(argv=None):
    for stream in (sys.stdout, sys.stderr, sys.stdin):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    c = sub.add_parser("list")
    c.add_argument("input", nargs="?", default="-", help="text file holding URLs, or - for stdin")
    c.add_argument("--mixed", choices=("video", "playlist"), help="how to read watch?v=..&list=.. URLs")
    c.add_argument("--lang", default="ko", help="language of listed titles")
    c.set_defaults(run=cmd_list)
    filters = argparse.ArgumentParser(add_help=False)
    filters.add_argument("plan")
    filters.add_argument("--source", type=int, action="append", help="source number; repeatable")
    filters.add_argument("--tabs", default=",".join(TABS), help="comma list of videos,shorts,streams")
    filters.add_argument("--first", type=int, help="first N of each source and tab; channel tabs are newest first")
    filters.add_argument("--match", help="regex on the title")
    filters.add_argument("--ids", help="comma list of video ids; use --ids=... when one starts with -")
    c = sub.add_parser("fetch", parents=[filters])
    c.add_argument("--lang", help="wanted transcript languages in order, e.g. ko,en; default: spoken language")
    c.add_argument("--retry-failed", action="store_true")
    c.add_argument("--dry-run", action="store_true")
    c.set_defaults(run=cmd_fetch)
    c = sub.add_parser("merge", parents=[filters])
    c.add_argument("out")
    c.set_defaults(run=cmd_merge)
    sub.add_parser("setup-key").set_defaults(run=cmd_setup_key)
    sub.add_parser("check").set_defaults(run=cmd_check)
    c = sub.add_parser("import-done")
    c.add_argument("file")
    c.set_defaults(run=cmd_import)
    a = p.parse_args(argv)
    try:
        a.run(a)
    except Stop as e:
        print(f"STOPPED: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
