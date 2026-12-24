"""Local HTTP contract and knowledge-base checks. No external network."""
import csv
import http.client
import json
import os
import threading
import unittest
from unittest.mock import patch

import server
import refresh


class Resources(unittest.TestCase):
    def test_catalog(self):
        rows = refresh.read("resources.js")
        self.assertEqual(len(rows), len({r["id"] for r in rows}))
        self.assertTrue(all(r["url"].startswith("https://") for r in rows))
        self.assertEqual(13, sum(r["id"].startswith("ctr") for r in rows))
        self.assertEqual("1957", next(r for r in rows if r["id"] == "help")["phone"])
        with (server.root / "福利資源清單.csv").open(encoding="utf-8-sig") as f:
            self.assertEqual([r["id"] for r in rows], [r[0] for r in list(csv.reader(f))[1:]])

    def test_change_needs_review(self):
        url = "https://example.org/a"
        with patch.object(refresh, "old", {url: {"base": "previous"}}, create=True), \
             patch.object(refresh.time, "sleep"), \
             patch.object(refresh, "get", side_effect=["User-agent: *", "<title>new</title>" + "z"*180]):
            result = refresh.scan(("https://example.org", [url]))[url]
        self.assertEqual(result["state"], "異動待核")
        self.assertEqual(result["base"], "previous")


class LocalService(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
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
        for path in ["/server.py", "/.git/config", "/../server.py", "/.env"]:
            self.assertEqual(404, self.request(path)[0])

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
            self.assertEqual(422,self.request("/agent",b"{}",**hdr)[0])
            self.assertEqual(413,self.request("/agent",b"x"*16001,**hdr)[0])
