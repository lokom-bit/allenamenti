# Diario allenamenti

App per telefono (iPhone e Android) per salvare e seguire gli allenamenti.
Funziona offline e i dati restano solo sul telefono: nessun account, nessun server.

## Cosa fa
- Incolli il testo di una scheda (es. `Squat 4x8 60kg rec 2'`) e l'app lo trasforma in esercizi e serie.
- Spunti le serie fatte: parte da solo il timer di recupero (suono + vibrazione su Android).
- ▶ per le serie a tempo (plank, tenute…).
- Modifica, elimina (con «Annulla»), «Ripeti oggi» per copiare un allenamento con la data di oggi.
- Condividi come testo, progressi con il carico massimo per esercizio.
- Backup: esporta/importa un file JSON dalla scheda «Dati».

## Formati riconosciuti
- `4x10`, `3 x 8`, `3 serie da 12`, `3x8-10`, `3xmax`
- Peso: `80kg`, `@100`, oppure per serie `60/70/80kg`
- Tempo: `30"`, `30''`, `45s`, `10'`, `1'30`
- Recupero: `rec 2'`, `recupero 90"`, `rest 60s`, `pausa 1'`
- Righe che finiscono con `:` o in MAIUSCOLO diventano sezioni; righe in minuscolo sotto un esercizio diventano note.

## Installazione sul telefono
Apri l'indirizzo GitHub Pages dell'app, poi:
- **iPhone (Safari):** tasto Condividi → «Aggiungi alla schermata Home».
- **Android (Chrome):** menu ⋮ → «Installa app».
