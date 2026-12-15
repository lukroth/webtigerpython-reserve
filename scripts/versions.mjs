/**
 * Die Liste der gebauten Versionen (`versions.json`) und was daraus folgt:
 * Name des Workers, Adresse, Ordner des Builds.
 *
 * Jede Version gibt es zweimal, als WebTigerPython (`wtp`) und als WebEduPy
 * (`wep`), aus denselben Quellen.
 *
 * Neben dem Stand der ETH kann eine Version Varianten mit Zusätzen haben, die
 * es bei der ETH (noch) nicht gibt: `1.9.1-plus` ist der ETH-Stand 1.9.1 mit
 * den Zusätzen aus Branch `version/1.9.1-plus`, unter eigener Adresse
 * (`wtp-1-9-1-plus.tech-exam.ch`). Die Python-Pakete teilt sie mit dem
 * ETH-Stand. Jede bekommt einen eigenen Worker unter
 * eigener Adresse, eine Ebene unter `tech-exam.ch` — tiefer deckt das
 * Gratis-Zertifikat von Cloudflare nicht ab.
 */
import { readFileSync } from 'node:fs';

export const KINDS = /** @type {const} */ (['wtp', 'wep']);
export const ZONE = 'tech-exam.ch';

/** `1.9.1` oder mit Variante `1.9.1-plus`; die Variante nur aus Kleinbuchstaben. */
const VERSION_PATTERN = /^(\d+\.\d+\.\d+)(?:-([a-z]+))?$/;
const COMMIT_PATTERN = /^[0-9a-f]{40}$/;

/**
 * Prüft die Liste und gibt ihre Einträge zurück. Wirft bei allem, was später
 * still zu einer falschen Adresse oder einem falschen Stand führen würde.
 *
 * @param {unknown} data
 * @returns {{ version: string, ethVersion: string, variant: string | null, ethCommit: string, branch: string }[]}
 */
export function parseVersions(data) {
  const list = /** @type {{ versions?: unknown }} */ (data)?.versions;
  if (!Array.isArray(list) || list.length === 0) throw new Error('versions.json: «versions» fehlt oder ist leer');
  const seen = new Set();
  const entries = list.map((entry, index) => {
    const { version, ethCommit, branch } = entry ?? {};
    if (typeof version !== 'string' || !VERSION_PATTERN.test(version))
      throw new Error(`versions.json[${index}]: Version «${version}» ist nicht x.y.z (oder x.y.z-variante)`);
    if (typeof ethCommit !== 'string' || !COMMIT_PATTERN.test(ethCommit))
      throw new Error(`versions.json[${index}]: ethCommit muss ein voller Commit sein`);
    if (branch !== `version/${version}`) throw new Error(`versions.json[${index}]: Branch muss «version/${version}» heissen`);
    if (seen.has(version)) throw new Error(`versions.json: Version ${version} steht doppelt`);
    seen.add(version);
    return { version, ethVersion: ethVersion(version), variant: variant(version), ethCommit, branch };
  });
  // Eine Variante setzt auf denselben ETH-Stand wie ihre Version, sonst
  // trüge sie deren Nummer zu Unrecht.
  for (const entry of entries) {
    const base = entries.find(other => other.version === entry.ethVersion);
    if (entry.variant && base && base.ethCommit !== entry.ethCommit)
      throw new Error(`versions.json: ${entry.version} setzt auf einen anderen ETH-Commit als ${base.version}`);
  }
  return entries;
}

/** `1.9.1-plus` → `1.9.1`: der Stand der ETH, auf den eine Version setzt. */
export function ethVersion(version) {
  const match = VERSION_PATTERN.exec(version);
  if (!match) throw new Error(`Keine Version: ${version}`);
  return match[1];
}

/** `1.9.1-plus` → `plus`, `1.9.1` → `null`. */
export function variant(version) {
  const match = VERSION_PATTERN.exec(version);
  if (!match) throw new Error(`Keine Version: ${version}`);
  return match[2] ?? null;
}

/** @param {string} [path] */
export function loadVersions(path = new URL('../versions.json', import.meta.url)) {
  return parseVersions(JSON.parse(readFileSync(path, 'utf8')));
}

/** `1.9.1` → `1-9-1`, `1.9.1-plus` → `1-9-1-plus`: Punkte gehen in einem Hostnamen nur als Trenner der Ebenen. */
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
