'use strict';
/* Cuore della pubblicazione delle schede: prende il file «grezzo» (solo scelte)
   e calcola tutto il resto con gli stessi moduli dell'app (programma-core, analisi-core, hift-method-core).
   Nessun calcolo è duplicato: se cambiano le regole in programma-core.js, cambiano anche qui. */
const PR = require('../programma-core.js');
const AN = require('../analisi-core.js');
const HC = require('../hift-method-core.js');

const ID_OK = /^[a-z0-9-]+$/;
const DISTRETTO = { petto: 'petto', dorso: 'dorso', spalle: 'spalle', quadricipiti: 'quadricipiti', glutei: 'glutei', core: 'core' };
const CON_CARICO = ['Kettlebell', 'Manubri', 'Bilanciere', 'Sandbag', 'Slitta', 'Powerbag', 'Med ball', 'Cavo'];
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const parole = s => norm(s).split(/[^a-z0-9]+/).filter(Boolean);

const mancanti = (ex, eq) => ex.attrezzatura.filter(r => !r.some(k => k === HC.BW || eq.has(k)));

function caricaArchivio(raw) {
  const a = HC.normalizeArchive(raw);
  if (!a.ok) throw new Error('Archivio esercizi non leggibile.');
  return a;
}

/* controlla solo la forma del file grezzo; ritorna elenco di errori */
function controllaForma(g) {
  const e = [];
  if (!g || typeof g !== 'object' || Array.isArray(g)) return ['Il file non contiene una scheda (un oggetto json).'];
  if (!ID_OK.test(String(g.id || ''))) e.push('«id»: solo minuscole, numeri e trattini (es. 2026-12-14-roberto-forza).');
  for (const k of ['titolo', 'atleta', 'obiettivo', 'inizio']) if (!g[k]) e.push(`Manca «${k}».`);
  if (g.obiettivo && !PR.OBIETTIVI[g.obiettivo]) e.push(`«obiettivo» non valido: usa ${Object.keys(PR.OBIETTIVI).join(', ')}.`);
  if (g.modello && !PR.MODELLI[g.modello]) e.push(`«modello» non valido: usa ${Object.keys(PR.MODELLI).join(', ')}.`);
  if (g.inizio && isNaN(new Date(g.inizio + 'T12:00:00'))) e.push('«inizio» deve essere una data AAAA-MM-GG.');
  if (!Array.isArray(g.giorni) || !g.giorni.length) e.push('Mancano i «giorni».');
  else g.giorni.forEach((d, i) => {
    const n = d && d.nome || 'Giorno ' + (i + 1);
    if (!d || !(+d.wd >= 1 && +d.wd <= 7)) e.push(`${n}: «wd» deve essere da 1 (lunedì) a 7 (domenica).`);
    if (!Array.isArray(d && d.esercizi) || !d.esercizi.length) e.push(`${n}: mancano gli «esercizi».`);
    else d.esercizi.forEach((x, j) => { if (!x || !x.id) e.push(`${n}, esercizio ${j + 1}: manca «id» dell'archivio (es. QUA-031).`); });
  });
  return e;
}

/* g = file grezzo, archivio = normalizzato, atleti = dati/atleti.json, pref = dati/preferenze.json
   Ritorna { scheda, errori (bloccanti), gravi (bloccano salvo --forza), avvisi } */
