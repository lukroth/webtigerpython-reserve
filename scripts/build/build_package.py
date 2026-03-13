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
import fnmatch
import time
import datetime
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


def create_package(tar_package_name, packages, asyncify_packages, dependencies, exclude_dependencies):
    """ installs and builds libraries and bundles it in a compressed file

    tar_package_name -- file name of the package
    packages -- name of the local libraries
    asyncify_packages -- name of the local packages that have to be asyncified
    dependencies -- PyPI package dependencies
    exclude_dependencies -- PyPI package dependencies to explicitly remove from the package (e.g., because they got installed as a dependency of another package, but would overwrite the Pyodide built-in version)
    """
    start_timer = time.time()
    shutil.rmtree(tar_package_name, ignore_errors=True)
    package_dest_dir = os.path.join("src", "python", tar_package_name)
    package_path = Path(package_dest_dir + ".tar.gz")
    package_exists = package_path.exists()
    if package_exists:
        tar = tarfile.open(package_path)
        tar.extractall(package_dest_dir)
        tar.close()
    try:
        file_build_info = open(os.path.join(
            package_dest_dir, "build_info"), "r")
        last_build_time = file_build_info.read()
        file_build_info.close()
        if last_build_time == "":
            last_build_time = 0
    except:
        last_build_time = 0
    float_last_build_time = float(last_build_time)
    build_timestamp = datetime.datetime.fromtimestamp(float_last_build_time)
    print(build_timestamp, type(build_timestamp))
    install_dependencies(dependencies, package_dest_dir)
    uninstall_dependencies(exclude_dependencies, package_dest_dir)
    for package in packages:
        src_dir = os.path.join("src", "python", package)
        files = os.listdir(src_dir)
        need_package = False
        for file in files:
            if float_last_build_time < os.path.getmtime(os.path.join(src_dir, file)):
                try:
                    dest_dir = os.path.join(
                        "src", "python", tar_package_name, package)
                    shutil.rmtree(dest_dir, ignore_errors=True)
                    shutil.copytree(src_dir, dest_dir)
                    print(package + " done")
                    need_package = True
                    break

                except Exception as e:
                    # Always seems to result in a harmless permission denied error
                    print(e)
                    pass
        if not need_package:
            print("no build needed for: ", package)
    tar_name = os.path.join("src", "python", f"{tar_package_name}.tar.gz")
    tar_path = os.path.join("src", "python", tar_package_name)
    for package in asyncify_packages:
        src_dir = os.path.join("src", "python", package)
        files = os.listdir(src_dir)
        need_package = False
        for file in files:
            if float_last_build_time < os.path.getmtime(os.path.join(src_dir, file)):
                try:
                    with asyncify_package(package) as tmp_dir:
                        dest_dir = os.path.join(
                            "src", "python", tar_package_name, package)
                        shutil.rmtree(dest_dir, ignore_errors=True)
                        shutil.copytree(tmp_dir, dest_dir)
                        print(package + " done (asyncified)")
                        need_package = True
                        break
                except Exception as e:
                    # Always seems to result in a harmless permission denied error
                    pass
        if not need_package:
            print("no build needed for: ", package)
    if os.path.exists(tar_name):
        os.remove(tar_name)
    file_build_info = open(os.path.join(package_dest_dir, "build_info"), "w")
    file_build_info.write(str(time.time()))
    file_build_info.close()

    with tarfile.open(tar_name, "w:gz") as tar:
        tar.add(tar_path, arcname="",
                recursive=True, filter=tarfile_filter)
    shutil.rmtree(tar_path)
    end_timer = time.time()
    print("build time in ms: ", end_timer - start_timer)


def install_dependencies(packages, out_dir):
    """ download packages from PyPI and saves them to folder if needed

    packages -- list of packages
    out_dir -- path to save packages

    """
    if not isinstance(packages, list):
        packages = [packages]
    needed_packages = []
    try:
        existing_packages = os.listdir(out_dir)
    except:
        existing_packages = []
    for p in packages:
        package_matches = fnmatch.filter(existing_packages, p + "*")
        if len(package_matches) == 0:
            needed_packages.append(p)
    if len(needed_packages) == 0:
        print("no packages needed")
        return

    if sys.platform == "win32":
        subprocess.check_call(
            [
                sys.executable,
                "-m",
                "pip",
                "install",
                *needed_packages,
                "--target",
                out_dir,
                "--no-user",
            ]
        )
    else:
        subprocess.check_call(
            [sys.executable, "-m", "pip", "install",
                "-t", out_dir, *needed_packages]
        )
    print("installed packages: ", *needed_packages)


def uninstall_dependencies(packages, out_dir):
    if not isinstance(packages, list):
        packages = [packages]
    for package in packages:
        # get RECORD of the package from the dist-info directory
        search_pattern = f"{package}-*.dist-info"
        dist_info_dir = next((Path(out_dir).glob(search_pattern)), None)
        if dist_info_dir is None:
            print(f"Package {package} not found in {out_dir}")
            continue
        print(f"Uninstalling {package} from {dist_info_dir}")
        record_file = dist_info_dir / "RECORD"
        if not record_file.exists():
            print(
                f"RECORD file not found in {dist_info_dir}, skipping uninstallation for {package}")
            continue
        with record_file.open("r") as f:
            lines = f.readlines()
        directories = set()
        for line in lines:
            # remove the file from the out_dir
            file_path = Path(out_dir) / line.split(",")[0]
            directories.add(file_path.parent)
            if file_path.exists():
                file_path.unlink()
        # remove any empty directories
        for directory in directories:
            if directory.exists() and not any(directory.iterdir()):
                directory.rmdir()


def check_tar(tarname, out_dir="."):
    with open(tarname, "rb") as t:
        shutil.unpack_archive(tarname, out_dir, "gztar")


if __name__ == "__main__":
    create_package(
        "python_package",
        ["runner", "gturtle", "TigerPython",
            "turtle", "gpanel", "debugger", "music", "oxocard", "pyomqtt", "forbiddenfruit", "database1", "rootRobot", "JythonMusic", "gmusic", "java"],
        ["gamegrid", "soundsystem"],
        ["python_runner", "friendly_traceback", "asyncio",
            "asttokens", "colour", "libcst<=1.8.3", "mido", "regex"],
        []
    )
    # remove the main.py file from the package
    # above imports somehow accidentally create an empty main.py file, which causes another hotreload to start
    main_file = Path("./main.py")
    if main_file.exists():
        main_file.unlink()
    # check_tar("python_package.tar.gz.load_by_url", out_dir="test")
