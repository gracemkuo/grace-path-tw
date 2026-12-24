"""Grace Path configuration with compatibility for existing installations."""
import os
from pathlib import Path


def setting(name, default=''):
    return os.getenv('GRACE_PATH_' + name, os.getenv('LAMP_' + name, default))


def data_dir(base):
    current = base / 'GracePath'
    legacy = base / 'LittleLamp'
    return legacy if legacy.is_dir() and not current.exists() else current
