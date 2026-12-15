#!/usr/bin/env node
/**
 * Hat die ETH einen neuen Stand von WebTigerPython veröffentlicht?
 *
 * Fragt die öffentliche GitLab-API nach dem neuesten Commit auf `main` von
 * `webtp-core` und dessen Version in `package.json` und vergleicht mit
 * `versions.json`. Kein Zugang nötig, keine KI: Das Ergebnis ist eindeutig.
 *
 * Massgebend ist der Commit, nicht die Nummer — die ETH hat v1.9.1 zweimal
 * veröffentlicht (3.11. und 25.11.2026).
 *
 * In GitHub Actions schreibt das Skript `neu`, `commit`, `version`, `titel` und
 * `art` nach `$GITHUB_OUTPUT`; sonst gibt es das Ergebnis aus.
 */
import { appendFileSync } from 'node:fs';
import { loadVersions } from './versions.mjs';

export const ETH_API = 'https://gitlab.inf.ethz.ch/api/v4/projects/public-dkomm%2Fwebtp%2Fwebtp-core';

/**
 * @param {{ commit: string, version: string }} latest
 * @param {{ version: string, ethCommit: string }[]} versions
 * @returns {{ neu: false } | { neu: true, art: 'neue-version' | 'neuer-stand' }}
 *   `neuer-stand`: dieselbe Nummer wie eine gebaute Version, aber ein anderer Commit.
 */
export function compare(latest, versions) {
  if (versions.some(v => v.ethCommit === latest.commit)) return { neu: false };
  const sameNumber = versions.some(v => v.version === latest.version);
  return { neu: true, art: sameNumber ? 'neuer-stand' : 'neue-version' };
}

/** @param {typeof fetch} fetchFn */
export async function fetchLatest(fetchFn = fetch) {
  const commitsResponse = await fetchFn(`${ETH_API}/repository/commits?ref_name=main&per_page=1`);
  if (!commitsResponse.ok) throw new Error(`GitLab der ETH: ${commitsResponse.status} bei den Commits`);
  const [commit] = await commitsResponse.json();
  if (!commit?.id || !/^[0-9a-f]{40}$/.test(commit.id)) throw new Error('GitLab der ETH: kein Commit in der Antwort');
  const packageResponse = await fetchFn(`${ETH_API}/repository/files/package.json/raw?ref=${commit.id}`);
  if (!packageResponse.ok) throw new Error(`GitLab der ETH: ${packageResponse.status} bei package.json`);
  const { version } = await packageResponse.json();
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version))
    throw new Error(`GitLab der ETH: unerwartete Version «${version}»`);
  // Der Titel stammt von aussen: nur eine Zeile, gekürzt, ohne Steuerzeichen.
  const title = String(commit.title ?? '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .slice(0, 120);
  return { commit: commit.id, version, title, date: String(commit.committed_date ?? '') };
}

async function main() {
  const latest = await fetchLatest();
  const result = compare(latest, loadVersions());
  const lines = {
    neu: String(result.neu),
    art: result.neu ? result.art : '',
    commit: latest.commit,
    version: latest.version,
    titel: latest.title,
  };
  console.log(JSON.stringify({ ...lines, date: latest.date }, null, 2));
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, Object.entries(lines).map(([k, v]) => `${k}=${v}\n`).join(''));
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error(error.message);
    process.exit(1);
  });
}
