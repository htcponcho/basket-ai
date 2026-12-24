# Basket AI

Web aplikacija za telefon koja iz snimka košarkaškog šuta meri pokret tela.

- Sve se obrađuje na uređaju. Nema servera, naloga ni praćenja.
- Slanje na druge adrese blokira sam pregledač (Content-Security-Policy). Ako blokada ne radi, aplikacija ne otvara snimak.
- Prikazuje skelet preko snimka, sliku po sliku, i uglove tela za snimak sa strane ili spreda.
- Šta se meri, odakle su podaci i koliko merenje greši: [docs/struka.md](docs/struka.md).

## Pokretanje

```
npm install
npm run dev       # razvoj
npm test          # testovi
npm run build     # gotova verzija u dist/, uz proveru blokade
npm run preview   # gotova verzija, bez dodatnih zaglavlja, kao na GitHub Pages
```

## Tuđi delovi

- [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) i model Pose Landmarker (heavy), Apache-2.0
- [Mediabunny](https://mediabunny.dev), MPL-2.0
- React, MIT
