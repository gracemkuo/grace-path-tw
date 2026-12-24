import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from services import log


class Log(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / 'logs' / 'agent.jsonl'
        p = patch.object(log, 'PATH', self.path)
        p.start()
        self.addCleanup(p.stop)

    def test_error_message_is_never_written(self):
        try:
            raise ValueError('我叫王小明')
        except ValueError as e:
            log.write(event='/agent', error=type(e).__name__, where=log.where(e))
        row = json.loads(self.path.read_text('utf8'))
        self.assertEqual('ValueError', row['error'])
        self.assertTrue(row['where'].startswith('test_log.py:'))
        self.assertNotIn('王小明', json.dumps(row, ensure_ascii=False))

    def test_unlisted_fields_are_refused(self):
        with self.assertRaises(ValueError):
            log.write(event='/agent', text='x')
        self.assertFalse(self.path.exists())

    def test_rotation_and_unwritable_target(self):
        with patch.object(log, 'LIMIT', 10):
            log.write(event='a')
            log.write(event='b')
        self.assertTrue(self.path.with_suffix('.old.jsonl').exists())
        with patch.object(log, 'PATH', Path(__file__) / 'x' / 'y'):
            log.write(event='c')
