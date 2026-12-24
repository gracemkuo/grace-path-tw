"""Diagnostics without personal data: steps, timing and error types only.

Never pass user text, answers, topics, exception messages or account details here.
"""
import json
import os
import threading
from datetime import datetime
from pathlib import Path

from services.settings import data_dir, setting

BASE = data_dir(Path(os.getenv('LOCALAPPDATA') or Path.home()))
PATH = Path(setting('LOG_DIR', BASE / 'logs')) / 'agent.jsonl'
LIMIT = 500_000
FIELDS = {'event', 'mode', 'steps', 'ms', 'error', 'where'}
lock = threading.Lock()


def where(error):
    """File and line of the failure. The message is left out, it may quote the user."""
    trace = error.__traceback__
    while trace and trace.tb_next:
        trace = trace.tb_next
    return f'{Path(trace.tb_frame.f_code.co_filename).name}:{trace.tb_lineno}' if trace else ''


def write(**row):
    if not row.keys() <= FIELDS:
        raise ValueError('field not allowed in log')
    line = json.dumps({'time': datetime.now().isoformat(timespec='seconds'), **row})
    try:
        with lock:
            PATH.parent.mkdir(parents=True, exist_ok=True)
            if PATH.exists() and PATH.stat().st_size > LIMIT:
                PATH.replace(PATH.with_suffix('.old.jsonl'))
            with PATH.open('a', encoding='utf8') as f:
                f.write(line + '\n')
    except OSError:
        pass  # Logging must never stop someone from getting help.
