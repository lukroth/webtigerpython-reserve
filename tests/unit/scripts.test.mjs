import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HEADERS, reserveInfo, wranglerConfig } from '../../scripts/build-version.mjs';
import { compare, fetchLatest } from '../../scripts/eth-check.mjs';
import { constraintsFromDistInfos } from '../../scripts/python-constraints.mjs';
import { buildName, hostname, loadVersions, parseVersions, slug, workerName } from '../../scripts/versions.mjs';

const COMMIT = 'b537b7b4d7859289933917d1678f1eb646572d18';
const OTHER = '01d849d0000000000000000000000000000000aa';

test('versions.json selbst ist gültig', () => {
  assert.ok(loadVersions().length > 0);
});

test('parseVersions weist ab, was zu einer falschen Adresse führte', () => {
  const ok = { version: '1.9.1', ethCommit: COMMIT, branch: 'version/1.9.1' };
  assert.deepEqual(parseVersions({ versions: [ok] }), [ok]);
  assert.throws(() => parseVersions({ versions: [] }), /leer/);
  assert.throws(() => parseVersions({ versions: [{ ...ok, version: 'v1.9.1' }] }), /x\.y\.z/);
  assert.throws(() => parseVersions({ versions: [{ ...ok, ethCommit: 'b537b7b' }] }), /voller Commit/);
  assert.throws(() => parseVersions({ versions: [{ ...ok, branch: 'main' }] }), /Branch/);
  assert.throws(() => parseVersions({ versions: [ok, ok] }), /doppelt/);
});

test('Adressen und Namen', () => {
  assert.equal(slug('1.9.1'), '1-9-1');
  assert.equal(buildName('wep', '1.10.0'), 'wep-1-10-0');
  assert.equal(hostname('wtp', '1.9.1'), 'wtp-1-9-1.tech-exam.ch');
  assert.equal(workerName('wtp', '1.9.1'), 'reserve-wtp-1-9-1');
  assert.throws(() => buildName('tj', '1.9.1'), /Umgebung/);
  assert.throws(() => slug('1.9'), /Keine Version/);
});

test('der Worker einer Version: eigene Adresse, keine workers.dev-Adresse, SPA wie bei der ETH', () => {
  const config = wranglerConfig('wtp', '1.9.1');
  assert.deepEqual(config.routes, [{ pattern: 'wtp-1-9-1.tech-exam.ch', custom_domain: true }]);
  assert.equal(config.workers_dev, false);
  assert.equal(config.assets.not_found_handling, 'single-page-application');
  assert.equal(config.assets.html_handling, 'none');
  assert.equal(config.main, undefined);
});

test('die Kopfzeilen der Isolation gelten für alle Pfade', () => {
  assert.match(HEADERS, /^\/\*\n/);
  for (const header of [
    'Cross-Origin-Opener-Policy: same-origin',
    'Cross-Origin-Embedder-Policy: require-corp',
    'Cross-Origin-Resource-Policy: cross-origin',
  ]) {
    assert.ok(HEADERS.includes(`  ${header}\n`), header);
  }
});

test('reserve.json nennt Stand und Quelle', () => {
  const info = reserveInfo('wep', { version: '1.9.1', ethCommit: COMMIT, branch: 'version/1.9.1' }, OTHER);
  assert.equal(info.source, 'https://github.com/lukroth/webtigerpython-reserve/tree/version/1.9.1');
  assert.equal(info.sourceCommit, OTHER);
});

test('compare: massgebend ist der Commit, nicht die Nummer', () => {
  const versions = [{ version: '1.9.1', ethCommit: COMMIT }];
  assert.deepEqual(compare({ commit: COMMIT, version: '1.9.1' }, versions), { neu: false });
  assert.deepEqual(compare({ commit: OTHER, version: '1.9.1' }, versions), { neu: true, art: 'neuer-stand' });
  assert.deepEqual(compare({ commit: OTHER, version: '1.9.2' }, versions), { neu: true, art: 'neue-version' });
});

function fakeFetch(responses) {
  return async url => {
    const hit = Object.entries(responses).find(([part]) => url.includes(part));
    if (!hit) return new Response('nicht gefunden', { status: 404 });
    return new Response(JSON.stringify(hit[1]), { status: 200 });
  };
}

test('fetchLatest liest Commit und Version und entschärft den Titel', async () => {
  const latest = await fetchLatest(
    fakeFetch({
      '/repository/commits': [{ id: COMMIT, title: 'Update to v1.9.1\n::error::x', committed_date: '2026-11-25' }],
      '/package.json/raw': { version: '1.9.1' },
    }),
  );
  assert.deepEqual(latest, { commit: COMMIT, version: '1.9.1', title: 'Update to v1.9.1 ::error::x', date: '2026-11-25' });
});

test('fetchLatest scheitert laut statt still', async () => {
  await assert.rejects(fetchLatest(fakeFetch({})), /404/);
  await assert.rejects(
    fetchLatest(fakeFetch({ '/repository/commits': [{ id: COMMIT }], '/package.json/raw': { version: 'main' } })),
    /unerwartete Version/,
  );
});

test('constraintsFromDistInfos: nur dist-info-Ordner, als pip-Constraints, sortiert', () => {
  assert.deepEqual(
    constraintsFromDistInfos(['runner', 'stack_data-0.6.3.dist-info', 'friendly_traceback-0.7.61.dist-info', 'build_info', '']),
    ['friendly_traceback==0.7.61', 'stack_data==0.6.3'],
  );
});

test('für jede Version sind die Python-Pakete festgehalten', async () => {
  const { existsSync } = await import('node:fs');
  for (const { version } of loadVersions()) {
    assert.ok(existsSync(new URL(`../../constraints/${version}.txt`, import.meta.url)), `constraints/${version}.txt fehlt`);
  }
});
