#!/usr/bin/env python3
"""Django's command-line utility for HabitForge (Zero-Database Local JSON Backend)."""
import os
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
PYLIBS_DIR = ROOT_DIR / ".pylibs"
if PYLIBS_DIR.is_dir() and str(PYLIBS_DIR) not in sys.path:
    sys.path.insert(0, str(PYLIBS_DIR))


def main() -> None:
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "backend_django.settings")
    from django.core.management import execute_from_command_line

    execute_from_command_line(sys.argv)


if __name__ == "__main__":
    main()
