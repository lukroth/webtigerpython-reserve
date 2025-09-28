"""
This file is based on https://github.com/dodona-edu/papyros/blob/main/src/workers/python/build_package.py by Dodona, licensed under the MIT License.
Modifications were made by the Tiger-Jython team to adapt it to the WebTigerPython project.

Original License:

MIT License

Copyright (c) 2021 Dodona

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
"""
import tarfile
import shutil
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from contextlib import contextmanager

# temporarily add the path to the async_parser module to sys.path to avoid importing the runner module
runner_path = (Path(__file__).parent.parent.parent /
               "src" / "python" / "runner").absolute()
sys.path.insert(0, str(runner_path))
from async_parser import Asyncifier  # nopep8
# remove the path to the async_parser module from sys.path
sys.path.pop(0)


def tarfile_filter(tar_info):
    name = tar_info.name
    if any(
        x in name for x in ["__pycache__"]
    ) or name.endswith(".pyc"):
        return None
    return tar_info


@contextmanager
def asyncify_package(package):
    """
    Converts all Python files in the given package to their asyncified versions
    and writes them to a temporary directory. Returns a context manager that
    cleans up the temporary directory after use.
    """
    src_dir = os.path.join("src", "python", package)

    with tempfile.TemporaryDirectory() as tmp_dir:
        tmp_dir_path = Path(tmp_dir)
        asyncifier = Asyncifier(randomized_name=False,
                                asyncify_outside_functions=False)

        for src_file in Path(src_dir).rglob("*"):
            dest_file = tmp_dir_path / \
                Path(*src_file.parts[src_file.parts.index(package)+1:])
            dest_file.parent.mkdir(parents=True, exist_ok=True)
            if src_file.is_file():
                if src_file.suffix == ".py":
                    with src_file.open("r") as f:
                        async_code = asyncifier.convert_to_async(f.read())
                    with dest_file.open("w") as f:
                        f.write(async_code)
                else:
                    shutil.copy2(src_file, dest_file)

        yield tmp_dir_path


def create_package(tar_package_name, packages, asyncify_packages, dependencies):
    shutil.rmtree(tar_package_name, ignore_errors=True)
    package_dest_dir = os.path.join("src", "python", tar_package_name)
    install_dependencies(dependencies, package_dest_dir)
    for package in packages:
        try:
            src_dir = os.path.join("src", "python", package)
            dest_dir = os.path.join("src", "python", tar_package_name, package)
            shutil.rmtree(dest_dir, ignore_errors=True)
            shutil.copytree(src_dir, dest_dir)
            print(package + " done")
        except Exception as e:
            # Always seems to result in a harmless permission denied error
            print(e)
            pass
    tar_name = os.path.join("src", "python", f"{tar_package_name}.tar.gz")
    tar_path = os.path.join("src", "python", tar_package_name)
    for package in asyncify_packages:
        try:
            with asyncify_package(package) as tmp_dir:
                dest_dir = os.path.join(
                    "src", "python", tar_package_name, package)
                shutil.rmtree(dest_dir, ignore_errors=True)
                shutil.copytree(tmp_dir, dest_dir)
                print(package + " done (asyncified)")
        except Exception as e:
            # Always seems to result in a harmless permission denied error
            pass
    if os.path.exists(tar_name):
        os.remove(tar_name)
    with tarfile.open(tar_name, "w:gz") as tar:
        tar.add(tar_path, arcname="",
                recursive=True, filter=tarfile_filter)
    shutil.rmtree(tar_path)


def install_dependencies(packages, out_dir):
    if not isinstance(packages, list):
        packages = [packages]
    if sys.platform == "win32":
        subprocess.check_call(
            [
                sys.executable,
                "-m",
                "pip",
                "install",
                *packages,
                "--target",
                out_dir,
                "--no-user",
            ]
        )
    else:
        subprocess.check_call(
            [sys.executable, "-m", "pip", "install", "-t", out_dir, *packages]
        )


def check_tar(tarname, out_dir="."):
    with open(tarname, "rb") as t:
        shutil.unpack_archive(tarname, out_dir, "gztar")


if __name__ == "__main__":
    create_package(
        "python_package",
        ["runner", "gturtle", "TigerPython",
            "turtle", "gpanel", "debugger", "music", "oxocard", "pyomqtt", "forbiddenfruit", "database1", "rootRobot", "JythonMusic", "gmusic"],
        ["gamegrid"],
        ["python-runner", "friendly_traceback", "asyncio",
            "asttokens", "colour", "libcst==1.1.0", "mido", "regex"],
    )
    # remove the main.py file from the package
    # above imports somehow accidentally create an empty main.py file, which causes another hotreload to start
    main_file = Path("./main.py")
    if main_file.exists():
        main_file.unlink()
    # check_tar("python_package.tar.gz.load_by_url", out_dir="test")
