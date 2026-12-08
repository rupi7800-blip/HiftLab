#!/usr/bin/env node
'use strict';
/* Porta avanti il numero di versione dell'app (version.json e data-version in index.html), così i telefoni
   mostrano il tasto «Aggiorna». Uso: node tools/versione.js [nota]   (da lanciare dopo ogni modifica al sito) */
const fs = require('fs'), path = require('path');
const R = path.resolve(__dirname, '..'), vj = path.join(R, 'version.json'), ix = path.join(R, 'index.html');
const v = JSON.parse(fs.readFileSync(vj, 'utf8'));
const [a, b, c] = v.version.split('.').map(Number), nuova = `${a}.${b}.${c + 1}`, d = new Date();
v.version = nuova; v.date = [d.getDate(), d.getMonth() + 1, d.getFullYear()].map((x, i) => String(x).padStart(i ? 2 : 2, '0')).join('/');
v.notes = [process.argv[2] || 'Aggiornamento'];
fs.writeFileSync(vj, JSON.stringify(v, null, 2) + '\n', 'utf8');
fs.writeFileSync(ix, fs.readFileSync(ix, 'utf8').replace(/(aggiornamenti\.js" data-version=")[^"]*/, `$1${nuova}`), 'utf8');
console.log('versione', nuova);
