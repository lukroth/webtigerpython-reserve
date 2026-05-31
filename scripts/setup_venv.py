from __future__ import annotations

import os
import subprocess
from pathlib import Path
import venv

ROOT = Path(__file__).resolve().parent.parent
VENV_DIR = ROOT / ".venv"

def create_venv() -> None:
    if not VENV_DIR.exists():
        print("Creating virtual environment...")
        venv.EnvBuilder(with_pip=True).create(str(VENV_DIR))
    else:
        print("Virtual environment already exists.")

def venv_python() -> Path:
    if os.name == "nt":
        return VENV_DIR / "Scripts" / "python.exe"
    return VENV_DIR / "bin" / "python"

create_venv()

python = venv_python()
requirements = ROOT / "requirements.txt"

if requirements.exists():
    print("Installing requirements...")
    subprocess.check_call(
        [str(python), "-m", "pip", "install", "-r", str(requirements)]
    )
else:
    print("requirements.txt not found, skipping pip install")