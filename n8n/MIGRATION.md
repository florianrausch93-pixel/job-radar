# Job-Radar: Umzug auf ein eigenes n8n (Community Edition)

Stand: 10.12.2026, gezogen aus dem Startplatz-n8n (Live-Version vom 10.12. 12:03).

## 1. Was in diesem Ordner liegt

| Datei | Inhalt | Wohin |
|---|---|---|
| `job-radar-ba.privat.json` | Tageslauf komplett (26 Knoten): Arbeitsagentur + Indeed + LinkedIn → KI-Bewertung → Sheet, **mit** Profiltext und Sheet-ID | Nur privat. Diese Datei importierst du. |
| `job-radar-ba.public.json` | Gleicher Workflow, bereinigt (Profil, Sheet-ID, Credential-IDs raus) | Repo |
| `feedback-webhook.privat.json` | Alter Feedback-Webhook (passt / passt nicht → Sheet), **mit** Token | Nur privat. Brauchst du nicht (siehe 5.) |
| `feedback-webhook.public.json` | Gleicher Workflow, Token als Platzhalter | Repo |
| `bereinigen.py` | Macht aus einer privaten eine öffentliche Fassung | Repo |

Wichtig: Die `.privat.json`-Dateien enthalten dein Kurzprofil, die Sheet-ID und den Feedback-Token. Lade sie nicht ins öffentliche Repo hoch.

## 2. Diese Zugänge (Credentials) brauchst du neu

Credentials werden beim Export nie mitgenommen, auch nicht in der privaten Datei. Du legst sie im neuen n8n einmal neu an (Menü links: Credentials → Add credential).

| Credential (Typ in n8n) | Wofür | Woher |
|---|---|---|
| **OpenAI** | KI-Grobsieb + KI-Bewertung (Modell gpt-4.1-mini, ~2 Cent pro Lauf) | API-Key von platform.openai.com (dein eigener Key) |
| **Google Sheets OAuth2 API** | Bestand lesen, Stellen schreiben, Läufe protokollieren | Eigener OAuth-Client in Google Cloud (den hast du schon). Im Client die neue Redirect-URI eintragen: `https://<deine-neue-n8n-adresse>/rest/oauth2-credential/callback`. App muss auf „In production“ stehen, sonst läuft die Anmeldung nach 7 Tagen ab. |
| **Apify API** | Indeed- und LinkedIn-Abruf | API-Token aus console.apify.com → Settings → Integrations |

Kein Credential nötig: die Arbeitsagentur. Ihr Schlüssel `jobboerse-jobsuche` ist öffentlich und steht direkt im Knoten.

## 3. Vor dem Import: Apify-Erweiterung installieren

Die zwei Apify-Knoten sind eine **Community-Node**. Ohne sie zeigt der Import zwei Fragezeichen-Knoten.
Settings → Community Nodes → Install → `@apify/n8n-nodes-apify` eingeben.
(Bei Docker muss dafür `N8N_COMMUNITY_PACKAGES_ENABLED=true` gesetzt sein. Das ist in neueren Versionen Standard.)

## 4. Import Schritt für Schritt

1. Neuen Workflow anlegen → Menü (⋯) → **Import from File** → `job-radar-ba.privat.json`.
2. Jeden Knoten mit rotem Warnsymbol öffnen und das passende Credential aus Schritt 2 auswählen:
   - 3× Google Sheets: Bestand lesen, In Sheet schreiben, Lauf protokollieren
   - 2× OpenAI: KI Grobsieb, KI Bewertung
   - 2× Apify: Indeed via Apify, LinkedIn via Apify
3. Prüfen, ob die Zeitzone stimmt: Workflow-Settings → Timezone = Europe/Berlin. Das steht schon im Export.
4. Einmal von Hand testen (Execute workflow). Danach müssen neue Zeilen im Sheet stehen und eine Zeile in „Läufe“.
5. **Veröffentlichen / aktivieren**, damit der Zeitplan täglich um 07:00 läuft.
6. Den alten Workflow im Startplatz-n8n deaktivieren. Sonst laufen beide, und du zahlst doppelt für OpenAI und Apify. Doppelte Zeilen verhindert die Duplikat-Prüfung trotzdem.

Falls du statt der privaten die öffentliche Datei importierst: Im Knoten „Profil & Kriterien“ den Profiltext wieder einsetzen und in den drei Sheet-Knoten die Sheet-ID statt `DEINE_GOOGLE_SHEET_ID` eintragen.

## 5. Was NICHT in n8n liegt (und vom Umzug nicht betroffen ist)

- **Website** (GitHub Pages, Repo `job-radar`): liest den veröffentlichten Sheet-Tab „Web“. Sie läuft unabhängig von n8n weiter.
- **Backend für Feedback, Status, Eigene Suche, Zielfirmen, Morgenlauf 08:00**: Das ist ein Google Apps Script im Sheet. Der Code liegt als Sicherung in `../website/job-radar-backend.gs`. Er enthält dein Profil und gehört nicht ins Repo. Die Schlüssel (OpenAI, Apify) stehen dort als Skripteigenschaften. Beim n8n-Umzug musst du daran nichts ändern.
- Der **Feedback-Webhook in n8n** ist seit 06.12. abgeschaltet: Startplatz hat POST-Aufrufe geblockt, das Apps Script hat seine Aufgabe übernommen. Er liegt nur als Sicherung bei.

## 6. Hinweise zum eigenen Server (Oracle Cloud Always Free o. ä.)

- [Wahrscheinlich] Für den Tageslauf braucht n8n keine öffentliche Webadresse, weil er per Zeitplan startet. Für die Google-Anmeldung (OAuth) muss die Redirect-URI aber im Browser erreichbar sein. Am einfachsten: n8n mit eigener Domain + HTTPS betreiben, oder die Anmeldung einmalig über einen Tunnel machen.
- Laufzeit-Limit im Export: 30 Minuten. Ein Lauf dauert heute ~2–5 Minuten.
