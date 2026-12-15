#!/usr/bin/env node
/**
 * Baut eine Version aus `versions.json` als WebTigerPython und als WebEduPy und
 * legt beide auslieferbar unter `out/<umgebung>-<version>/` ab:
 *
 *   out/wtp-1-9-1/site/          die Dateien, wie Cloudflare sie ausliefert
 *   out/wtp-1-9-1/wrangler.json  der Worker dazu (Name, Adresse)
 *
 * Aufruf: `node scripts/build-version.mjs 1.9.1 <ordner-mit-dem-stand>` (oder
 * `1.9.1-eth` für eine Variante, siehe `versions.mjs`)
 *
 * Der Ordner enthält den Branch `version/<version>` (ETH-Stand plus unsere
 * Änderungen); die CI legt ihn mit `git worktree add` an. Gebaut wird, wie die
 * ETH es in `build/Dockerfile` tut: WebEduPy ist derselbe Build mit
 * `VITE_VANILLA_PYTHON=true` und `indexWEP.html` als Startseite.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { KINDS, buildName, hostname, loadVersions, workerName } from './versions.mjs';

const ROOT = resolve(new URL('..', import.meta.url).pathname);
const SIMULATOR = join(ROOT, 'simulator', 'microbit');
/** Unter diesem Pfad lädt WebTigerPython den micro:bit-Simulator (`MicrobitAndRoboticsSimulator.vue`). */
const SIMULATOR_PATH = 'microbit-sim/v/0.1';

/**
 * Die Kopfzeilen der Isolation, wie die ETH sie sendet. Ohne
 * `CORP: cross-origin` bliebe der Rahmen in der isolierten Prüfungsseite von
 * tech-exam leer; ohne COOP/COEP liefe Pyodide ohne `SharedArrayBuffer`.
 */
export const HEADERS = `/*
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Embedder-Policy: require-corp
  Cross-Origin-Resource-Policy: cross-origin
  Strict-Transport-Security: max-age=31536000
`;

/** Der Worker einer Version: nur statische Dateien, kein Code, eine eigene Adresse. */
export function wranglerConfig(kind, version) {
  return {
    name: workerName(kind, version),
    // Fest, wie in tech-exam: Ein neues Datum schaltet Verhalten um.
    compatibility_date: '2026-10-01',
    workers_dev: false,
    routes: [{ pattern: hostname(kind, version), custom_domain: true }],
    assets: {
      directory: './site',
      // Wie `try_files $uri $uri/ /index.html` in der nginx.conf der ETH.
      not_found_handling: 'single-page-application',
      // Dateien so ausliefern, wie sie heissen: Ohne das leitete Cloudflare
      // `simulator.html` auf `simulator` um, und der Service Worker des
      // Simulators legt genau `simulator.html` in seinen Cache.
      html_handling: 'none',
    },
  };
}

/** Dateien, in denen Verweise auf andere Dateien des Builds stehen können. */
const TEXT_FILE = /\.(?:js|mjs|css|html|json|webmanifest|map|txt)$/;

/**
 * Benennt die Dateien in `assets/`, deren Name ein `@` trägt (Vite nennt die
 * Pakete so: `@vue-YuOPL4FL.js`), in `at-…` um und zieht jeden Verweis darauf
 * nach. Gibt die Umbenennungen zurück.
 *
 * Warum: Cloudflare leitet `/assets/@vue-….js` auf `/assets/%40vue-….js` um,
 * und Chromium dreht sich daran im Kreis (`ERR_TOO_MANY_REDIRECTS`, am
 * 15.12.2026 auf wtp-1-9-1.tech-exam.ch) — die Seite lädt nicht. nginx bei der
 * ETH liefert die Namen, wie sie sind; `wrangler dev` auch, deshalb merkt es
 * nur der Rauchtest gegen die echte Adresse.
 *
 * @param {string} site
 * @returns {[string, string][]}
 */