function completa(g, archivio, atleti, pref) {
  const errori = controllaForma(g), gravi = [], avvisi = [];
  if (errori.length) return { errori, gravi, avvisi };
  const atleta = ((atleti && atleti.atleti) || []).find(a => a.id === g.atleta);
  if (!atleta) return { errori: [`Atleta «${g.atleta}» non presente in dati/atleti.json (ci sono: ${((atleti && atleti.atleti) || []).map(a => a.id).join(', ') || 'nessuno'}).`], gravi, avvisi };
  const prof = atleta.profilo || {};
  const livello = Math.min(3, Math.max(1, +g.livello || +prof.livello || 2));
  const eq = new Set((atleta.attrezzatura || []).map(HC.eqKey));
  const evita = (atleta.evita || []).map(w => parole(w).join(' ')).filter(Boolean);
  const proteggi = (atleta.proteggere || []).map(norm);
  const base = PR.vuoto({ nome: g.titolo, obiettivo: g.obiettivo, livello, settimane: g.settimane, inizio: g.inizio, modello: g.modello, scarico: g.scarico, ora: g.ora });
  base.id = g.id;
  const giorni = [];
  for (const d of g.giorni) {
    const gg = PR.nuovoGiorno(base, d.wd, d.nome);
    giorni.push(gg);
    d.esercizi.forEach((x, j) => {
      const ex = archivio.byId[x.id];
      const dove = `${gg.nome}, esercizio ${j + 1}`;
      if (!ex) { errori.push(`${dove}: l'id «${x.id}» non esiste in archivio-esercizi.json.`); return; }
      const gruppo = DISTRETTO[norm(ex.distretto)];
      const tempo = x.sec != null || x.unita === 'sec';
      const carico = (ex.attrezzatura || []).some(r => r.some(k => CON_CARICO.some(c => HC.eqKey(c) === k)));
      const n = PR.nuovoEsercizio({ k: ex.id, nome: ex.nome, gruppi: gruppo ? [gruppo] : [], unita: tempo ? 'sec' : 'rip', carico }, g.obiettivo, livello);
      if (Array.isArray(x.rip)) { n.ripMin = +x.rip[0]; n.ripMax = +(x.rip[1] != null ? x.rip[1] : x.rip[0]); }
      else if (x.rip != null) n.ripMin = n.ripMax = +x.rip;
      for (const k of ['serie', 'sec', 'kg', 'pct', 'rec', 'rir']) if (x[k] != null) n[k] = +x[k];
      if (x.note) n.note = String(x.note);
      gg.esercizi.push(n);
      /* controlli sull'atleta */
      if (!HC.eqOk(ex, eq)) gravi.push(`${dove}: «${ex.nome}» richiede attrezzatura che ${atleta.nome} non ha (${mancanti(ex, eq).map(r => r.map(k => archivio.eqLabels[k] || k).join(' o ')).join(', ')}).`);
      if (ex.livello != null && ex.livello > livello) gravi.push(`${dove}: «${ex.nome}» è di livello ${ex.livello}, la scheda è di livello ${livello}.`);
      const testo = new Set(parole([ex.nome, ex.categoria, ex.descrizione].join(' ')));
      const trovato = evita.find(w => w.split(' ').every(p => testo.has(p)));
      if (trovato) gravi.push(`${dove}: «${ex.nome}» contiene «${trovato}», che ${atleta.nome} deve evitare.`);
      if (gruppo && proteggi.includes(gruppo)) avvisi.push({ livello: 'warn', area: 'Zone da proteggere', testo: `${dove}: «${ex.nome}» lavora ${PR.GRUPPI[gruppo].toLowerCase()}, zona da proteggere per ${atleta.nome}.` });
    });
  }
  if (errori.length) return { errori, gravi, avvisi };
  const p = PR.pulisci(base);
  p.id = g.id;
  for (const q of PR.controlla(p)) {
    if (q.level === 'error') errori.push(`${q.area}: ${q.msg}`);
    else if (q.level === 'warn') avvisi.push({ livello: 'warn', area: q.area, testo: q.msg });
  }
  /* preferenze dell'atleta */
  const maxMin = +(atleta.minuti_seduta || (pref && pref.minuti_seduta) || 0);
  const liberi = atleta.giorni_liberi || (pref && pref.giorni_liberi);
  const sedute = p.giorni.map(d => ({ nome: d.nome, wd: d.wd, minuti: PR.durataSeduta(d.esercizi) }));
  if (maxMin) sedute.filter(s => s.minuti > maxMin).forEach(s => avvisi.push({ livello: 'warn', area: 'Durata', testo: `${s.nome}: circa ${s.minuti} minuti, oltre i ${maxMin} disponibili.` }));
  if (Array.isArray(liberi) && liberi.length) p.giorni.filter(d => !liberi.includes(d.wd)).forEach(d => avvisi.push({ livello: 'warn', area: 'Giorni', testo: `${d.nome}: ${PR.WD[d.wd]} non è tra i giorni liberi di ${atleta.nome}.` }));
  if (atleta.max_sedute && p.giorni.length > atleta.max_sedute) avvisi.push({ livello: 'warn', area: 'Frequenza', testo: `${p.giorni.length} sedute a settimana: ${atleta.nome} ne può fare al massimo ${atleta.max_sedute}.` });
  /* numeri calcolati */
  const peso = +prof.peso_kg || 70;
  const kcal = sedute.map(s => AN.arricchisci({ date: p.inizio + 'T12:00:00', min: s.minuti, fmt: 'PROGRAMMA', rpe: 7 }, peso).kcal);
  p.atleta = { id: atleta.id, nome: atleta.nome };
  const scheda = { formato: 'hift-scheda', versione: 1, id: p.id, titolo: p.nome, atleta: p.atleta, obiettivo: p.obiettivo, livello: p.livello,
    inizio: p.inizio, settimane: p.settimane, modello: p.modello, scarico: p.scarico, note: g.note || '',
    programma: p, calendario: PR.calendario(p),
    calcoli: { sedute: sedute.map((s, i) => ({ ...s, kcal: kcal[i] })), serie_settimanali: PR.volumeSettimanale(p), frequenza: PR.frequenza(p),
      kcal_settimana: kcal.reduce((a, b) => a + b, 0), fonte_kcal: 'MET da analisi-core.js (circuito/pesi, RPE 7), peso ' + peso + ' kg' },
    avvisi };
  return { scheda, errori, gravi, avvisi };
}

module.exports = { completa, controllaForma, caricaArchivio };
