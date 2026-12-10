"""Bereinigt eine n8n-Workflow-JSON für das öffentliche Repo.
Nutzung: python3 bereinigen.py export.json > job-radar-ba.public.json
- ersetzt den Profiltext im Knoten 'Profil & Kriterien' durch einen Platzhalter
- ersetzt die Google-Sheet-ID durch einen Platzhalter
- ersetzt einen festen TOKEN im Code (Feedback-Webhook) durch einen Platzhalter
- entfernt Credential-IDs, Instanz-Metadaten und Pin-Daten
"""
import json, re, sys
wf = json.load(open(sys.argv[1], encoding='utf-8'))
for n in wf.get('nodes', []):
    if n.get('name') == 'Profil & Kriterien':
        code = n['parameters']['jsCode']
        code, k = re.subn(r"const profil = \[.*?\]\.join\('\\n'\);",
                      "const profil = 'PLATZHALTER: Kurzprofil des Kandidaten (privat, nicht im Repo)';",
                      code, flags=re.S)
        if k != 1: sys.exit('FEHLER: Profiltext nicht gefunden, nichts exportiert')
        n['parameters']['jsCode'] = code
    js = (n.get('parameters') or {}).get('jsCode')
    if isinstance(js, str) and 'const TOKEN' in js:
        n['parameters']['jsCode'] = re.sub(r"const TOKEN = '[^']*';", "const TOKEN = 'DEIN_GEHEIMER_TOKEN';", js)
    doc = (n.get('parameters') or {}).get('documentId')
    if isinstance(doc, dict):
        doc['value'] = 'DEINE_GOOGLE_SHEET_ID'
    for c in (n.get('credentials') or {}).values():
        c.pop('id', None)
for k in ('pinData', 'meta', 'id', 'versionId', 'activeVersionId', 'shared', 'staticData'):
    wf.pop(k, None)
json.dump(wf, sys.stdout, ensure_ascii=False, indent=2)
