import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HEADERS, refreshPrecacheRevisions, renameAtAssets, reserveInfo, wranglerConfig } from '../../scripts/build-version.mjs';
import { compare, fetchLatest } from '../../scripts/eth-check.mjs';
import { constraintsFromDistInfos } from '../../scripts/python-constraints.mjs';
import {
  buildName,
  ethVersion,
  hostname,
  loadVersions,
  parseVersions,
  slug,
  variant,
  workerName,
} from '../../scripts/versions.mjs';

const COMMIT = 'b537b7b4d7859289933917d1678f1eb646572d18';
const OTHER = '01d849d0000000000000000000000000000000aa';

test('versions.json selbst ist gültig', () => {
  assert.ok(loadVersions().length > 0);
});

test('parseVersions weist ab, was zu einer falschen Adresse führte', () => {
  const ok = { version: '1.9.1', ethCommit: COMMIT, branch: 'version/1.9.1' };
  assert.deepEqual(parseVersions({ versions: [ok] }), [{ ...ok, ethVersion: '1.9.1', variant: null }]);
  assert.throws(() => parseVersions({ versions: [] }), /leer/);
  assert.throws(() => parseVersions({ versions: [{ ...ok, version: 'v1.9.1' }] }), /x\.y\.z/);
  assert.throws(() => parseVersions({ versions: [{ ...ok, ethCommit: 'b537b7b' }] }), /voller Commit/);
  assert.throws(() => parseVersions({ versions: [{ ...ok, branch: 'main' }] }), /Branch/);
  assert.throws(() => parseVersions({ versions: [ok, ok] }), /doppelt/);
  assert.throws(() => parseVersions({ versions: [{ ...ok, version: '1.9.1-Eth', branch: 'version/1.9.1-Eth' }] }), /x\.y\.z/);
});

test('eine Variante: eigener Branch, Pakete und ETH-Commit ihrer Version', () => {
  const base = { version: '1.9.1', ethCommit: COMMIT, branch: 'version/1.9.1' };
  const variante = { version: '1.9.1-eth', ethCommit: COMMIT, branch: 'version/1.9.1-eth' };
  assert.deepEqual(parseVersions({ versions: [base, variante] })[1], { ...variante, ethVersion: '1.9.1', variant: 'eth' });
  assert.throws(() => parseVersions({ versions: [base, { ...variante, branch: 'version/1.9.1' }] }), /Branch/);
  assert.throws(() => parseVersions({ versions: [base, { ...variante, ethCommit: OTHER }] }), /anderen ETH-Commit/);
  assert.equal(ethVersion('1.10.0-eth'), '1.10.0');
  assert.equal(variant('1.10.0-eth'), 'eth');
  assert.equal(variant('1.10.0'), null);
});

test('Adressen und Namen', () => {
  assert.equal(slug('1.9.1'), '1-9-1');
  assert.equal(buildName('wep', '1.10.0'), 'wep-1-10-0');
  assert.equal(hostname('wtp', '1.9.1'), 'wtp-1-9-1.tech-exam.ch');
  assert.equal(workerName('wtp', '1.9.1'), 'reserve-wtp-1-9-1');
  assert.equal(hostname('wtp', '1.9.1-eth'), 'wtp-1-9-1-eth.tech-exam.ch');
  assert.equal(workerName('wep', '1.9.1-eth'), 'reserve-wep-1-9-1-eth');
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
  const entry = parseVersions({
    versions: [{ version: '1.9.1-eth', ethCommit: COMMIT, branch: 'version/1.9.1-eth' }],
  })[0];
  const info = reserveInfo('wep', entry, OTHER);
  assert.equal(info.source, 'https://github.com/lukroth/webtigerpython-reserve/tree/version/1.9.1-eth');
  assert.equal(info.ethVersion, '1.9.1');
  assert.equal(info.variant, 'eth');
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
  for (const { ethVersion } of loadVersions()) {
    assert.ok(
      existsSync(new URL(`../../constraints/${ethVersion}.txt`, import.meta.url)),
      `constraints/${ethVersion}.txt fehlt`,
    );
  }
});

