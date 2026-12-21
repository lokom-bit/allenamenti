# Diario allenamenti

App per telefono (iPhone e Android) per salvare gli allenamenti incollando la scheda del coach.
È una web app installabile (PWA): si aggiunge alla schermata Home come un'app normale,
funziona senza rete e **i dati restano solo sul telefono** (nessun server, nessun account).

**Indirizzo dell'app:** https://lokom-bit.github.io/allenamenti/
(file su https://github.com/lokom-bit/allenamenti)

## Cosa fa

- **Incolli il testo** della scheda e l'app riconosce esercizi, serie × ripetizioni, secondi,
  carichi, % del massimale, recuperi, «per gamba / per lato», note e blocchi. Vedi l'anteprima prima di salvare.
- **In palestra** tocchi i cerchi per segnare le serie fatte; parte da solo il timer di recupero
  (`p3'` → 3:00). Le righe a tempo (`4x5"`) hanno un pulsante ▶ per il timer della tenuta.
- **Modifichi tutto**: nome, lato, note, righe di serie, carichi; sposti o elimini esercizi e blocchi (con «Annulla»).
- **Ripeti** un allenamento passato con la data di oggi, o **condividilo come testo** (stesso formato della scheda).
- **Progressi**: allenamenti per settimana e, per ogni esercizio, carico massimo, grafico nel tempo e storico.
- **Backup**: esporti un file `.json` e lo reimporti quando serve.

## Come metterla sul telefono

L'app va pubblicata **una volta** su un indirizzo `https` (gratis). Quell'indirizzo serve solo
a scaricare i file dell'app: i tuoi allenamenti non passano mai da lì.

**Opzione A — GitHub Pages (consigliata, gratuita e stabile)**

1. Crea un account su github.com e un nuovo repository pubblico, per esempio `allenamenti`.
2. «Add file» → «Upload files»: trascina tutto il contenuto di questa cartella
   (`index.html`, `styles.css`, `sw.js`, `manifest.webmanifest`, le cartelle `js` e `icons`). Conferma con «Commit changes».
3. «Settings» → «Pages» → Source «Deploy from a branch», branch `main`, cartella `/ (root)` → «Save».
4. Dopo un minuto l'app è su `https://TUONOME.github.io/allenamenti/`.

**Opzione B — Netlify Drop**: apri app.netlify.com/drop e trascina la cartella
(con un account gratuito il sito resta online).

**Poi, sul telefono**

- **iPhone / iPad**: apri l'indirizzo con **Safari** → Condividi → «Aggiungi alla schermata Home».
  Da lì in poi apri sempre l'app dall'icona: su iPhone l'app installata ha un archivio separato da quello di Safari.
- **Android**: apri l'indirizzo con **Chrome** → menu ⋮ → «Installa app».

Dopo la prima apertura funziona anche in modalità aereo.

## I tuoi dati

- Sono salvati sul telefono, legati all'indirizzo dell'app. Se cambi indirizzo, cambi telefono o
  disinstalli l'app, li ritrovi solo con un backup: **Altro → Esporta backup** ogni tanto, poi
  **Importa backup** sul nuovo indirizzo o telefono.
- Non c'è sincronizzazione automatica tra dispositivi.

## Come scrivere un allenamento

| Testo | Significato |
|---|---|
| `2x10` | 2 serie da 10 ripetizioni |
| `x6` | 1 serie da 6 |
| `3x180kg` | 3 ripetizioni con 180 kg |
| `4x5"` / `4x15-20"` | 4 serie da 5 secondi / da 15–20 secondi |
| `70%` | percentuale del massimale |
| `p3'` | recupero di 3 minuti (`p90"` = 90 secondi) |
| `per gamba`, `per lato` | esercizio su un lato |
| `+` oppure `-` | separano serie diverse dello stesso esercizio |
| `( … )` | nota (un `p5'` dentro la nota vale per le serie senza recupero) |
| riga vuota | nuovo blocco |
| RIGA IN MAIUSCOLO | titolo (la prima), poi nome del blocco |
| `21/12/2026` | data dell'allenamento |

Esempio: `Hip thrust x6 70% 125kg p3' + 3x180kg - 2x190kg - 2x210kg (carico in crescendo p5')`
diventa quattro righe: 6 rip. a 125 kg (70%, rec 3′), poi 3 a 180, 2 a 190 e 2 a 210 kg con 5′ di recupero.

## Limiti

- Il timer suona solo con l'app aperta in primo piano (lo schermo resta acceso mentre corre, dove il telefono lo permette).
  Su iPhone la modalità silenziosa toglie il suono; la vibrazione funziona solo su Android.

## Aggiornare l'app

Dopo aver modificato i file, cambia `VERSION` in `sw.js` (per esempio `allenamenti-v2`) e ricaricali sull'hosting.
Su GitHub: apri il repository, entra nel file e usa la matita per modificarlo, oppure «Add file» → «Upload files»
per sostituirlo; dopo circa un minuto GitHub Pages pubblica la nuova versione.
Il telefono userà la nuova versione dalla seconda apertura. I dati salvati restano.

## File

- `index.html`, `styles.css` — pagina e stile
- `js/app.js` — interfaccia; `js/parser.js` — lettura del testo della scheda; `js/store.js` — archivio sul telefono (IndexedDB)
- `sw.js` — funzionamento offline; `manifest.webmanifest` e `icons/` — installazione e icona
