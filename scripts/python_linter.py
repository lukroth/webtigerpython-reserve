import autopep8
import subprocess
import os


def format_python_file(file_path):
    file_path = os.path.abspath(
        f"{file_path}")

    try:
        with open(file_path, "r", encoding='utf-8') as f:
            content = f.read()

        fixed_content = autopep8.fix_code(content)

        with open(file_path, "w", encoding='utf-8') as f:
            f.write(fixed_content)

        print(f"Formatted: {file_path}")
        return True

    except UnicodeDecodeError:
        print(f"Skipping {file_path} due to encoding issues")
    except FileNotFoundError:
        print(f"File not found: {file_path}")
    except Exception as e:
        print(f"An error occurred while processing {file_path}: {e}")
    return False


def formatAddedFiles():
    result = subprocess.run(
        ["git", "diff", "--cached", "--name-only"],
        capture_output=True,
        text=True,
        check=True
    )
    paths = result.stdout.splitlines()
    print(paths)
    for file_path in paths:
        if "/robotics_libraries/" in file_path or "/TigerPython-Parser/":
            continue
        elif file_path.endswith(".py"):
            formatted = format_python_file(file_path)
            if formatted:
                subprocess.run(
                    ["git", "add", file_path], check=True)
                print(file_path)


formatAddedFiles()