test('renameAtAssets: keine «@» in Dateinamen, alle Verweise nachgezogen', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const site = mkdtempSync(join(tmpdir(), 'site-'));
  mkdirSync(join(site, 'assets'));
  writeFileSync(join(site, 'index.html'), '<link href="/assets/@mdi-A.css"><script src="/assets/main-B.js"></script>');
  writeFileSync(join(site, 'assets', 'main-B.js'), 'import("./@vue-C.js");import "./@vue-flow-D.js";fetch("%40vue-C.js")');
  writeFileSync(join(site, 'assets', '@vue-C.js'), 'export {}');
  writeFileSync(join(site, 'assets', '@vue-flow-D.js'), 'import "./@vue-C.js"');
  writeFileSync(join(site, 'assets', '@mdi-A.css'), '');
  writeFileSync(join(site, 'serviceWorker.js'), '[{"url":"assets/@vue-C.js"}]');
  writeFileSync(join(site, 'bild@2x.png'), 'binär');

  const renamed = renameAtAssets(site);
  assert.equal(renamed.length, 3);
  assert.deepEqual(readdirSync(join(site, 'assets')).sort(), ['at-mdi-A.css', 'at-vue-C.js', 'at-vue-flow-D.js', 'main-B.js']);
  assert.equal(
    readFileSync(join(site, 'assets', 'main-B.js'), 'utf8'),
    'import("./at-vue-C.js");import "./at-vue-flow-D.js";fetch("at-vue-C.js")',
  );
  assert.equal(readFileSync(join(site, 'assets', 'at-vue-flow-D.js'), 'utf8'), 'import "./at-vue-C.js"');
  assert.match(readFileSync(join(site, 'index.html'), 'utf8'), /assets\/at-mdi-A\.css/);
  assert.equal(readFileSync(join(site, 'serviceWorker.js'), 'utf8'), '[{"url":"assets/at-vue-C.js"}]');
  // Nur assets/: Anderes bleibt, wie es ist.
  assert.ok(readdirSync(site).includes('bild@2x.png'));
  assert.deepEqual(renameAtAssets(site), []);
});

test('refreshPrecacheRevisions: Prüfsumme nach dem ausgelieferten Inhalt', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, readFileSync } = await import('node:fs');
  const { createHash } = await import('node:crypto');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const md5 = text => createHash('md5').update(text).digest('hex');
  const site = mkdtempSync(join(tmpdir(), 'site-'));
  mkdirSync(join(site, 'assets'));
  writeFileSync(join(site, 'index.html'), '<script src="./assets/main-B.js"></script>');
  writeFileSync(join(site, 'assets', 'main-B.js'), 'import "./at-vue-C.js"');
  writeFileSync(
    join(site, 'serviceWorker.js'),
    'precache([{"revision":"alt","url":"index.html"},{"revision":null,"url":"assets/main-B.js"}]);',
  );

  assert.equal(refreshPrecacheRevisions(site), 2);
  assert.equal(
    readFileSync(join(site, 'serviceWorker.js'), 'utf8'),
    `precache([{"revision":"${md5('<script src="./assets/main-B.js"></script>')}","url":"index.html"},` +
      `{"revision":"${md5('import "./at-vue-C.js"')}","url":"assets/main-B.js"}]);`,
  );

  // Ein Eintrag ohne Datei ist ein Fehler im Build, kein stilles Überspringen.
  writeFileSync(join(site, 'serviceWorker.js'), '[{"revision":null,"url":"assets/fehlt.js"}]');
  assert.throws(() => refreshPrecacheRevisions(site), /fehlt\.js/);
});

test('remove.mjs: nur Versionen, die nicht mehr in versions.json stehen', async () => {
  const { workersToRemove } = await import('../../scripts/remove.mjs');
  const versions = [{ version: '1.9.1' }, { version: '1.9.1-eth' }];
  assert.deepEqual(workersToRemove('1.9.1-plus', versions), [
    { name: 'reserve-wtp-1-9-1-plus', host: 'wtp-1-9-1-plus.tech-exam.ch' },
    { name: 'reserve-wep-1-9-1-plus', host: 'wep-1-9-1-plus.tech-exam.ch' },
  ]);
  assert.throws(() => workersToRemove('1.9.1', versions), /noch in versions\.json/);
  assert.throws(() => workersToRemove('1.9', versions), /Keine Version/);
});
