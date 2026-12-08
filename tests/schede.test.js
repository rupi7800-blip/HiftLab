'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { completa, controllaForma, caricaArchivio } = require('../tools/schede.js');

const archivio = caricaArchivio(JSON.parse(fs.readFileSync(__dirname + '/../archivio-esercizi.json', 'utf8')));
const atleti = { atleti: [{ id: 'a', nome: 'Anna', profilo: { livello: 2, peso_kg: 60 }, attrezzatura: ['Corpo libero'], evita: ['push-up'], proteggere: ['spalle'], giorni_liberi: [1, 3], minuti_seduta: 20 }] };
const grezza = () => JSON.parse(fs.readFileSync(__dirname + '/../docs/esempio-grezzo.json', 'utf8'));
const ok = () => ({ id: 'prova', titolo: 'Prova', atleta: 'a', obiettivo: 'forza', inizio: '2026-12-14', giorni: [{ wd: 1, nome: 'A', esercizi: [{ id: 'QUA-001' }, { id: 'GLU-001' }] }] });

test('forma: campi obbligatori e id', () => {
  assert.ok(controllaForma({}).length >= 4);
  assert.ok(controllaForma({ ...ok(), id: 'Id Sbagliato' }).some(e => /«id»/.test(e)));
  assert.deepStrictEqual(controllaForma(ok()), []);
});
test('completa: calcola calendario, durate, kcal e volume', () => {
  const r = completa(ok(), archivio, atleti, {});
  assert.deepStrictEqual(r.errori, []);
  assert.strictEqual(r.scheda.calendario.length, r.scheda.programma.settimane);
  assert.ok(r.scheda.calcoli.kcal_settimana > 0);
  assert.ok(r.scheda.calcoli.sedute[0].minuti > 8);
  assert.ok(r.scheda.programma.giorni[0].esercizi[0].serie >= 1);
});
test('id archivio inesistente è un errore', () => {
  const g = ok(); g.giorni[0].esercizi[0].id = 'XXX-999';
  assert.ok(completa(g, archivio, atleti, {}).errori.some(e => /non esiste/.test(e)));
});
test('atleta sconosciuto è un errore', () => {
  assert.ok(completa({ ...ok(), atleta: 'zz' }, archivio, atleti, {}).errori.length);
});
test('grave: attrezzatura mancante', () => {
  const g = ok(); g.giorni[0].esercizi = [{ id: 'PET-004' }]; // richiede Rialzo
  assert.ok(completa(g, archivio, atleti, {}).gravi.some(e => /attrezzatura/.test(e)));
});
test('grave: livello dell\'esercizio troppo alto', () => {
  const g = ok(); g.giorni[0].esercizi = [{ id: 'QUA-003' }]; g.livello = 1;
  assert.ok(completa(g, archivio, atleti, {}).gravi.some(e => /livello/.test(e)));
});
test('grave: esercizio da evitare', () => {
  const g = ok(); g.giorni[0].esercizi = [{ id: 'PET-001' }];
  assert.ok(completa(g, archivio, atleti, {}).gravi.some(e => /evitare/.test(e)));
});
test('avvisi: zona da proteggere, giorni liberi, durata', () => {
  const g = ok(); g.giorni = [{ wd: 2, nome: 'A', esercizi: [{ id: 'SPA-001' }, { id: 'QUA-001' }, { id: 'GLU-001' }, { id: 'CORE-002' }] }];
  const aree = completa(g, archivio, atleti, {}).avvisi.map(a => a.area);
  for (const a of ['Zone da proteggere', 'Giorni', 'Durata']) assert.ok(aree.includes(a), a);
});
test('l\'esempio della documentazione si pubblica senza errori', () => {
  const at = JSON.parse(fs.readFileSync(__dirname + '/../dati/atleti.json', 'utf8'));
  const r = completa(grezza(), archivio, at, {});
  assert.deepStrictEqual([r.errori, r.gravi], [[], []]);
});
