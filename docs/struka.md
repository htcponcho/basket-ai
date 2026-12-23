# Stručna osnova za analizu šuta

Ovo je izvor za sve poruke i pragove u aplikaciji. Pravilo: aplikacija ne sme da tvrdi ništa što ovde nema izvor.
Sakupljeno 23.12.2026. Ocena „koliko je dokazano“ je naša procena na osnovu pročitanih radova, ne zvanična ocena.

## 1. Najvažniji zaključci

1. **Ne postoji jedan ispravan ugao.** I kod iskusnih igrača različiti stilovi daju sličan procenat [1].
2. **Doslednost je važnija od idealnog položaja.** Što manje varira brzina kojom igrač izbacuje loptu, to je procenat bolji (korelacija −0,96 za trojke i −0,88 za slobodna, 12 igrača) [2].
3. **Pogodak i promašaj istog dobrog šutera se jedva razlikuju po uglovima.** U jednom radu se razlikovalo samo bočno odstupanje podlaktice: 7,2° kod pogodaka i 10,7° kod promašaja [3]. U drugom, sa 3D sistemom od devet kamera, nijedan ugao zgloba nije pokazao razliku [4].
4. **Razlike između boljih i slabijih šutera su veće** i zato su korisnije kao orijentir [3].
5. **Ispitanici su uglavnom odrasli.** Brojke odraslih se ne primenjuju na dete kao norma.

## 2. Šta merimo i šta o tome kažu istraživanja

„Bolji“ su šuteri slobodnih bacanja sa 70% i više, „slabiji“ ispod 70% [3], [4].

| Šta merimo | Kamera | Nalaz | Koliko je dokazano |
|---|---|---|---|
| Bočno odstupanje podlaktice od vertikale, na početku šuta | spreda | Bolji 7,9° ± 7,2, slabiji 19,8° ± 17,6. Jedini ugao koji je razlikovao i pogodak od promašaja [3] | Srednje: najjači signal, ali jedan rad |
| Ugao lakta na početku šuta | sa strane | Bolji 71,9° ± 5,6, slabiji 80,5° ± 6,3 [3]. Rad iz 2023. nije našao razliku [4] | Slabo: radovi se ne slažu |
| Savijenost kolena u pripremi | sa strane | Bolji 108,5° ± 9,8, slabiji 117,9° ± 16,3 [3]. Isto za trojke [5]. Za slobodna rad [4] nije našao razliku | Srednje |
| Mirnoća pokreta (brzina opružanja kolena) | sa strane | Bolji šutiraju smirenije: 213°/s naspram 269°/s [4] | Srednje |
| Nagib trupa napred pri izbačaju | sa strane | Bolji su uspravniji, razlika je oko 3° [4] | Srednje, ali je manja od naše greške merenja |
| Visina izbačaja | sa strane | Bolji izbacuju više [4] | Srednje, zavisi od visine igrača |
| Širina stava | spreda | Bolji šuteri trojki imaju širi stav [5] | Slabo: jedan rad |
| Ispruženost lakta pri izbačaju | sa strane | Oko 160° i kod boljih i kod slabijih [4] | Ne razlikuje šutere, služi za proveru merenja |
| Ponovljivost svega navedenog | obe | Vidi zaključak 2. Kod promašaja je veća i neusklađenost lakta i šake neposredno pre izbačaja [6] | Najbolje dokazano |

Pravilo „lakat mora biti 90°“ **ne koristimo**: često se ponavlja među trenerima, ali ga ovi radovi ne potvrđuju.

## 3. Šta je drugačije kod dece

- Dečaci od 12,1 ± 1,4 godine kad šutiraju izdaleka (6,4 m naspram 2,8 m) izbacuju loptu niže (1,79 m naspram 1,93 m), pod manjim uglom (57,8° naspram 68,7°) i brže [1]. Udaljenost, dakle, menja tehniku.
- Deca u odnosu na odrasle izbacuju loptu niže i brže, a razlike se objašnjavaju telesnom građom i iskustvom [7].
- Ako je pokret čist izbliza, a kvari se izdaleka, uzrok je verovatno snaga, a ne tehnika [8]. Tada se smanjuje udaljenost, a ne ispravlja lakat.
- **Posledica:** porede se samo šutevi sa iste udaljenosti. Udaljenost se upisuje uz svaki trening.

