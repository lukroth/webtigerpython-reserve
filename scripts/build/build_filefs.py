"""
Compiles src/file_system/memfs/stub.c with Emscripten into filefs.js/.wasm,
a minimal module whose only purpose is to expose a real MEMFS instance (via
Module.FS) for fileWorker.ts to host the canonical, in-memory filesystem
shared with the Pyodide worker.

Bootstraps a local emsdk under .emsdk/ if one isn't already present or on
PATH, so this doesn't require a machine-wide Emscripten install.
"""
from __future__ import annotations

import hashlib
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
EMSDK_DIR = ROOT / ".emsdk"
SRC_DIR = ROOT / "src" / "file_system" / "memfs"
STUB_C = SRC_DIR / "stub.c"

# Pinned rather than "latest": the toolchain version is an input to the output,
# so a floating alias would silently change what gets built (and would make the
# up-to-date check below unable to notice).
EMSDK_VERSION = "6.0.5"

EMCC_FLAGS = [
    "-O2",
    "-sFORCE_FILESYSTEM=1",
    "-sEXPORTED_RUNTIME_METHODS=FS,ERRNO_CODES",
    "-sMODULARIZE=1",
    "-sEXPORT_ES6=1",
    "-sENVIRONMENT=worker",
]

# The .js glue is imported as a normal ES module (bundled into the file
# worker's chunk). The .wasm it loads at runtime via a relative URL derived
# from import.meta.url, which breaks once Vite relocates the bundled worker
# chunk - so it's served instead as a plain static asset from public/, at a
# fixed URL fileWorker.ts points `locateFile` at.
PUBLIC_OUT_DIR = ROOT / "public" / "memfs"

# Records what the existing outputs were built from. Installing emsdk costs a
# ~333 MB download that unpacks to 1.7 GB, all to compile one 9-line file, so
# CI caches the outputs and this stamp instead and skips the toolchain
# entirely when nothing that feeds the build has changed.
STAMP = SRC_DIR / ".filefs-stamp"


def emsdk_script() -> Path:
    return EMSDK_DIR / ("emsdk.bat" if os.name == "nt" else "emsdk")


def ensure_emsdk() -> None:
    if not EMSDK_DIR.exists():
        print("Cloning emsdk...")
        subprocess.check_call(
            ["git", "clone", "https://github.com/emscripten-core/emsdk.git", str(EMSDK_DIR)]
        )
    script = str(emsdk_script())
    print(f"Installing emsdk {EMSDK_VERSION}...")
    subprocess.check_call([script, "install", EMSDK_VERSION], cwd=str(EMSDK_DIR))
    print(f"Activating emsdk {EMSDK_VERSION}...")
    subprocess.check_call([script, "activate", EMSDK_VERSION], cwd=str(EMSDK_DIR))


def emcc_path() -> str:
    system_emcc = shutil.which("emcc")
    if system_emcc:
        return system_emcc

    ensure_emsdk()
    candidate = EMSDK_DIR / "upstream" / "emscripten" / ("emcc.bat" if os.name == "nt" else "emcc")
    if not candidate.exists():
        raise RuntimeError(f"emcc not found at {candidate} after emsdk activate")
    return str(candidate)


def fingerprint() -> str:
    h = hashlib.sha256()
    h.update(STUB_C.read_bytes())
    h.update(EMSDK_VERSION.encode())
    h.update("\0".join(EMCC_FLAGS).encode())
    return h.hexdigest()


def up_to_date(want: str) -> bool:
    outputs = [SRC_DIR / "filefs.js", PUBLIC_OUT_DIR / "filefs.wasm", STAMP]
    if not all(p.exists() for p in outputs):
        return False
    return STAMP.read_text().strip() == want


def main() -> None:
    want = fingerprint()
    if up_to_date(want) and not os.environ.get("FILEFS_FORCE"):
        print("filefs.js/.wasm are up to date, skipping the emscripten build")
        return

    # Deliberately after the check: this is what triggers the emsdk install.
    emcc = emcc_path()
    out_js = SRC_DIR / "filefs.js"
    cmd = [emcc, str(STUB_C), *EMCC_FLAGS, "-o", str(out_js)]
    print("Running:", " ".join(cmd))
    subprocess.check_call(cmd)

    PUBLIC_OUT_DIR.mkdir(parents=True, exist_ok=True)
    wasm_src = SRC_DIR / "filefs.wasm"
    wasm_dst = PUBLIC_OUT_DIR / "filefs.wasm"
    shutil.copyfile(wasm_src, wasm_dst)
    wasm_src.unlink()
    STAMP.write_text(want)
    print(f"Wrote {out_js} and {wasm_dst}")


if __name__ == "__main__":
    sys.exit(main())
