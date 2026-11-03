import {
  getLibrary,
  listLibraries,
  type Device,
} from "@tigerpython/robotics-libraries";

/**
 * The bundled robot libraries for a device, as module name -> source.
 *
 * Goes through the package's listLibraries()/getLibrary() accessors rather
 * than its exported library maps: the accessors are the stable contract, so
 * how the package organises its data underneath can change without breaking
 * us.
 *
 * Returns a fresh object on every call. Callers own what they get back and
 * treat it as mutable - calliope3 rewrites entries in place - so handing out
 * a shared reference would leak edits between devices.
 */
export function libraryMap(device: Device): Record<string, string> {
  return Object.fromEntries(
    listLibraries(device).map((name) => [name, getLibrary(device, name)]),
  );
}
