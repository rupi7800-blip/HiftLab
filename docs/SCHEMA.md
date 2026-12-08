# Formato di una scheda

## Cosa scrive l'assistente (file «grezzo»)

L'assistente (Claude, Gemini o altro) scrive **solo le scelte**: quali esercizi, in quali giorni, con quali serie.
**Non scrive** durate, calendario settimana per settimana, carichi progressivi, serie settimanali per muscolo, calorie né avvisi:
li calcola `tools/schede.js` con gli stessi moduli dell'app (`programma-core.js`, `analisi-core.js`, `hift-method-core.js`).

```json
{
  "id": "2026-12-14-roberto-forza",
  "titolo": "Forza di base, 3 giorni",
  "atleta": "roberto",
  "obiettivo": "forza",
  "livello": 2,
  "settimane": 8,
  "inizio": "2026-12-14",
  "modello": "lineare",
  "scarico": 4,
  "note": "testo libero",
  "giorni": [
    { "wd": 1, "nome": "Giorno A", "esercizi": [
      { "id": "QUA-003" },
      { "id": "PET-004", "serie": 4, "rip": [8, 12], "kg": 20, "rec": 90, "rir": 2, "note": "…" },
      { "id": "CORE-015", "sec": 30 }
    ] }
  ]
}
```

- **Obbligatori:** `id` (minuscole, numeri, trattini), `titolo`, `atleta`, `obiettivo`, `inizio` (AAAA-MM-GG), `giorni`.
- **`obiettivo`:** `forza`, `ipertrofia`, `potenza`, `resistenza`, `dimagrimento`, `salute`.
- **`modello`:** `lineare`, `ondulata`, `blocchi` (se manca: lineare). **`scarico`:** una settimana leggera ogni N (0 = nessuna).
- **`livello`** 1–3 (se manca: quello dell'atleta). **`settimane`** 1–52 (se manca: 8).
- **`giorni[].wd`:** da 1 (lunedì) a 7 (domenica).
- **Esercizi:** si indicano con l'`id` di `archivio-esercizi.json` (es. `QUA-003`). Il nome e il gruppo muscolare vengono dall'archivio.
  Tutti i parametri sono facoltativi: se mancano, valgono i valori dell'obiettivo (tabella in `PROGRAMMA.md`).
  `serie`, `rip` (numero o `[min, max]`), `sec` (esercizio a tempo), `kg`, `pct` (% del massimale), `rec` (secondi), `rir`, `note`.
- **Non inventare id:** se un esercizio non è in archivio, la scheda non viene pubblicata.

Esempio completo: `docs/esempio-grezzo.json`.

## Atleti (`dati/atleti.json`)

`{"atleti": [{"id", "nome", "profilo": {"sesso", "eta", "peso_kg", "altezza_cm", "livello", "obiettivo"}, "attrezzatura": [...], "evita": [...], "proteggere": [...], "giorni_liberi": [1,3,5], "max_sedute": 4, "minuti_seduta": 60}]}`

- `attrezzatura`: nomi come in `archivio-esercizi.json` (campo `attrezzi`: Corpo libero, TRX, Rialzo, Kettlebell, Manubri, Elastici…).
- `evita`: parole intere cercate nel nome, nella categoria e nella descrizione dell'esercizio (es. «salto», «push-up»).
- `proteggere`: gruppi muscolari da non sovraccaricare (`petto`, `dorso`, `spalle`, `quadricipiti`, `glutei`, `core`).

`dati/preferenze.json` contiene i valori di partenza (minuti per seduta, giorni liberi, modello, scarico); il profilo dell'atleta ha la precedenza.

## Controlli automatici

Problemi **gravi** (**bloccano** la pubblicazione, salvo `--forza`):
- esercizio che richiede attrezzatura che l'atleta non ha;
- esercizio di livello superiore a quello della scheda;
- esercizio che contiene una parola di `evita`.

**Errori** di forma (id inesistente, atleta sconosciuto, giorno senza esercizi, due giorni nello stesso giorno della settimana) bloccano sempre.

**Avvisi** (la scheda si pubblica e li mostra): tutte le regole di `programma-core.js` (volume per gruppo, recupero tra sedute,
equilibrio spinta/trazione, periodizzazione, intensità rispetto all'obiettivo), zone da proteggere, giorni non liberi,
sedute oltre i minuti disponibili, troppe sedute a settimana.

## Il file completo (`dati/schede/<id>.json`)

`{"formato": "hift-scheda", "id", "titolo", "atleta", "obiettivo", "livello", "inizio", "settimane", "modello", "scarico", "note",
"programma": {…come nella sezione Crea…}, "calendario": [settimane con carichi e ripetizioni già calcolati],
"calcoli": {"sedute": [{nome, wd, minuti, kcal}], "serie_settimanali", "frequenza", "kcal_settimana"}, "avvisi": [...]}`

Il blocco `programma` si importa nella sezione **Crea** dell'app (formato `hift-programma`). `dati/index.json` è generato: non modificarlo a mano.
