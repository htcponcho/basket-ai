# Basket AI

Web aplikacija za telefon koja iz snimka košarkaškog šuta meri pokret tela.

- Sve se obrađuje na uređaju. Nema servera, naloga ni praćenja.
- Slanje na druge adrese blokira sam pregledač (Content-Security-Policy). Ako blokada ne radi, aplikacija ne otvara snimak.
- Sama nađe svaki šut na snimku i njegove trenutke: kad lopta krene gore, najniži položaj tela i izbačaj. Radi za snimak sa strane i spreda, uspravan i vodoravan.
- Uz snimak se bira vrsta šuta: iz mesta (i slobodna bacanja), skok šut ili iz kretanja. Istorija, trening i napredak se gledaju i po vrsti, a kad snimak više liči na neku drugu, aplikacija to napiše. Kad ima skoka, meri mu visinu, mesto doskoka i da li je lopta izbačena na vrhu.
- Na snimku sa strane prati loptu posle izbačaja i meri ugao pod kojim izlazi iz šake. Ako se lopta ne vidi dovoljno dugo, to i napiše, umesto da pogađa.
- Kad je ceo let u kadru, preko snimka crta liniju kojom je lopta išla do koša. Obruč se obeleži dodirom, pa pozeleni kad je upisan pogodak, a pocrveni kad je upisan promašaj.
- Libela pomaže da telefon na stalku stoji pravo, i levo-desno i napred-nazad. Na iPhone-u prvo traži dozvolu za senzor, i na pravom iPhone-u još nije probana. Bez libele nagib telefona nađe iz stubova i zgrada u pozadini i uračuna ga u uglove.
- Uz svaki izmereni broj prikazuje orijentir iz stručnih izvora, kad postoji, i ostale šuteve sa istog snimka.
- Posle treninga daje jedan savet i vežbu, sa izvorom i pouzdanošću, i pokaže šta se od šuta do šuta najviše razlikuje.
- Vodi spisak za vežbanje: šta se vežba sada, šta čeka i šta je sređeno. Nešto je sređeno tek kad je dobro na dva treninga zaredom, snimljena na isti način, a kad se posle opet pogorša, vraća se na spisak.
- Poredi dva šuta nacrtana linijama, poravnata na trenutak izbačaja, a pogotke i promašaje tek kad ih ima dovoljno.
- Prikazuje grafikone kroz treninge, samo za one snimljene pod istim uslovima, i piše da se nešto promenilo tek kad je to veće od slučajnog.
- Radi i bez interneta, pošto se jednom preuzme (oko 54 MB), i može da se doda kao ikonica na telefon ili računar.
- Prikazuje skelet preko snimka, sliku po sliku, a na snimku spreda i prste pomoćne ruke oko izbačaja.
- Pamti igrače i istoriju: brojeve svakog šuta, udaljenost i da li je šut bio pogodak ili promašaj. Snimci i slike se ne čuvaju.
- Podaci su samo na uređaju. Mogu da se izvezu u jedan fajl, obrišu i vrate, a početna podseća kad nešto još nije u kopiji.
- Na srpskom je i na engleskom. Jezik se menja klizačem SRB–ENG gore desno, a stručni izrazi su provereni u izvorima na oba jezika.
- Šta se meri, odakle su podaci i koliko merenje greši: [docs/struka.md](docs/struka.md).

## Bezbednost i oporavak

- Nema servera, baze ni naloga, pa sa interneta nema čemu da se pristupi. Javni su samo kod i prazna aplikacija, a podaci su u pregledaču na uređaju.
- Kad se jednom preuzme, aplikacija radi i ako sajt nestane. Sam sajt čuva GitHub nalog: ko može da pošalje izmenu na granu `main`, može i da promeni aplikaciju.
- Rezervna kopija i snimak se čitaju kao nepoznati fajlovi. Nemoguće vrednosti se ne primaju, a od cele kopije se preskače samo snimak koji je pokvaren.
- Kad neki ekran ne može da se prikaže, umesto bele strane stoji poruka, i podaci i tada mogu da se izvezu.
- Alati za objavljivanje su zaključani na tačnu izmenu, a skripte biblioteka se pri instalaciji ne pokreću.
- Svi sajtovi istog naloga na `github.io` dele podatke u pregledaču, pa na ovaj nalog ne treba postavljati drugi sajt sa tuđim kodom.
- Obrisan repozitorijum vlasnik može da vrati u roku od 90 dana, ili da kod sa svog računara pošalje u nov. Na istoj adresi podaci na uređaju ostaju, a na drugoj se vraćaju iz rezervne kopije.

## Pokretanje

```
npm install
npm run dev       # razvoj
npm test          # testovi
npm run build     # gotova verzija u dist/ i spisak fajlova za rad bez interneta, uz proveru blokade
npm run preview   # gotova verzija, bez dodatnih zaglavlja, kao na GitHub Pages
```

Rad bez interneta je dozvoljen samo za objavljenu adresu. Za probu na drugoj: `ADRESA=http://localhost:4173/ npm run build`.

## Tuđi delovi

- [MediaPipe Tasks Vision](https://www.npmjs.com/package/@mediapipe/tasks-vision) i modeli Pose Landmarker (heavy) i Hand Landmarker, Apache-2.0
- [Mediabunny](https://mediabunny.dev), MPL-2.0
- React, MIT
