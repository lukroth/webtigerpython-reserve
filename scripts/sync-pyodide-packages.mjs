import { mkdir, readFile, stat, writeFile } from "fs/promises";
import { dirname, join, resolve } from "path";
import { fileURLToPath } from "url";

const BLACKLIST = ["yt", "python_flint"];
const CONCURRENCY_LIMIT = 5;

async function fileExists(path) {
  try {
    const info = await stat(path);
    return info.isFile() && info.size > 0;
  } catch {
    return false;
  }
}

async function limitConcurrency(items, limit, fn) {
  const results = [];
  const executing = new Set();

  for (const item of items) {
    const p = Promise.resolve().then(() => fn(item));
    results.push(p);
    executing.add(p);

    const clean = () => executing.delete(p);
    p.then(clean, clean);

    if (executing.size >= limit) {
      await Promise.race(executing);
    }
  }
  return Promise.all(results);
}

async function main() {
  const pyodideDir = dirname(fileURLToPath(import.meta.resolve("pyodide")));
  const lockfilePath = join(pyodideDir, "pyodide-lock.json");
  const pyodidePackageJsonPath = join(pyodideDir, "package.json");

  const lockfile = JSON.parse(await readFile(lockfilePath, "utf-8"));
  const pyodidePackageJson = JSON.parse(
    await readFile(pyodidePackageJsonPath, "utf-8"),
  );

  const pyodideVersion = pyodidePackageJson.version;
  const packageIndex = lockfile.packages;

  const filesToDownload = [
    ...new Set(
      Object.values(packageIndex)
        // Shared libraries (libopenblas for scipy, ...) ship as .zip
        .filter(
          (pkg) =>
            pkg?.file_name?.endsWith(".whl") ||
            pkg?.package_type === "shared_library",
        )
        .map((pkg) => pkg.file_name)
        .filter(
          (filename) =>
            !BLACKLIST.some((blacklisted) =>
              filename.startsWith(`${blacklisted}-`),
            ),
        ),
    ),
  ];

  const targetDir = resolve(process.cwd(), "public", "pyodide");
  await mkdir(targetDir, { recursive: true });

  const baseUrl = `https://cdn.jsdelivr.net/pyodide/v${pyodideVersion}/full`;

  await limitConcurrency(
    filesToDownload,
    CONCURRENCY_LIMIT,
    async (fileName) => {
      if (await fileExists(join(targetDir, fileName))) {
        return;
      }

      const response = await fetch(`${baseUrl}/${fileName}`);
      if (!response.ok) {
        throw new Error(
          `Failed to download ${fileName}: ${response.status} ${response.statusText}`,
        );
      }

      const arrayBuffer = await response.arrayBuffer();
      const targetPath = join(targetDir, fileName);
      await writeFile(targetPath, Buffer.from(arrayBuffer));
      console.log(`Downloaded ${fileName}`);
    },
  );

  console.log(`Synced pyodided files: ${filesToDownload.length}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
