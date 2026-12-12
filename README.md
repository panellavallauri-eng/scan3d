# Scansione 3D

Trasforma una foto in un rilievo 3D scaricabile in formato STL, direttamente nel browser. Non serve installare nulla.

**Provalo:** `https://TUO-UTENTE.github.io/NOME-REPOSITORY/`

## Come si usa

1. Apri il link dal telefono o dal computer.
2. Premi **Avvia livecam** (poi **Blocca il modello**), **Scatta una foto** oppure **Scegli dalla galleria**.
3. Regola l’altezza del rilievo e trascina il modello per ruotarlo.
4. Premi **Scarica STL**.

L’altezza del rilievo dipende dalla luminosità dell’immagine: non è una misura della profondità reale dell’oggetto.

## Privacy

Le immagini vengono elaborate sul tuo dispositivo e non vengono caricate online.

## Pubblicare la tua copia con GitHub Pages

1. Crea un repository **pubblico** su GitHub.
2. Con **Add file → Upload files** carica `index.html`, `scan3d.js` e `README.md` nella cartella principale.
3. Vai in **Settings → Pages**, scegli **Deploy from a branch**, ramo `main`, cartella `/ (root)`, poi **Save**.
4. Dopo qualche minuto l’indirizzo del sito compare nella stessa pagina.

## Inserire lo scanner in un altro sito

```html
<scan-3d></scan-3d>
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/panellavallauri-eng/scan3d@main/scan3d.js"></script>
```

La livecam richiede una pagina in HTTPS.
