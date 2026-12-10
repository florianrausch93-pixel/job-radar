# Job-Radar: n8n-Workflows

Stand: 10.12.2026 (Umzugsanleitung: `MIGRATION.md`)

## Workflow „Job-Radar: Arbeitsagentur + Indeed + LinkedIn → Bewertung → Sheet“

Läuft täglich um 07:00 (Europe/Berlin) auf der n8n-Instanz.

| Schritt | Knoten | Was passiert | Wer entscheidet |
|---|---|---|---|
| 1 | Profil & Kriterien | Alle Stellschrauben: Suchbegriffe, Orte, Ausschlusslisten, Kurzprofil, Modell | Flo (Konfiguration) |
| 2 | Bestand lesen | Liest schon bekannte Stellen aus dem Sheet (für Duplikate) | Regel |
| 3 | Suchraster bauen | Suchbegriffe × Orte = ca. 100 Suchen | Regel |
| 4 | Arbeitsagentur Suche | Offizielle Jobsuche-API (v6), 0,4 s Pause je Abfrage | Regel |
| 4b | Indeed Abfragen + Indeed via Apify | Je Persona und Ort eine Indeed-Titelsuche (letzte 3 Tage, max. 100 Treffer) über den Apify-Actor „Indeed Jobs Scraper“ (kaix). Kostendeckel 0,50 $ je Suche, real ~0,01 $ pro Tag. Ausschalten: Knoten deaktivieren | Regel |
| 4c | LinkedIn Abfrage + LinkedIn via Apify | Je Suchbegriff eine LinkedIn-Suche für Rhein-Main und Berlin (letzte ~26 h, montags 72 h, max. 15 Treffer je Suche) über den Apify-Actor „LinkedIn Jobs Scraper“ (curious_coder). Kostendeckel 0,20 $ pro Lauf | Regel |
| 5 | Vorfilter & Dedupe | Harte Ausschlüsse (Praktikum, Payroll, Außendienst, Beratungsfirmen), Datum, DACH, Duplikate über Firma + Titel (auch quellenübergreifend: dieselbe Stelle auf BA, Indeed oder LinkedIn wird nur einmal bewertet) | Regel |
| 6 | KI Grobsieb | Modell sieht nur Titel/Firma/Ort und wirft klar Fremdes raus („im Zweifel behalten“) | KI |
| 7 | Arbeitsagentur Details | Holt die Stellenbeschreibung (Indeed und LinkedIn liefern sie schon in der Suche; „LinkedIn-Text einsetzen“ setzt sie ein) | Regel |
| 8 | KI Bewertung | Modell vergibt Teilpunkte je Dimension + setzt Flags und Firmentyp (JSON-Schema; „Firmentyp anfragen“ ergänzt das Schema) | KI |
| 9 | Score berechnen | Code addiert und wendet feste Regeln an (HRBP −30 und max. 65, Director/Head of/Principal/VP max. 69, Inhouse −10, Deckel 20, Ausschluss ≤ 10, P1 +5, P2 +2) | Regel |
| 10 | Sheet + Laufprotokoll | Neue Zeilen in „Stellen“ (inkl. Spalte Firmentyp über „Firmentyp übernehmen“), eine Zeile je Lauf in „Läufe“ | Regel |

Leitprinzip: **KI urteilt, Code rechnet.** Die KI liefert Einschätzungen, die Rechenregeln sind fest und nachvollziehbar.

## Export / Migration

- `job-radar-ba.public.json` ist die bereinigte, öffentliche Fassung (Stand 10.12.: drei Quellen, Firmentyp, Kalibrierung, Erfahrungsjahre per Code). Erzeugt mit `python3 bereinigen.py export.json > job-radar-ba.public.json`: Profiltext → Platzhalter, Google-Sheet-ID → `DEINE_GOOGLE_SHEET_ID`, Credential-IDs entfernt. Das Skript bricht ab, falls es den Profiltext nicht findet.
- Beim Import: Profiltext in „Profil & Kriterien“ und die Sheet-ID in den drei Sheet-Knoten wieder eintragen.
- Für den Umzug auf self-hosted n8n: JSON importieren, Credentials „OpenAI“, „Google Sheets“ und „Apify“ neu anlegen (Apify-Community-Node `@apify/n8n-nodes-apify` installieren) und in den Knoten auswählen.
- Die privaten Fassungen (`*.privat.json`, mit Profiltext, Sheet-ID und Token) liegen bewusst NICHT im Repo.
- `feedback-webhook.*.json`: alter Feedback-Webhook (abgeschaltet, ersetzt durch Apps Script), nur als Sicherung.
