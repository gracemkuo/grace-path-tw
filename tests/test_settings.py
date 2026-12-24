import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from services.settings import data_dir, setting


class GracePathSettings(unittest.TestCase):
    def test_data_directory(self):
        with TemporaryDirectory() as name:
            base = Path(name)
            self.assertEqual(data_dir(base), base / 'GracePath')
            (base / 'LittleLamp').mkdir()
            self.assertEqual(data_dir(base), base / 'LittleLamp')
            (base / 'GracePath').mkdir()
            self.assertEqual(data_dir(base), base / 'GracePath')

    def test_setting_precedence(self):
        with patch.dict(os.environ, {'LAMP_PORT': '1010'}, clear=True):
            self.assertEqual(setting('PORT'), '1010')
            os.environ['GRACE_PATH_PORT'] = '2020'
            self.assertEqual(setting('PORT'), '2020')
