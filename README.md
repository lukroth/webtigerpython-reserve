# WebTigerPython-Reserve von tech-exam.ch

Eigene Instanz von [WebTigerPython](https://webtigerpython.ethz.ch) und
WebEduPy der ETH Zürich, betrieben von [tech-exam.ch](https://tech-exam.ch).
**Sie wird nicht von der ETH betrieben.**

Wozu: tech-exam bettet für Programmieraufgaben die Instanz der ETH ein. Fällt
dort etwas aus — am 15.12.2026 etwa der micro:bit-Simulator —, lassen sich
Prüfungen und der Unterricht auf diese Reserve umstellen.

## Adressen

Jede Version läuft unter eigener Adresse und bleibt stehen, wenn eine neue
dazukommt:

| Version | WebTigerPython | WebEduPy |
| --- | --- | --- |
| 1.9.1 | https://wtp-1-9-1.tech-exam.ch | https://wep-1-9-1.tech-exam.ch |
| 1.9.1-eth (ohne Ergänzungen) | https://wtp-1-9-1-eth.tech-exam.ch | https://wep-1-9-1-eth.tech-exam.ch |
| 1.9.2 | https://wtp-1-9-2.tech-exam.ch | https://wep-1-9-2.tech-exam.ch |
| 1.9.2-eth (ohne Ergänzungen) | https://wtp-1-9-2-eth.tech-exam.ch | https://wep-1-9-2-eth.tech-exam.ch |

**Die übliche Adresse** (etwa `wtp-1-9-2`) ist der ETH-Stand mit unseren
Ergänzungen, die es bei der ETH (noch) nicht gibt. Heute: Der
Robotik-Simulator versteht `from mbrobotmot import *` (Motoren einzeln mit
`motL.rotate(speed)` / `motR.rotate(speed)`, `setLED`, `delay`,
`getDistance`, `irLeft`/`irRight`, `ledLeft`/`ledRight`), wie der echte
Maqueen Lite. Die Ergänzungen sind so geschrieben, dass die ETH sie
übernehmen kann (Branch `eth-mr/mbrobotmot-simulator-1.9.2-gemeinsam`, ein Commit über dem
ETH-Stand); übernimmt sie eine, fällt sie hier mit der nächsten Version weg.

**Die Adresse mit `-eth`** ist derselbe ETH-Stand ohne Ergänzungen — nur die
Logos sind ersetzt (siehe unten). Wozu: Läuft etwas auf der üblichen Adresse
nicht, zeigt sie, ob es an unseren Ergänzungen liegt.

Welche Versionen es gibt, steht in [`versions.json`](versions.json); unter
`/reserve.json` sagt jede Instanz, welcher Stand bei ihr läuft.

Unterschiede zur Instanz der ETH: Programme, die im Browser gespeichert sind,
sieht man nur unter derselben Adresse. Dienste, die die ETH auf eigenen
Servern betreibt (Anmeldung, Tutorials, Teilen über Server, MQTT), können
fehlen. Den Calliope-Simulator gibt es hier nicht; den micro:bit-Simulator
liefert die Reserve selbst aus.

## Lizenz und Herkunft

- **WebTigerPython / WebEduPy**: © ETH Zürich, ABZ und TigerJython Group,
  [MPL 2.0](https://www.mozilla.org/MPL/2.0/). Quellen:
  [gitlab.inf.ethz.ch/public-dkomm/webtp/webtp-core](https://gitlab.inf.ethz.ch/public-dkomm/webtp/webtp-core),
  hier unverändert im Branch `eth`. Unsere Änderungen stehen je Version im
  Branch `version/<x.y.z>` als eigene Commits über dem ETH-Stand (in
  `version/<x.y.z>-eth` nur der erste): Die Logos
  der ETH und ihrer Partner sind entfernt (die MPL gewährt keine
  Markenrechte), dafür steht ein Herkunftshinweis mit Link hierher.
- **micro:bit-Simulator**: © Damien P. George, Micro:bit Educational
  Foundation, MIT — [`simulator/microbit/`](simulator/microbit/HERKUNFT.md).
- **Werkzeuge in diesem Branch** (`main`): MPL 2.0, wie WebTigerPython.

## Aufbau

| Pfad | Was |
| --- | --- |
| `versions.json` | gebaute Versionen: Nummer, ETH-Commit, Branch |
| `constraints/<x.y.z>.txt` | Python-Pakete auf dem Stand der ETH-Instanz ([warum](scripts/python-constraints.mjs)) |
| `simulator/microbit/` | der micro:bit-Simulator, unter `/microbit-sim/v/0.1/` ausgeliefert |
| `scripts/build-version.mjs` | baut eine Version als WTP und WEP nach `out/` |
| `scripts/deploy.mjs` | liefert `out/` an Cloudflare aus, ein Worker pro Version |
| `scripts/remove.mjs` | löscht die Worker einer ausgetragenen Version (Workflow «Adresse entfernen») |
| `scripts/eth-check.mjs` | hat die ETH einen neuen Stand? |
| `.github/workflows/build.yml` | bauen, prüfen (eingebettet wie in tech-exam), auf `main` ausliefern |
| `.github/workflows/eth-pruefen.yml` | täglich: neuer Stand → Branch `eth`, Issue (Mail), Claude anstossen |

Eine neue Version zieht Claude nach, Ablauf in [`CLAUDE.md`](CLAUDE.md).

## Lokal

```bash
npm ci
npm test
PYTHON=python3.11 node scripts/build-version.mjs 1.9.2 <checkout-von-version/1.9.2>
npx playwright test
```

## Einmalig einrichten

1. **Repo öffentlich** stellen (Quellpflicht der MPL).
2. **Secrets** (Settings → Secrets and variables → Actions):
   - `CLOUDFLARE_ACCOUNT_ID` — dasselbe Konto wie tech-exam.
   - `CLOUDFLARE_API_TOKEN` — eigener Token mit *Account · Workers Scripts ·
     Edit* und, für die Zone `tech-exam.ch`, *Workers Routes · Edit* und
     *DNS · Edit* (damit `wrangler deploy` die Adressen anlegen kann).
   - `CLAUDE_ROUTINE_FIRE_URL`, `CLAUDE_ROUTINE_TOKEN` — API-Auslöser der
     geplanten Aufgabe «WebTigerPython-Reserve: neue ETH-Version» (in claude.ai
     bei der Aufgabe erzeugen).
   - `ETH_CHECK_HEARTBEAT_URL` — Heartbeat bei Better Stack, täglich, mit
     etwas Kulanz.
3. **Mail**: GitHub schickt dem Besitzer bei jedem neuen Issue eine Mail,
   solange er das Repo beobachtet (Standard bei eigenen Repos).
