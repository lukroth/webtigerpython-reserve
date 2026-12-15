#!/usr/bin/env node
/**
 * Löscht die Worker einer Version (WebTigerPython und WebEduPy) samt ihren
 * Adressen bei Cloudflare. Aufruf über den Workflow «Adresse entfernen»:
 * `node scripts/remove.mjs 1.9.1-plus`.
 *
 * Weigert sich bei einer Version, die noch in `versions.json` steht: Die legte
 * der nächste Lauf auf main gleich wieder an.
 */
import { execFileSync } from 'node:child_process';
import { KINDS, hostname, loadVersions, slug, workerName } from './versions.mjs';

/** @param {string} version @param {{ version: string }[]} versions */
export function workersToRemove(version, versions) {
  slug(version); // wirft bei allem, was keine Version ist
  if (versions.some(v => v.version === version))
    throw new Error(`${version} steht noch in versions.json: erst dort austragen`);
  return KINDS.map(kind => ({ name: workerName(kind, version), host: hostname(kind, version) }));
}

function main() {
  const version = process.argv[2];
  if (!version) throw new Error('Aufruf: remove.mjs <version>');
  for (const name of ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID']) {
    if (!process.env[name]) throw new Error(`${name} fehlt`);
  }
  for (const { name, host } of workersToRemove(version, loadVersions())) {
    console.log(`\n→ ${host} (${name})`);
    execFileSync('npx', ['wrangler', 'delete', '--name', name], { stdio: 'inherit' });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