## 4. Od zapažanja do vežbe

Ovo su trenerska iskustva, ne naučni dokazi. Aplikacija ih prikazuje kao „mogući uzrok“.

| Šta se vidi | Mogući uzrok | Šta probati |
|---|---|---|
| Lakat ide u stranu | Nedostatak snage ili lopta kreće ispred glave [9] | Šut jednom rukom izbliza, koji uspeva samo kad je lakat na mestu [9] |
| Promašaji su kratki | Slab rad nogu, nedovršen pokret šake ili neujednačen ritam [9] | Više savijanja u kolenima, kraća udaljenost |
| Promašaji idu u stranu | Stopala nisu okrenuta ka košu ili lakat beži [9] | Prvo proveriti stav, pa lakat |
| Lopta se zavrti po obruču i izađe | Bočna rotacija zbog šake ili palca [9] | Šut jednom rukom izbliza |
| Ruka se spušta odmah posle izbačaja | Nedovršen pokret | Zadržati ruku gore dok lopta ne stigne do koša [10] |
| Doskok je svaki put na drugom mestu | Slaba ravnoteža [8] | Stav u širini ramena, kraća udaljenost |

Redosled ispravljanja kod mladih: prvo stav i ravnoteža, zatim završni pokret, a ono što dolazi od manjka snage se ostavlja [8]. **Jedna stvar po treningu** [9].

## 5. Koliko naše merenje može da se veruje

- **Greška modela:** prosečno 9–10° u sportskim pokretima, najveća kod lakta [11]. Rad nije ispitivao naš model na košarkaškom šutu, pa ćemo grešku sami proveriti posle Faze 1.
- **Broj slika u sekundi:** pri izbačaju se lakat dečaka opruža oko 600°/s [1]. Razlika između dva susedna frejma je 20° na 30 fps, 10° na 60 fps, 5° na 120 fps i 2,5° na 240 fps.
- **Broj šuteva:** za razliku od 3,5°, kolika je nađena u radu [3], treba oko **85 pogodaka i 85 promašaja**. Sa po 12 pouzdano se vidi tek razlika od oko 9°. (Naš račun: snaga testa 80%, prag 5%, rasipanje 8,2°.)

Zato aplikacija:

- ne donosi zaključak na osnovu jednog šuta;
- uz svaku vrednost prikazuje rasipanje i broj šuteva;
- piše „nema dovoljno podataka“ kad je razlika manja od one koja može pouzdano da se vidi;
- poredi samo snimke sa istog mesta kamere, iste udaljenosti i istog broja slika u sekundi.

## Izvori

1. França i sar. 2021, pregled radova o skok-šutu mladih: https://www.mdpi.com/1660-4601/18/6/3283
2. Doslednost izbačaja i procenat šuta, 2021: https://pmc.ncbi.nlm.nih.gov/articles/PMC8256521/
3. Cabarkapa i sar. 2021, slobodna bacanja, video analiza: https://pdfs.semanticscholar.org/f8cc/3a170fddfea0dae543e01dc3db62f3113240.pdf
4. Cabarkapa i sar. 2023, slobodna bacanja, 3D sistem: https://www.frontiersin.org/articles/10.3389/fspor.2023.1208915
5. Cabarkapa i sar. 2026, trojke (pročitan sažetak): https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2026.1732293
6. Mullineaux i Uhl 2010, promašaji i čisti pogoci (pročitan samo opis sažetka): https://scholars.uky.edu/en/publications/coordination-variability-and-kinematics-of-misses-versus-swishes-/
7. Okazaki i Rodacki 2018, deca i odrasli: https://doi.org/10.5114/hm.2018.73615
8. Kima, šta prvo ispravljati kod mladih (trenerski članak): https://kima.coach/learn/training/youth-shooting-form-what-to-fix-first
9. ShootingStat, česte greške, poziva se na Hala Wissela i NBC Camps (trenerski članak): https://www.shootingstat.com/en/learn/technique/common-shooting-mistakes
10. Ballarat Basketball, vežbe šuta (klupski priručnik): https://ballaratbasketball.com/wp-content/uploads/2024/06/SHOOTING.pdf
11. Tačnost prepoznavanja poze u sportu, 2024: https://link.springer.com/article/10.1007/s12283-024-00460-w
