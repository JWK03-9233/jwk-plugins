import contextlib
import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace as NS
from unittest import mock

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).parents[1] / "skills/youtube-scripts/scripts"))
import requests
import youtube_transcript_api as y
import yt_scripts as s

A, B = "aaaaaaaaaaa", "bbbbbbbbbbb"


def track(lang, generated, text="안녕하세요."):
    return NS(language_code=lang, is_generated=generated, fetch=lambda: [NS(text=text, start=0, duration=3)])


class Classify(unittest.TestCase):
    def test_kinds(self):
        for url, kind in {
            f"https://youtu.be/{A}?t=3": "video", f"youtube.com/shorts/{A}": "video",
            f"https://www.youtube.com/live/{A}": "video", f"https://m.youtube.com/watch?app=x&v={A}": "video",
            f"https://www.youtube.com/watch?v={A}&list=PL1": "mixed",
            f"https://www.youtube.com/watch?v={A}&list=RD{A}": "video",
            "https://www.youtube.com/playlist?list=PL1": "playlist",
            "https://www.youtube.com/@한글.이름/videos": "channel", "https://www.youtube.com/channel/UC1/about": "channel",
            "https://www.youtube.com/feed/history": "unknown", "https://www.youtube.com/channel": "unknown",
        }.items():
            self.assertEqual(s.classify(url)["kind"], kind, url)

    def test_text_is_scanned_and_deduplicated(self):
        got = s.find_sources(f"봐 (https://youtu.be/{A}), https://www.youtube.com/watch?v={A}.")
        self.assertEqual([x["id"] for x in got], [A])


class Pick(unittest.TestCase):
    def test_spoken_language_wins_and_manual_beats_generated(self):
        auto, manual, english = track("ko", True), track("ko-KR", False), track("en", False)
        self.assertIs(s.pick([english, auto], None), auto)
        self.assertIs(s.pick([english, auto, manual], None), manual)
        self.assertIs(s.pick([english, auto], ["en"]), english)
        self.assertIsNone(s.pick([auto], ["fr"]))


class Store(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name) / "store"
        for name, value in dict(ROOT=self.root, ENV=self.root / ".env", INDEX=self.root / "index.jsonl").items():
            self.patch(s, name, value)
        self.patch(s.time, "sleep", lambda _: None)
        for key in (*s.KEYS, "PROXY_HTTP_URL", "PROXY_HTTPS_URL"):
            os.environ.pop(key, None)
        self.plan = Path(tmp.name) / "plan.json"
        videos = [{"id": i, "title": "같은 제목?", "tab": t, "duration": 1, "channel": "채널"}
                  for i, t in ((A, "videos"), (B, "videos"), ("c" * 11, "shorts"))]
        self.plan.write_text(json.dumps({"sources": [{"n": 1, "videos": videos}]}), encoding="utf-8")

    def patch(self, *args):
        p = mock.patch.object(*args)
        p.start()
        self.addCleanup(p.stop)

    def run_cli(self, *args, answers=None):
        self.calls, out = [], io.StringIO()

        def listing(video_id):
            self.calls.append(video_id)
            answer = (answers or {}).get(video_id, [track("ko", True)])
            if isinstance(answer, Exception):
                raise answer
            return answer
        with mock.patch.object(s, "make_api", lambda: NS(list=listing)), \
                contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            code = s.main([str(a) for a in args])
        return code, out.getvalue()

    def test_same_title_keeps_both_files_and_rerun_fetches_nothing(self):
        self.assertEqual(self.run_cli("fetch", self.plan, "--tabs", "videos")[0], 0)
        self.assertEqual(len(list(self.root.glob("scripts/채널/*.md"))), 2)
        self.run_cli("fetch", self.plan, "--tabs", "videos")
        self.assertEqual(self.calls, [])

    def test_block_stops_at_once_and_resumes(self):
        code, out = self.run_cli("fetch", self.plan, answers={B: y.RequestBlocked(B)})
        self.assertEqual((code, self.calls), (1, [A, B]))
        self.run_cli("fetch", self.plan)
        self.assertEqual(self.calls, [B, "c" * 11])

    def test_missing_transcript_is_skipped_until_retry(self):
        self.run_cli("fetch", self.plan, "--first", 1, "--tabs", "videos", answers={A: y.TranscriptsDisabled(A)})
        self.run_cli("fetch", self.plan, "--first", 1, "--tabs", "videos")
        self.assertEqual(self.calls, [])
        self.run_cli("fetch", self.plan, "--first", 1, "--tabs", "videos", "--retry-failed")
        self.assertEqual(self.calls, [A])

    def test_proxy_error_never_prints_the_password(self):
        error = requests.exceptions.InvalidProxyURL("http://user:s3cret@p.webshare.io")
        code, out = self.run_cli("fetch", self.plan, answers={A: error})
        self.assertEqual(code, 1)
        self.assertNotIn("s3cret", out)

    def test_setup_key_round_trips_privately_and_keeps_other_lines(self):
        secret = "p'a#s$s \"w\\x"
        self.root.mkdir()
        s.ENV.write_text("PROXY_HTTP_URL=http://keep\n")
        with mock.patch.object(s, "ask_in_window", lambda: ["user", secret]), \
                mock.patch.object(s.sys, "stdin", io.StringIO()):
            code, out = self.run_cli("setup-key")
        self.assertEqual(code, 0)
        self.assertNotIn(secret, out)
        env = s.settings()
        self.assertEqual((env[s.KEYS[0]], env[s.KEYS[1]], env["PROXY_HTTP_URL"]), ("user", secret, "http://keep"))
        self.assertIn(".env", (self.root / ".gitignore").read_text())
        if os.name == "posix":
            self.assertEqual(s.ENV.stat().st_mode & 0o777, 0o600)

    def test_import_and_merge(self):
        old = self.root.parent / "url_done.md"
        old.write_text(f"제목\nhttps://www.youtube.com/watch?v={A}\n", encoding="utf-8")
        self.run_cli("import-done", old)
        self.run_cli("fetch", self.plan)
        self.assertNotIn(A, self.calls)
        self.assertEqual(self.run_cli("merge", self.plan, self.root / "all.md")[0], 0)
        self.assertEqual((self.root / "all.md").read_text(encoding="utf-8").count("# 같은 제목?"), 2)


class Markdown(unittest.TestCase):
    def test_unpunctuated_captions_still_split(self):
        text = s.to_markdown({"id": A, "title": "t", "channel": "c"},
                             [NS(text="말", start=i * 5, duration=5) for i in range(36)], "ko")
        self.assertEqual(text.count("&t="), 3)


if __name__ == "__main__":
    unittest.main()
