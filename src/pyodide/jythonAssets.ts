import { PyodideInterface } from "pyodide";

// Loads an asset pack onto Pyodide's own local in-worker filesystem -
// unrelated to the shared workspace filesystem (see
// fileWorkerFS.ts/fileWorker.ts). Needed because gamegrid's own sprite/sound
// loading (GGSpriteStore.getSprite -> pygame.image.load, SoundPlayer's wav
// reads) does plain file I/O against real pygame/CPython, which only sees
// files actually mounted here - gpanel's own image() sprite fallback is
// unrelated (a direct HTTP fetch of the same static directory, independent
// of this local mount). Split out from the old fs_worker.ts since it's a
// self-contained concern that shouldn't entangle with the shared-filesystem
// code around it.
//

function createMissingDirsForFile(pyodide: PyodideInterface, filePath: string) {
  let parent = pyodide.PATH.dirname(filePath);
  // @ts-ignore
  if (!pyodide.FS.analyzePath(parent).exists) {
    createMissingDirsForFile(pyodide, parent);
    // @ts-ignore
    pyodide.FS.mkdir(parent);
  }
}

async function eagerLoadAsset(
  pyodide: PyodideInterface,
  assetSourceUrl: string,
  assetTargetPath: string,
) {
  let response = await fetch(assetSourceUrl);
  let buffer = new Uint8Array(await response.arrayBuffer());
  createMissingDirsForFile(pyodide, assetTargetPath);
  pyodide.FS.writeFile(assetTargetPath, buffer);
}

async function lazyLoadAsset(
  pyodide: PyodideInterface,
  assetSourceUrl: string,
  assetTargetPath: string,
) {
  let parent = pyodide.PATH.dirname(assetTargetPath);
  let filename = pyodide.PATH.basename(assetTargetPath);
  createMissingDirsForFile(pyodide, assetTargetPath);
  // @ts-ignore
  pyodide.FS.createLazyFile(parent, filename, assetSourceUrl, true, false);
}

// Plain concatenation rather than pyodide.PATH.join(): PATH.join normalizes
// repeated slashes, which mangles a "https://" prefix down to "https:/" when
// content_source_dir is a full URL (as it is for the pygame data pack).
function joinUrl(base: string, relPath: string): string {
  return base.replace(/\/$/, "") + "/" + relPath;
}

export async function loadAssets(
  pyodide: PyodideInterface,
  asset_loading_mode: string = "lazy",
  content_source_dir: string = "/assets/jython_assets/",
  assets_target_dir: string = "/",
  manifest_dir: string = content_source_dir,
) {
  //get list of available assets
  let assets_file = await fetch(
    pyodide.PATH.join(manifest_dir, "available_assets.json"),
  );
  let assets = await assets_file.json();

  // load all assets
  for (let asset of assets) {
    // fix for windows, which uses forward slashes for the file tree
    asset = asset.replace("\\", "/");
    let current_asset_source_path = joinUrl(content_source_dir, asset);
    let current_asset_target_path = pyodide.PATH.join(assets_target_dir, asset);
    if (asset_loading_mode === "eager")
      await eagerLoadAsset(
        pyodide,
        current_asset_source_path,
        current_asset_target_path,
      );
    else if (asset_loading_mode === "lazy")
      await lazyLoadAsset(
        pyodide,
        current_asset_source_path,
        current_asset_target_path,
      );
    else throw Error("Invalid asset loading mode");
  }
}
