import { createHash } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { BUILDS, portOf } from '../../playwright.config';

const HARNESS = 'http://localhost:8790';

type Message = { type: string; data?: unknown };

async function messages(page: Page): Promise<Message[]> {
  return page.evaluate(() => (window as unknown as { __messages: Message[] }).__messages);
}

/**
 * `main.py` aus einer Antwort `files` — als Liste oder als Objekt nach
 * Dateinamen, wie `extractMainPy` in tech-exam (`src/utils/wtjProtocol.ts`).
 */
function mainPy(data: unknown): string | null {
  if (Array.isArray(data)) {
    const file = data.find((f: { name?: string }) => f?.name === 'main.py');
    return typeof file?.data === 'string' ? file.data : null;
  }
  const entry = (data as Record<string, { data?: unknown }> | null)?.['main.py'];
  return typeof entry?.data === 'string' ? entry.data : null;
}

async function waitForMessage(page: Page, predicate: (m: Message) => boolean, label: string) {
  await expect
    .poll(async () => (await messages(page)).some(predicate), { message: `Nachricht «${label}» bleibt aus` })
    .toBe(true);
}

for (const build of BUILDS) {
  const origin = `http://localhost:${portOf(build)}`;
  const kind = build.slice(0, 3);

  test.describe(build, () => {
    test('liefert die Kopfzeilen der Isolation, den Simulator und den Steckbrief', async ({ request }) => {
      for (const path of ['/', '/microbit-sim/v/0.1/simulator.html', '/microbit-sim/v/0.1/build/firmware.wasm']) {
        const response = await request.get(origin + path);
        expect(response.status(), path).toBe(200);
        expect(response.url(), `${path} ohne Umleitung`).toBe(origin + path);
        const headers = response.headers();
        expect(headers['cross-origin-opener-policy'], path).toBe('same-origin');
        expect(headers['cross-origin-embedder-policy'], path).toBe('require-corp');
        expect(headers['cross-origin-resource-policy'], path).toBe('cross-origin');
      }
      const info = await (await request.get(`${origin}/reserve.json`)).json();
      expect(info.kind).toBe(kind);
      expect(info.source).toContain('github.com/lukroth/webtigerpython-reserve');
    });

    test('lädt keine Datei mit «@» im Namen (Cloudflare leitet sie im Kreis um)', async ({ page }) => {
      const requested: string[] = [];
      page.on('request', r => requested.push(new URL(r.url()).pathname));
      await page.goto(origin + '/');
      await page.waitForLoadState('load');
      expect(requested.length).toBeGreaterThan(1);
      expect(requested.filter(path => path.includes('@') || path.includes('%40'))).toEqual([]);
    });

    test('der Service Worker kennt jede Datei mit der Prüfsumme ihres Inhalts', async ({ request }) => {
      // Sonst behält ein Browser, der die Seite schon kannte, eine Fassung,
      // die wir beim Build geändert haben (15.12.2026: leere Umgebung).
      const sw = await (await request.get(`${origin}/serviceWorker.js`)).text();
      const entries = [...sw.matchAll(/\{"revision":(null|"[^"]*"),"url":"([^"]+)"\}/g)].map(m => ({
        revision: JSON.parse(m[1]) as string | null,
        url: m[2],
      }));
      expect(entries.length).toBeGreaterThan(10);
      const wrong: string[] = [];
      for (const { revision, url } of entries) {
        const body = await (await request.get(`${origin}/${url}`)).body();
        if (revision !== createHash('md5').update(body).digest('hex')) wrong.push(url);
      }
      expect(wrong).toEqual([]);
    });

    test('zeigt keine Logos der ETH und ihrer Partner', async ({ request }) => {
      const html = await (await request.get(origin + '/')).text();
      expect(html).toContain(kind === 'wep' ? '<title>WebEduPy</title>' : '<title>WebTigerPython</title>');
      for (const logo of ['ethz_logo_black.svg', 'algodi-logo-de.png', 'abz-web-logo.png', 'klett-logo.svg']) {
        // Unbekannte Pfade fallen auf die Startseite zurück (wie bei der ETH):
        // Ein Logo ist weg, wenn statt eines Bildes HTML kommt.
        const response = await request.get(`${origin}/assets/img/${logo}`);
        expect(response.headers()['content-type'], logo).toContain('text/html');
      }
    });

    test('spricht eingebettet das Protokoll von tech-exam: Dateien, Ausführen, Ausgabe', async ({ page }) => {
      await page.goto(`${HARNESS}/?origin=${encodeURIComponent(origin)}`);
      expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
      await waitForMessage(page, m => m.type === 'pythonReady', 'pythonReady');

      const code = 'print(6 * 7)\n';
      // Wie tech-exam (`WTJ_CODE_CONFIRM_ATTEMPTS`): Dateien schicken und
      // nachfragen, bis die IDE sie bestätigt — sie übernimmt sie nicht sofort.
      await expect
        .poll(
          async () => {
            await page.evaluate(c => {
              const send = (window as unknown as { __send: (m: Message) => void }).__send;
              send({ type: 'files', data: [{ name: 'main.py', data: c }] });
              send({ type: 'get_files' });
            }, code);
            await page.waitForTimeout(500);
            return (await messages(page)).some(m => m.type === 'files' && mainPy(m.data) === code);
          },
          { message: 'Nachricht «files mit main.py» bleibt aus', intervals: [500] },
        )
        .toBe(true);

      await page.evaluate(() => (window as unknown as { __send: (m: Message) => void }).__send({ type: 'run_code' }));
      await waitForMessage(page, m => m.type === 'output' && String(m.data).includes('42'), 'output 42');
    });

    if (kind === 'wtp') {
      test('lädt den micro:bit-Simulator aus der eigenen Kopie', async ({ page }) => {
        const simulatorRequests: string[] = [];
        page.on('request', r => {
          if (r.url().includes('/microbit-sim/')) simulatorRequests.push(r.url());
        });
        await page.goto(`${HARNESS}/?origin=${encodeURIComponent(origin)}`);
        await waitForMessage(page, m => m.type === 'pythonReady', 'pythonReady');
        // Wie `deviceSettings(true)` in tech-exam (`src/utils/wtjProtocol.ts`).
        await page.evaluate(() =>
          (window as unknown as { __send: (m: Message) => void }).__send({
            type: 'settings',
            data: { error_messages: ['TigerPython'], device: 'micro:bit' },
          }),
        );
        await waitForMessage(page, m => m.type === 'ready' && m.data === 'settings', 'ready nach settings');
        const simulator = page.frameLocator('#ide').frameLocator('iframe[src*="microbit-sim"]');
        await expect(simulator.locator('svg').first()).toBeVisible();
        expect(simulatorRequests.length).toBeGreaterThan(0);
        expect(simulatorRequests.every(url => url.startsWith(origin))).toBe(true);
      });
    }

    if (kind === 'wtp' && !build.endsWith('-eth')) {
      // Unsere Ergänzung, nicht in `-eth`: Bei der ETH scheitert schon der Import im
      // Simulator (Branch `eth-mr/mbrobotmot-simulator-1.9.2-gemeinsam`). Geprüft wird, was der
      // Simulator vom Programm zu hören bekommt — dieselben Nachrichten, mit
      // denen er bei `mbrobot` Motoren und LEDs schaltet.
      test('der Robotik-Simulator versteht mbrobotmot', async ({ page }) => {
        await page.goto(`${HARNESS}/?origin=${encodeURIComponent(origin)}`);
        await waitForMessage(page, m => m.type === 'pythonReady', 'pythonReady');
        await page.evaluate(() =>
          (window as unknown as { __send: (m: Message) => void }).__send({
            type: 'settings',
            data: { error_messages: ['TigerPython'], device: 'micro:bit' },
          }),
        );
        await waitForMessage(page, m => m.type === 'ready' && m.data === 'settings', 'ready nach settings');

        const ide = page.frames().find(f => f.url().startsWith(origin));
        if (!ide) throw new Error('Rahmen der Reserve fehlt');
        await ide.evaluate(() => {
          const w = window as unknown as { __robot: string[] };
          w.__robot = [];
          window.addEventListener('message', event => {
            if (event.data?.kind?.includes('serial_output') && typeof event.data?.data === 'string')
              w.__robot.push(event.data.data);
          });
        });

        const code = [
          'from mbrobotmot import *',
          'setLED(1)',
          'motL.rotate(50)',
          'motR.rotate(-30)',
          'delay(500)',
          'motL.rotate(0)',
          'motR.rotate(0)',
          'setLED(False)',
          'print("mbrobotmot fertig")',
          '',
        ].join('\n');
        await expect
          .poll(
            async () => {
              await page.evaluate(c => {
                const send = (window as unknown as { __send: (m: Message) => void }).__send;
                send({ type: 'files', data: [{ name: 'main.py', data: c }] });
                send({ type: 'get_files' });
              }, code);
              await page.waitForTimeout(500);
              return (await messages(page)).some(m => m.type === 'files' && mainPy(m.data) === code);
            },
            { message: 'Nachricht «files mit main.py» bleibt aus', intervals: [500] },
          )
          .toBe(true);

        await page
          .frameLocator('#ide')
          .frameLocator('iframe[src*="microbit-sim"]')
          .getByRole('button', { name: /start simulator/i })
          .click();

        const robot = () => ide.evaluate(() => (window as unknown as { __robot: string[] }).__robot);
        await expect
          .poll(async () => (await robot()).some(m => m.includes('mbrobotmot fertig')), {
            message: 'Das Programm läuft im Simulator nicht durch',
          })
          .toBe(true);
        const heard = await robot();
        // Zustand beider Motoren [0, RichtungL, TempoL, RichtungR, TempoR], wie bei mbrobot.
        for (const expected of [
          'setLedLeft:1',
          'setLedRight:1',
          'setMotor:0 0 50 0 0',
          'setMotor:0 0 50 1 30',
          'setMotor:0 0 0 0 0',
          'setLedLeft:0',
        ]) {
          expect(heard.some(m => m.includes(expected)), expected).toBe(true);
        }
      });
    }
  });
}