export function renameAtAssets(site) {
  const assets = join(site, 'assets');
  if (!existsSync(assets)) return [];
  const renames = readdirSync(assets)
    .filter(name => name.includes('@'))
    .map(name => /** @type {[string, string]} */ ([name, name.replaceAll('@', 'at-')]));
  if (renames.length === 0) return [];
  for (const [, to] of renames) {
    if (existsSync(join(assets, to))) throw new Error(`assets/${to} gibt es schon`);
  }
  for (const [from, to] of renames) renameSync(join(assets, from), join(assets, to));

  const walk = dir => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (TEXT_FILE.test(name)) {
        const text = readFileSync(path, 'utf8');
        let next = text;
        for (const [from, to] of renames) {
          next = next.replaceAll(from, to).replaceAll(encodeURIComponent(from), to);
        }
        if (next !== text) writeFileSync(path, next);
      }
    }
  };
  walk(site);
  return renames;
}

/** Der Service Worker von WebTigerPython (vite-plugin-pwa, Workbox). */
const SERVICE_WORKER = 'serviceWorker.js';

/**
 * Setzt im Precache-Verzeichnis des Service Workers für jede Datei die
 * Prüfsumme ihres Inhalts, wie er ausgeliefert wird. Gibt zurück, wie viele
 * Einträge es sind.
 *
 * Warum: Der Service Worker speichert die Dateien im Browser und lädt eine nur
 * neu, wenn sich ihr Eintrag ändert. Die Prüfsummen rechnet Vite beim Build der
 * ETH; Dateien mit Hash im Namen (`assets/main-BEqvgC-b.js`) stehen ohne
 * Prüfsumme da, weil der Name als Fassung gilt. Ändern wir danach Inhalte
 * (`renameAtAssets` zieht Verweise nach), bleiben Name und Eintrag gleich, und
 * ein Browser, der die Seite schon kannte, nimmt die alte Fassung aus seinem
 * Speicher — am 15.12.2026 verlangte die so die längst umbenannten
 * `@vue-….js` und blieb leer. Mit der Prüfsumme des ausgelieferten Inhalts
 * holt er jede geänderte Datei neu, auch nach jeder künftigen Änderung hier.
 *
 * @param {string} site
 * @returns {number}
 */
