import { init } from "license-checker-rseidelsohn";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import YAML from "yaml";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..", "..");
const outFile = path.join(
  root,
  "src",
  "ui",
  "Infopage",
  "thirdPartyLicenses.yaml",
);

init(
  {
    start: root,
    production: true,
    excludePrivatePackages: true,
  },
  (err, packages) => {
    if (err) {
      console.error(err);
      process.exit(1);
    }

    const entries = Object.entries(packages)
      .filter(([key]) => !key.startsWith("wtp@"))
      .map(([key, info]) => {
        const lastAt = key.lastIndexOf("@");
        const name = key.slice(0, lastAt);
        const version = key.slice(lastAt + 1);
        let licenseText = null;
        if (info.licenseFile && fs.existsSync(info.licenseFile)) {
          licenseText = fs.readFileSync(info.licenseFile, "utf-8");
        }
        return {
          name,
          version,
          license: info.licenses ?? "UNKNOWN",
          repository: info.repository ?? null,
          licenseText,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    fs.writeFileSync(outFile, YAML.stringify(entries));
    console.log(`Wrote ${entries.length} entries to ${outFile}`);
  },
);
