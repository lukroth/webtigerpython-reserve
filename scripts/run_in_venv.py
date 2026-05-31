from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VENV_DIR = ROOT / ".venv"

def venv_python() -> Path:
    if os.name == "nt":
        return VENV_DIR / "Scripts" / "python.exe"
    return VENV_DIR / "bin" / "python"

if not VENV_DIR.exists():
    print(".venv not found. Run `npm run setup` first.", file=sys.stderr)
    sys.exit(1)

if len(sys.argv) < 2:
    print("Usage: run_in_venv.py <script-or-module> [args...]", file=sys.stderr)
    sys.exit(1)

python = venv_python()
cmd = [str(python)] + sys.argv[1:]
sys.exit(subprocess.call(cmd))