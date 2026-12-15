#!/usr/bin/env node
/**
 * Hält die Python-Pakete einer Version auf dem Stand fest, mit dem die ETH sie
 * ausliefert.
 *
 * Das Build-Skript der ETH (`scripts/build/build_package.py`) installiert
 * seine PyPI-Pakete ohne Versionsangabe. Wer später baut, bekommt also, was
 * PyPI dann gerade hat — am 15.12.2026 war das ein `friendly_traceback` 0.7.63
 * ohne Code, und Python startete nicht mehr. Die laufende Instanz der ETH trug
 * 0.7.61.
 *
 * Dieses Skript liest aus dem ausgelieferten Python-Paket einer Instanz der
 * ETH (`python_package.tar-*.gz`) die Versionen ab und schreibt sie als
 * pip-Constraints nach `constraints/<version>.txt`. `build-version.mjs` gibt
 * die Datei über `PIP_CONSTRAINT` an jeden pip-Aufruf der ETH weiter.
 *
 * Aufruf: `node scripts/python-constraints.mjs 1.9.1 [https://webtigerpython.ethz.ch]`
 * Nur sinnvoll, solange die Instanz diese Version ausliefert.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** `friendly_traceback-0.7.61.dist-info` → `friendly_traceback==0.7.61` */
export function constraintsFromDistInfos(names) {
  return names
    .map(name => /^(.+?)-([^-]+)\.dist-info$/.exec(name))
    .filter(Boolean)
    .map(([, pkg, version]) => `${pkg}==${version}`)
    .sort((a, b) => a.localeCompare(b));
}

async function text(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.text();
}

async function main() {
  const [version, instance = 'https://webtigerpython.ethz.ch'] = process.argv.slice(2);
  if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) throw new Error('Aufruf: python-constraints.mjs <version> [instanz]');

  // Startseite → Skripte → der Worker, der das Paket lädt → das Paket.
  const index = await text(`${instance}/`);
  const scripts = [...index.matchAll(/assets\/[\w.-]+\.js/g)].map(m => m[0]);
  let packageName = null;
  const seen = new Set();
  const queue = [...scripts];
  while (queue.length > 0 && !packageName) {
    const script = queue.shift();
    if (seen.has(script)) continue;
    seen.add(script);
    const body = await text(`${instance}/${script}`);
    packageName = /python_package\.tar-[\w-]+\.gz/.exec(body)?.[0] ?? null;
    for (const m of body.matchAll(/"(?:\.\/)?([\w.-]*worker[\w.-]*\.js)"/g)) queue.push(`assets/${m[1]}`);
  }
  if (!packageName) throw new Error('Python-Paket der Instanz nicht gefunden');

  const dir = mkdtempSync(join(tmpdir(), 'wtp-pkg-'));
  try {
    const archive = join(dir, 'paket.tgz');
    const response = await fetch(`${instance}/assets/${packageName}`);
    if (!response.ok) throw new Error(`${packageName}: ${response.status}`);
    writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
    const listing = execFileSync('tar', ['tzf', archive], { encoding: 'utf8' });
    const distInfos = [...new Set(listing.split('\n').map(line => line.replace(/^\/+/, '').split('/')[0]))];
    const lines = constraintsFromDistInfos(distInfos);
    if (lines.length === 0) throw new Error('Keine Pakete im Python-Paket gefunden');
    const out = new URL(`../constraints/${version}.txt`, import.meta.url);
    writeFileSync(
      out,
      `# Python-Pakete von WebTigerPython ${version}, abgelesen am ${new Date().toISOString().slice(0, 10)}\n` +
        `# aus ${instance}/assets/${packageName} (scripts/python-constraints.mjs).\n` +
        lines.join('\n') +
        '\n',
    );
    console.log(`${out.pathname}\n${lines.join('\n')}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}
