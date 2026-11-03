import json
from typing import List
from pathlib import Path


def get_assets(path: Path, files_to_ignore: List[str] = []):
    assets = []
    for file in path.rglob("*"):
        if file.is_file() and file.name not in files_to_ignore:
            assets.append(file.relative_to(path))
    return assets


def write_assets_to_json(assets, path: Path):
    assets = [str(asset) for asset in assets]
    with open(path, "w") as f:
        json.dump(assets, f)


def main():
    assets = get_assets(Path("./public/assets/jython_assets"),
                        files_to_ignore=["available_assets.json"])
    write_assets_to_json(assets, Path(
        "./public/assets/jython_assets/available_assets.json"))


if __name__ == "__main__":
    main()
