// Koordinaten für die Karte (Breite, Länge). Fehlt ein Ort, landet die Stelle unter „ohne Kartenpunkt“.
// Neue Orte einfach als Zeile ergänzen, Schreibweise klein.
window.STAEDTE = {
  'berlin': [52.520, 13.405], 'potsdam': [52.390, 13.065],
  'frankfurt am main': [50.110, 8.682], 'frankfurt': [50.110, 8.682], 'darmstadt': [49.872, 8.651],
  'mainz': [49.993, 8.247], 'wiesbaden': [50.078, 8.239], 'offenbach am main': [50.096, 8.766], 'offenbach': [50.096, 8.766],
  'hanau': [50.133, 8.917], 'bad homburg vor der höhe': [50.227, 8.618], 'bad homburg': [50.227, 8.618],
  'eschborn': [50.143, 8.570], 'rüsselsheim am main': [49.995, 8.412], 'rüsselsheim': [49.995, 8.412],
  'langen': [49.989, 8.669], 'neu-isenburg': [50.049, 8.694], 'ingelheim am rhein': [49.973, 8.056], 'ingelheim': [49.973, 8.056],
  'oberursel': [50.202, 8.577], 'dreieich': [50.019, 8.696], 'kronberg im taunus': [50.180, 8.510], 'bensheim': [49.681, 8.617],
  'weiterstadt': [49.906, 8.588], 'griesheim': [49.861, 8.564], 'pfungstadt': [49.806, 8.603], 'dieburg': [49.898, 8.838],
  'aschaffenburg': [49.977, 9.152], 'gießen': [50.584, 8.678], 'marburg': [50.810, 8.770], 'kassel': [51.312, 9.479], 'fulda': [50.551, 9.675],
  'heidelberg': [49.399, 8.672], 'mannheim': [49.487, 8.466], 'weinheim': [49.549, 8.667], 'walldorf': [49.306, 8.642],
  'ludwigshafen am rhein': [49.477, 8.445], 'ludwigshafen': [49.477, 8.445], 'kaiserslautern': [49.444, 7.769], 'koblenz': [50.356, 7.594],
  'karlsruhe': [49.007, 8.404], 'heilbronn': [49.142, 9.219], 'stuttgart': [48.776, 9.183], 'freiburg im breisgau': [47.999, 7.842],
  'biberach an der riß': [48.098, 9.790], 'münchen': [48.137, 11.575], 'planegg': [48.110, 11.450], 'augsburg': [48.371, 10.898],
  'ingolstadt': [48.766, 11.426], 'nürnberg': [49.452, 11.077], 'regensburg': [49.013, 12.101],
  'köln': [50.938, 6.960], 'bonn': [50.737, 7.098], 'leverkusen': [51.033, 6.984], 'düsseldorf': [51.227, 6.773], 'aachen': [50.776, 6.084],
  'essen': [51.456, 7.012], 'dortmund': [51.514, 7.468], 'münster': [51.961, 7.626],
  'hamburg': [53.551, 9.993], 'bremen': [53.079, 8.802], 'hannover': [52.376, 9.732], 'wolfsburg': [52.423, 10.787],
  'leipzig': [51.340, 12.375], 'dresden': [51.050, 13.738],
  'wien': [48.208, 16.373], 'graz': [47.070, 15.439], 'linz': [48.306, 14.286], 'salzburg': [47.809, 13.055], 'innsbruck': [47.269, 11.404],
  'zürich': [47.377, 8.541], 'basel': [47.560, 7.589], 'bern': [46.948, 7.447], 'genf': [46.204, 6.143], 'lausanne': [46.520, 6.633],
  'zug': [47.166, 8.516], 'luzern': [47.050, 8.309],
  // Englische Schreibweisen (LinkedIn) und Europa-Suche (07.12.)
  'zurich': [47.377, 8.541], 'vienna': [48.208, 16.373], 'geneva': [46.204, 6.143], 'lucerne': [47.050, 8.309], 'munich': [48.137, 11.575], 'cologne': [50.938, 6.960], 'nuremberg': [49.452, 11.077],
  'copenhagen': [55.676, 12.568], 'kopenhagen': [55.676, 12.568], 'aarhus': [56.163, 10.204], 'amsterdam': [52.368, 4.904], 'rotterdam': [51.924, 4.478], 'utrecht': [52.091, 5.122], 'eindhoven': [51.441, 5.470],
  'brussels': [50.850, 4.352], 'brüssel': [50.850, 4.352], 'antwerp': [51.219, 4.402], 'luxembourg': [49.611, 6.130], 'luxemburg': [49.611, 6.130], 'paris': [48.857, 2.352], 'lyon': [45.764, 4.836],
  'london': [51.507, -0.128], 'dublin': [53.350, -6.260], 'madrid': [40.417, -3.704], 'barcelona': [41.385, 2.173], 'lisbon': [38.722, -9.139], 'lissabon': [38.722, -9.139], 'porto': [41.158, -8.629],
  'milan': [45.464, 9.190], 'mailand': [45.464, 9.190], 'rome': [41.903, 12.496], 'rom': [41.903, 12.496], 'prague': [50.076, 14.438], 'prag': [50.076, 14.438], 'warsaw': [52.230, 21.012], 'warschau': [52.230, 21.012],
  'krakow': [50.065, 19.945], 'budapest': [47.498, 19.040], 'stockholm': [59.329, 18.069], 'gothenburg': [57.709, 11.975], 'oslo': [59.914, 10.752], 'helsinki': [60.170, 24.938], 'tallinn': [59.437, 24.754]
};
