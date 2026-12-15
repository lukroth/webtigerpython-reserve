/**
 * Eine Seite, die sich verhält wie die Prüfungsansicht von tech-exam
 * (`/join/*`): cross-origin-isoliert (`COOP: same-origin`,
 * `COEP: require-corp`), bettet WebTigerPython als fremdes Iframe ein und
 * spricht dessen Nachrichtenprotokoll. Unter dieser Isolation lädt das Iframe
 * nur, wenn die Reserve `CORP: cross-origin` sendet — genau das soll der Test
 * merken, wenn es fehlt.
 *
 * `?origin=` nennt die Herkunft der Reserve. Nachrichten von anderswo werden
 * verworfen, wie in `PythonIdeIframe.tsx` von tech-exam.
 */
import { createServer } from 'node:http';

const PORT = Number(process.env.HARNESS_PORT ?? 8790);

const PAGE = `<!doctype html>
<html><head><meta charset="utf-8"><title>Harness</title></head>
<body style="margin:0">
<iframe id="ide" style="width:1200px;height:800px;border:0" allow="cross-origin-isolated; clipboard-write"></iframe>
<script>
  const origin = new URL(location.href).searchParams.get('origin');
  window.__messages = [];
  window.addEventListener('message', event => {
    if (event.origin !== origin) return;
    window.__messages.push(event.data);
  });
  window.__send = message => document.getElementById('ide').contentWindow.postMessage(message, origin);
  document.getElementById('ide').src = origin + '/?hide_topbar=true';
</script>
</body></html>`;

createServer((request, response) => {
  response.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Embedder-Policy': 'require-corp',
  });
  response.end(PAGE);
}).listen(PORT, () => console.log(`Harness auf http://localhost:${PORT}`));
