"""Local HTTP contract and knowledge-base checks. No external network."""
import csv
import http.client
import json
import os
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch

import server
from services import refresh
from services.agent.loop import COUNTIES


class Resources(unittest.TestCase):
    def test_catalog(self):
        rows = refresh.read("resources.js")
        self.assertEqual(len(rows), len({r["id"] for r in rows}))
        self.assertTrue(all(r["url"].startswith("https://") for r in rows))
        self.assertEqual(13, sum(r["id"].startswith("ctr") for r in rows))
        self.assertEqual("1957", next(r for r in rows if r["id"] == "help")["phone"])
        with (server.root / "data" / "福利資源清單.csv").open(encoding="utf-8-sig") as f:
            self.assertEqual([r["id"] for r in rows], [r[0] for r in list(csv.reader(f))[1:]])

    def test_every_record_is_complete(self):
        rows = refresh.read("resources.js")
        for r in rows:
            for k in ("name", "group", "who", "amount", "action", "url", "checked"):
                self.assertTrue(r[k], (r["id"], k))
            self.assertIn(r["level"], ("F", "S"))
            self.assertIn(r["scope"], ("全臺",) + COUNTIES)
            self.assertNotRegex("".join(map(str, r.values())), "[<>\"]")

    def test_every_county_has_window_birth_and_elder_items(self):
        rows = refresh.read("resources.js")
        self.assertEqual(set(COUNTIES), {r["scope"] for r in rows} - {"全臺"})
        for c in COUNTIES:
            local = [r for r in rows if r["scope"] == c]
            self.assertTrue(any(r["type"] == "窗口" and r["phone"] for r in local), c)
            for group in ("懷孕育兒", "長者"):
                self.assertTrue(any(group in r["group"].split() for r in local), (c, group))

    def test_view_counter_is_not_a_change(self):
        self.assertEqual(refresh.stable("甲 點閱數： 165,715 乙"), refresh.stable("甲 點閱數： 165,720 乙"))
        self.assertNotEqual(refresh.stable("補助 5000 元"), refresh.stable("補助 6000 元"))

    def test_change_needs_review(self):
        url = "https://example.org/a"
        with patch.object(refresh, "old", {url: {"base": "previous"}}, create=True), \
             patch.object(refresh.time, "sleep"), \
             patch.object(refresh, "get", side_effect=["User-agent: *"] + ["<title>new</title>" + "z"*180]*2):
            result = refresh.scan(("https://example.org", [url]))[url]
        self.assertEqual(result["state"], "異動待核")
        self.assertEqual(result["base"], "previous")

    def test_page_that_differs_on_every_visit_needs_manual_check(self):
        url = "https://example.org/a"
        with patch.object(refresh, "old", {url: {"base": "previous"}}, create=True), \
             patch.object(refresh.time, "sleep"), \
             patch.object(refresh, "get", side_effect=["User-agent: *", "<title>a</title>" + "y"*180,
                                                       "<title>a</title>" + "z"*180]):
            result = refresh.scan(("https://example.org", [url]))[url]
        self.assertEqual(result["state"], "請手查來源 內容每次不同")


class LocalService(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        tmp = tempfile.TemporaryDirectory()
        cls.addClassCleanup(tmp.cleanup)
        logs = patch.object(server.log, "PATH", Path(tmp.name) / "agent.jsonl")
        logs.start()
        cls.addClassCleanup(logs.stop)
        cls.httpd = server.ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.port = cls.httpd.server_port
        server.host = f"127.0.0.1:{cls.port}"
        threading.Thread(target=cls.httpd.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()

    def request(self, path, body=None, **headers):
        c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=4)
        try:
            c.request("GET" if body is None else "POST", path, body, headers)
            r = c.getresponse()
            return r.status, r.read()
        finally:
            c.close()

    def test_ui_and_private_files(self):
        self.assertIn("恩典有路".encode(), self.request("/")[1])
        for path in ["/server.py", "/.git/config", "/../server.py", "/.env",
                     "/services/accounts.py", "/data/../server.py", "/data/%E7%A6%8F%E5%88%A9%E8%B3%87%E6%BA%90%E6%B8%85%E5%96%AE.csv"]:
            self.assertEqual(404, self.request(path)[0])

    def test_every_page_asset_is_served(self):
        for path in server.PUBLIC:
            self.assertEqual(200, self.request("/" + path)[0], path)

    def test_wrong_host_and_cross_origin(self):
        self.assertEqual(403, self.request("/", Host="invalid.example")[0])
        self.assertEqual(403, self.request("/ocr", b"x", Origin="https://example.org")[0])
        self.assertEqual(403, self.request("/ocr", b"x", Origin="http://" + server.host)[0])

    def test_ocr_rejects_non_image(self):
        hdr = {"Origin": "http://" + server.host, "X-Grace-Path": "1"}
        self.assertEqual(415, self.request("/ocr", b"not a photograph", **hdr)[0])

    def test_local_fallback(self):
        hdr = {"Origin": "http://" + server.host, "X-Grace-Path": "1"}
        with patch.dict(os.environ, {"GRACE_PATH_MODEL": ""}):
            self.assertEqual((200, b"[]"), self.request("/classify", b"test", **hdr))
            self.assertFalse(json.loads(self.request("/config")[1])["model"])

    def test_agent_contract(self):
        hdr = {"Origin": "http://" + server.host, "X-Grace-Path": "1"}
        with patch.object(server.engine,"available",False):
            payload = json.dumps({"text":"房東漲房租"}).encode()
            status, body = self.request("/agent",payload,**hdr)
            self.assertEqual(200,status)
            self.assertEqual("rules",json.loads(body)["mode"])
            self.assertNotIn("error",json.loads(body))
            self.assertEqual(422,self.request("/agent",b"{}",**hdr)[0])
            self.assertEqual(413,self.request("/agent",b"x"*16001,**hdr)[0])
        written = server.log.PATH.read_text("utf8")
        self.assertIn('"search"',written)
        self.assertIn('"where"',written)
        for private in ("房東", "\\u623f", "rent"):
            self.assertNotIn(private,written)
