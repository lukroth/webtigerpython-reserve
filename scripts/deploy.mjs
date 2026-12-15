#!/usr/bin/env node
/**
 * Liefert jeden Build aus `out/` als eigenen Worker an Cloudflare aus.
 *
 * Jede Version ist ein eigener Worker mit eigener Adresse
 * (`wtp-1-9-1.tech-exam.ch`); `wrangler deploy` legt die Adresse samt
 * Zertifikat beim ersten Mal selbst an. Ein erneuter Deploy einer
 * unveränderten Version lädt nichts hoch (Cloudflare vergleicht die Dateien).
 *
 * Aufruf: `node scripts/deploy.mjs [version]` — ohne Version alle aus
 * `versions.json`. Braucht `CLOUDFLARE_API_TOKEN` und `CLOUDFLARE_ACCOUNT_ID`.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { KINDS, buildName, hostname, loadVersions } from './versions.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname);

for (const name of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']) {
  if (!process.env[name]) {
    console.error(`${name} fehlt. Einrichtung: README.md → «Einmalig einrichten».`);
    process.exit(1);
  }
}

const only = process.argv[2];
const versions = loadVersions().filter(v => !only || v.version === only);
if (versions.length === 0) throw new Error(`Version ${only} steht nicht in versions.json`);

for (const { version } of versions) {
  for (const kind of KINDS) {
    const config = join(ROOT, 'out', buildName(kind, version), 'wrangler.json');
    if (!existsSync(config)) throw new Error(`Build fehlt: ${config}`);
    console.log(`\n→ ${hostname(kind, version)}`);
    execFileSync('npx', ['wrangler', 'deploy', '--config', config], { cwd: ROOT, stdio: 'inherit' });
  }
}
