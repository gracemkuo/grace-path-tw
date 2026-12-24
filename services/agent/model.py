"""Private loopback model process. No shell, remote endpoint or model-controlled URLs."""
import json
from services.settings import data_dir, setting
import os
from pathlib import Path
import secrets
import socket
import subprocess
import threading
import time
import urllib.request

DEFAULT_DIR = data_dir(Path(os.environ.get("LOCALAPPDATA", Path.home() / ".cache")))
DIRECTORY = Path(setting("RUNTIME", DEFAULT_DIR))


class LocalModel:
    def __init__(self, directory=DIRECTORY):
        self.model = directory / "model.gguf"
        self.exe = directory / "bin" / "llama-server.exe"
        self.available = self.model.is_file() and self.exe.is_file()
        self.process = None
        self.lock = threading.Lock()
        self.http = urllib.request.build_opener(urllib.request.ProxyHandler({}))

    def start(self):
        if self.process and self.process.poll() is None:
            return
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
        self.url = f"http://127.0.0.1:{port}"
        self.token = secrets.token_urlsafe(32)
        self.process = subprocess.Popen(
            [str(self.exe), "-m", str(self.model), "--host", "127.0.0.1", "--port", str(port),
             "-c", "4096", "-t", "6", "-np", "1", "--reasoning", "off",
             "--no-webui", "--no-slots", "--no-warmup", "--api-key", self.token],
            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0),
            stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(120):
            if self.process.poll() is not None:
                raise RuntimeError("Model startup failed")
            try:
                with self.http.open(self.url + "/health", timeout=1) as response:
                    if response.status == 200:
                        return
            except OSError:
                time.sleep(.25)
        self.close()
        raise TimeoutError("Model not ready")

    def __call__(self, messages, schema):
        with self.lock:
            self.start()
            payload = dict(messages=messages, temperature=0, max_tokens=110,
                           response_format={"type": "json_object", "schema": schema})
            req = urllib.request.Request(self.url + "/v1/chat/completions",
                json.dumps(payload, ensure_ascii=False).encode(),
                {"Content-Type": "application/json", "Authorization": "Bearer " + self.token})
            with self.http.open(req, timeout=40) as response:
                return json.loads(json.load(response)["choices"][0]["message"]["content"])

    def close(self):
        if self.process and self.process.poll() is None:
            self.process.terminate()
            self.process.wait(timeout=8)
