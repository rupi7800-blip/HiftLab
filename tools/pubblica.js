#!/usr/bin/env node
'use strict';
/* Pubblica una scheda di allenamento.
   Uso:  node tools/pubblica.js percorso/scheda.json [--forza]
         node tools/pubblica.js --inbox        (elabora i file in inbox/)
         node tools/pubblica.js --indice       (rigenera solo l'indice)
   Cosa fa:
     1. calcola calendario, durate, serie settimanali e kcal dalle scelte dell'IA (tools/schede.js);
     2. controlla attrezzatura, livello, cose da evitare, regole scientifiche (programma-core.js);
     3. salva dati/schede/<id>.json e i backup in backup/<id>.json, .md, .xls, .ics, .html;
     4. rigenera dati/index.json, che il sito legge.
   Un problema «grave» (attrezzatura mancante, livello troppo alto, esercizio da evitare) blocca la pubblicazione, salvo --forza.
   Dopo: git add -A && git commit && git push. */
const fs = require('fs'), path = require('path');
const PR = require('../programma-core.js');
const { completa, caricaArchivio } = require('./schede.js');

const R = path.resolve(__dirname, '..');
const SCHEDE = path.join(R, 'dati/schede'), BACKUP = path.join(R, 'backup'), INDICE = path.join(R, 'dati/index.json'), INBOX = path.join(R, 'inbox');
const leggi = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(R, f), 'utf8')); } catch (e) { if (d !== undefined) return d; throw e; } };
const scrivi = (f, t) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t, 'utf8'); };

function indice() {
  const voci = [];
  for (const f of fs.existsSync(SCHEDE) ? fs.readdirSync(SCHEDE).sort() : []) {
    if (!f.endsWith('.json')) continue;
    const s = JSON.parse(fs.readFileSync(path.join(SCHEDE, f), 'utf8'));
    const backup = {};
    for (const e of ['json', 'md', 'xls', 'ics', 'html']) if (fs.existsSync(path.join(BACKUP, `${s.id}.${e}`))) backup[e] = `backup/${s.id}.${e}`;
    voci.push({ id: s.id, titolo: s.titolo, atleta: s.atleta, obiettivo: s.obiettivo, livello: s.livello, inizio: s.inizio, settimane: s.settimane,
      sedute_settimana: s.programma.giorni.length, esempio: !!s.esempio, file: `dati/schede/${f}`, backup });
  }
  voci.sort((a, b) => (a.inizio < b.inizio ? 1 : -1));
  scrivi(INDICE, JSON.stringify({ schede: voci }, null, 1));
  console.log(`indice: ${voci.length} schede`);
}

function pubblica(src, forza) {
  let g;
  try { g = JSON.parse(fs.readFileSync(src, 'utf8')); } catch (e) { return [`Il file non è un json valido: ${e.message}`]; }
  let r;
  try { r = completa(g, caricaArchivio(leggi('archivio-esercizi.json')), leggi('dati/atleti.json'), leggi('dati/preferenze.json', {})); }
  catch (e) { return [`La scheda non è nel formato di docs/SCHEMA.md (${e.name}: ${e.message}). Controlla campi e tipi.`]; }
  if (r.errori.length) return r.errori;
  if (r.gravi.length && !forza) return ['Problemi gravi (per pubblicare comunque: --forza):', ...r.gravi];
  const s = r.scheda, p = s.programma;
  if (g.esempio) s.esempio = true;
  fs.mkdirSync(SCHEDE, { recursive: true }); fs.mkdirSync(BACKUP, { recursive: true });
  /* prima i backup che possono fallire */
  scrivi(path.join(BACKUP, `${s.id}.md`), PR.toMarkdown(p));
  scrivi(path.join(BACKUP, `${s.id}.xls`), PR.toXLS(p));
  scrivi(path.join(BACKUP, `${s.id}.ics`), PR.toICS(p));
  scrivi(path.join(BACKUP, `${s.id}.html`), PR.toHTML(p));
  const testo = JSON.stringify(s, null, 1);
  scrivi(path.join(SCHEDE, `${s.id}.json`), testo);
  scrivi(path.join(BACKUP, `${s.id}.json`), testo);
  console.log(`pubblicata: ${s.id} — ${p.giorni.length} sedute a settimana, ${s.calcoli.kcal_settimana} kcal stimate a settimana`);
  for (const a of s.avvisi) console.log(`  [${a.livello}] ${a.area}: ${a.testo}`);
  if (r.gravi.length) for (const x of r.gravi) console.log(`  [forzato] ${x}`);
  return [];
}

function inbox() {
  let ok = 0, ko = 0;
  for (const f of fs.existsSync(INBOX) ? fs.readdirSync(INBOX).sort() : []) {
    if (!f.endsWith('.json')) continue;
    const src = path.join(INBOX, f), err = path.join(INBOX, f.replace(/\.json$/, '.errori.txt'));
    console.log(`== ${f}`);
    let e; try { e = pubblica(src, false); } catch (x) { e = [`Errore imprevisto: ${x.name}: ${x.message}`]; }
    if (e.length) { ko++; console.log('NON PUBBLICATA:\n - ' + e.join('\n - ')); scrivi(err, e.join('\n')); }
    else { ok++; fs.unlinkSync(src); if (fs.existsSync(err)) fs.unlinkSync(err); }
  }
  indice(); console.log(`inbox: ${ok} pubblicate, ${ko} con errori`);
  return ko;
}

function main() {
  const a = process.argv.slice(2).filter(x => x !== '--forza');
  if (a.length !== 1) { console.error(fs.readFileSync(__filename, 'utf8').split('*/')[0].replace(/^#!.*\n/, '')); process.exit(1); }
  if (a[0] === '--indice') return indice();
  if (a[0] === '--inbox') process.exit(inbox() ? 1 : 0);
  const e = pubblica(path.resolve(a[0]), process.argv.includes('--forza'));
  if (e.length) { console.error('Scheda non pubblicata:\n - ' + e.join('\n - ')); process.exit(1); }
  indice();
}
if (require.main === module) main();
module.exports = { pubblica, indice };