export function refreshPrecacheRevisions(site) {
  const path = join(site, SERVICE_WORKER);
  if (!existsSync(path)) return 0;
  const text = readFileSync(path, 'utf8');
  let count = 0;
  const next = text.replace(/\{"revision":(?:null|"[^"]*"),"url":"([^"]+)"\}/g, (_, url) => {
    const file = join(site, decodeURIComponent(url));
    if (!existsSync(file)) throw new Error(`${SERVICE_WORKER} nennt ${url}, das es im Build nicht gibt`);
    count++;
    const revision = createHash('md5').update(readFileSync(file)).digest('hex');
    return JSON.stringify({ revision, url });
  });
  if (count === 0) throw new Error(`${SERVICE_WORKER}: kein Eintrag im Precache-Verzeichnis gefunden`);
  writeFileSync(path, next);
  return count;
}

/** Steckbrief unter `/reserve.json`: welcher Stand hier läuft. */
export function reserveInfo(kind, entry, sourceCommit) {
  return {
    kind,
    version: entry.version,
    ethVersion: entry.ethVersion,
    variant: entry.variant,
    ethCommit: entry.ethCommit,
    sourceCommit,
    source: `https://github.com/lukroth/webtigerpython-reserve/tree/${entry.branch}`,
  };
}

function run(cwd, command, args, env = {}) {
  console.log(`\n$ ${command} ${args.join(' ')}`);
  execFileSync(command, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
}

function setEnv(checkout, vanilla) {
  const example = readFileSync(join(checkout, '.env.example'), 'utf8');
  const env = example.replace(/^VITE_VANILLA_PYTHON=.*$/m, `VITE_VANILLA_PYTHON="${vanilla}"`);
  if (!env.includes(`VITE_VANILLA_PYTHON="${vanilla}"`)) throw new Error('.env.example ohne VITE_VANILLA_PYTHON');
  writeFileSync(join(checkout, '.env'), env);
}

function main() {
  const [version, checkoutArg] = process.argv.slice(2);
  if (!version || !checkoutArg) throw new Error('Aufruf: build-version.mjs <version> <ordner>');
  const entry = loadVersions().find(v => v.version === version);
  if (!entry) throw new Error(`Version ${version} steht nicht in versions.json`);
  const checkout = resolve(checkoutArg);
  const sourceCommit = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: checkout, encoding: 'utf8' }).trim();
  // Der Branch muss auf dem ETH-Commit aus versions.json aufsetzen, sonst
  // bauten wir einen anderen Stand, als die Liste behauptet.
  execFileSync('git', ['merge-base', '--is-ancestor', entry.ethCommit, sourceCommit], { cwd: checkout });

  // Was `npm run setup` der ETH tut und `npm run build` nicht selbst
  // nachholt; Paket, Assets und Pyodide-Pakete baut `npm run build`. Mit
  // `npm install` wie bei der ETH: Ihre Lockdatei passt nicht zu `npm ci`
  // (am 15.12.2026 fehlten Einträge). Was `npm install` an ihr ändert, wird
  // danach verworfen, damit der Stand im Branch bleibt, wie er ist.
  // Python wie im Dockerfile der ETH (Debian bookworm: 3.11). Die Version
  // entscheidet mit, welche Pakete pip holt (libcst zieht ab 3.13 pyyaml-ft
  // statt pyyaml).
  run(checkout, process.env.PYTHON ?? 'python3', ['scripts/setup_venv.py']);
  run(checkout, 'npm', ['install', '--no-audit', '--no-fund']);
  run(checkout, 'git', ['checkout', '--', 'package-lock.json']);
  run(checkout, 'npm', ['run', 'generateLicenses']);

  // Die Python-Pakete auf dem Stand der ETH-Instanz (siehe
  // `python-constraints.mjs`). Nur für den Build: Die Werkzeuge der ETH im
  // venv (`requirements.txt`) halten eigene, andere Versionen fest.
  // Eine Variante (`1.9.1-eth`) nimmt die Pakete ihres ETH-Stands.
  const constraints = join(ROOT, 'constraints', `${entry.ethVersion}.txt`);
  if (!existsSync(constraints))
    throw new Error(`${constraints} fehlt: node scripts/python-constraints.mjs ${entry.ethVersion}`);
  // Das Paket nie aus einem früheren Lauf übernehmen: `build_package.py`
  // installiert nur, was darin noch fehlt.
  rmSync(join(checkout, 'src', 'python', 'python_package.tar.gz'), { force: true });

  const index = join(checkout, 'index.html');
  const indexWtp = readFileSync(index);
  for (const kind of KINDS) {
    const vanilla = kind === 'wep';
    setEnv(checkout, String(vanilla));
    if (vanilla) cpSync(join(checkout, 'indexWEP.html'), index);
    try {
      rmSync(join(checkout, 'dist'), { recursive: true, force: true });
      run(checkout, 'npm', ['run', 'build'], { PIP_CONSTRAINT: constraints });
    } finally {
      writeFileSync(index, indexWtp);
    }

    const out = join(ROOT, 'out', buildName(kind, version));
    const site = join(out, 'site');
    rmSync(out, { recursive: true, force: true });
    mkdirSync(out, { recursive: true });
    cpSync(join(checkout, 'dist'), site, { recursive: true });
    const renamed = renameAtAssets(site);
    console.log(`assets: ${renamed.length} Dateien ohne «@» im Namen`);
    if (existsSync(join(site, SIMULATOR_PATH))) throw new Error(`${SIMULATOR_PATH} steht schon im Build der ETH`);
    cpSync(SIMULATOR, join(site, SIMULATOR_PATH), { recursive: true });
    // Zuletzt, nach jeder Änderung an den Dateien des Builds.
    console.log(`${SERVICE_WORKER}: ${refreshPrecacheRevisions(site)} Prüfsummen nach dem Inhalt`);
    writeFileSync(join(site, '_headers'), HEADERS);
    writeFileSync(join(site, 'reserve.json'), JSON.stringify(reserveInfo(kind, entry, sourceCommit), null, 2) + '\n');
    writeFileSync(join(out, 'wrangler.json'), JSON.stringify(wranglerConfig(kind, version), null, 2) + '\n');
    console.log(`\n→ ${out} (${hostname(kind, version)})`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();
