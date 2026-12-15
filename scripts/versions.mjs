/**
 * Die Liste der gebauten Versionen (`versions.json`) und was daraus folgt:
 * Name des Workers, Adresse, Ordner des Builds.
 *
 * Jede Version gibt es zweimal, als WebTigerPython (`wtp`) und als WebEduPy
 * (`wep`), aus denselben Quellen. Jede bekommt einen eigenen Worker unter
 * eigener Adresse, eine Ebene unter `tech-exam.ch` — tiefer deckt das
 * Gratis-Zertifikat von Cloudflare nicht ab.
 */
import { readFileSync } from 'node:fs';

export const KINDS = /** @type {const} */ (['wtp', 'wep']);
export const ZONE = 'tech-exam.ch';

const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;
const COMMIT_PATTERN = /^[0-9a-f]{40}$/;

/**
 * Prüft die Liste und gibt ihre Einträge zurück. Wirft bei allem, was später
 * still zu einer falschen Adresse oder einem falschen Stand führen würde.
 *
 * @param {unknown} data
 * @returns {{ version: string, ethCommit: string, branch: string }[]}
 */
export function parseVersions(data) {
  const list = /** @type {{ versions?: unknown }} */ (data)?.versions;
  if (!Array.isArray(list) || list.length === 0) throw new Error('versions.json: «versions» fehlt oder ist leer');
  const seen = new Set();
  return list.map((entry, index) => {
    const { version, ethCommit, branch } = entry ?? {};
    if (typeof version !== 'string' || !VERSION_PATTERN.test(version))
      throw new Error(`versions.json[${index}]: Version «${version}» ist nicht x.y.z`);
    if (typeof ethCommit !== 'string' || !COMMIT_PATTERN.test(ethCommit))
      throw new Error(`versions.json[${index}]: ethCommit muss ein voller Commit sein`);
    if (branch !== `version/${version}`) throw new Error(`versions.json[${index}]: Branch muss «version/${version}» heissen`);
    if (seen.has(version)) throw new Error(`versions.json: Version ${version} steht doppelt`);
    seen.add(version);
    return { version, ethCommit, branch };
  });
}

/** @param {string} [path] */
export function loadVersions(path = new URL('../versions.json', import.meta.url)) {
  return parseVersions(JSON.parse(readFileSync(path, 'utf8')));
}

/** `1.9.1` → `1-9-1`: Punkte gehen in einem Hostnamen nur als Trenner der Ebenen. */
export function slug(version) {
  if (!VERSION_PATTERN.test(version)) throw new Error(`Keine Version: ${version}`);
  return version.replaceAll('.', '-');
}

/** `wtp`, `1.9.1` → `wtp-1-9-1` (Ordner des Builds und Teil der Adresse). */
export function buildName(kind, version) {
  if (!KINDS.includes(kind)) throw new Error(`Unbekannte Umgebung: ${kind}`);
  return `${kind}-${slug(version)}`;
}

/** `wtp`, `1.9.1` → `wtp-1-9-1.tech-exam.ch` */
export function hostname(kind, version) {
  return `${buildName(kind, version)}.${ZONE}`;
}

/** Name des Workers im Cloudflare-Konto, mit Präfix, damit er neben `tech-exam` erkennbar bleibt. */
export function workerName(kind, version) {
  return `reserve-${buildName(kind, version)}`;
}
