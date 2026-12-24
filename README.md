# Basket AI

Web aplikacija za telefon koja iz snimka košarkaškog šuta meri pokret tela.

- Sve se obrađuje na uređaju. Nema servera, naloga ni praćenja.
- Slanje na druge adrese blokira sam pregledač (Content-Security-Policy). Ako blokada ne radi, aplikacija ne otvara snimak.
- Sama nađe svaki šut na snimku i njegove trenutke: kad lopta krene gore, najdublji čučanj i izbačaj. Radi za snimak sa strane i spreda.
- Uz svaki izmereni broj prikazuje orijentir iz stručnih izvora, kad postoji, i ostale šuteve sa istog snimka.
- Prikazuje skelet preko snimka, sliku po sliku.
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
