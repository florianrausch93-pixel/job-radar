// Einstellungen der Website. Hier stehen keine Geheimnisse.
// csvUrl: veröffentlichter Tab "Web" im Google Sheet (nur dieser Tab, als CSV).
// feedbackUrl: n8n-Webhook, der "passt" / "passt nicht" ins Sheet schreibt (Schutz über einen Schlüssel, der nur in Flos Browser liegt).
window.JOBRADAR_CONFIG = {
  csvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQHUB-Uiy65P41xOiJ7bXeZJ_774b_0oFDLSWWnj7mIfmiOKCMVdAyoMpjgNPMKTNBhnMt-m_N7rC_U/pub?gid=393447922&single=true&output=csv',
  feedbackUrl: 'https://ki-automatisierung.startplatz-ai-hub.de/webhook/job-radar-feedback'
};
