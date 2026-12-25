/** Izvori na koje se poruke pozivaju. Redni brojevi su isti kao u docs/struka.md. */
export interface Izvor {
  ime: string;
  vrsta: 'istraživanje' | 'treneri';
  adresa: string;
}

export const IZVORI: Record<number, Izvor> = {
  1: { ime: 'França i sar. 2021, pregled radova o skok-šutu mladih', vrsta: 'istraživanje', adresa: 'https://www.mdpi.com/1660-4601/18/6/3283' },
  2: { ime: 'Doslednost izbačaja i procenat šuta, 2021, 12 igrača', vrsta: 'istraživanje', adresa: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8256521/' },
  3: { ime: 'Cabarkapa i sar. 2021, 17 odraslih', vrsta: 'istraživanje', adresa: 'https://pdfs.semanticscholar.org/f8cc/3a170fddfea0dae543e01dc3db62f3113240.pdf' },
  4: { ime: 'Cabarkapa i sar. 2023, 34 odrasla', vrsta: 'istraživanje', adresa: 'https://www.frontiersin.org/articles/10.3389/fspor.2023.1208915' },
  5: { ime: 'Cabarkapa i sar. 2026, trojke', vrsta: 'istraživanje', adresa: 'https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2026.1732293' },
  8: { ime: 'Kima, šta prvo ispravljati kod mladih', vrsta: 'treneri', adresa: 'https://kima.coach/learn/training/youth-shooting-form-what-to-fix-first' },
  9: { ime: 'ShootingStat, česte greške', vrsta: 'treneri', adresa: 'https://www.shootingstat.com/en/learn/technique/common-shooting-mistakes' },
  10: { ime: 'Ballarat Basketball, vežbe šuta', vrsta: 'treneri', adresa: 'https://ballaratbasketball.com/wp-content/uploads/2024/06/SHOOTING.pdf' },
  12: { ime: 'Kolena pri doskoku, video i 3D sistem, 2016', vrsta: 'istraživanje', adresa: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4890697/' },
  16: { ime: 'Vickers i sar. 2019, pogled u obruč, 12 vrhunskih igrača', vrsta: 'istraživanje', adresa: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6836760/' },
  17: { ime: 'Sportplan, šut kod mladih', vrsta: 'treneri', adresa: 'https://www.sportplan.net/drills/Basketball/trends/form-shooting-youth-foundation-2025-02.jsp' },
  18: { ime: 'Basketball For Coaches, osnove šuta', vrsta: 'treneri', adresa: 'https://www.basketballforcoaches.com/two-steps-great-shooter/' },
  19: { ime: 'Under Armour, kako se šutira', vrsta: 'treneri', adresa: 'https://www.underarmour.com/en-us/t/playbooks/basketball/how-to-shoot-a-basketball-better' },
  20: { ime: 'Human Kinetics, odlomak iz knjige Hala Wissela', vrsta: 'treneri', adresa: 'https://us.humankinetics.com/blogs/excerpt/develop-your-shot-with-shooting-mechanics' },
  22: { ime: "X's & O's of Basketball, pomoćna ruka", vrsta: 'treneri', adresa: 'http://coachingbetterbball.blogspot.com/2010/04/proper-use-of-guide-hand-in-shooting.html' },
  23: { ime: 'GRIND, tehnika šuta (blog prodavca opreme)', vrsta: 'treneri', adresa: 'https://www.grindbasketball.com/blogs/blog/basketball-shooting-form-breakdown' },
  25: { ime: 'Basketball Xpert, šut sa pomoćnom rukom', vrsta: 'treneri', adresa: 'https://basketballxpert.com/drills/details/two-hand-form-shooting-with-the-guide-hand' },
  26: { ime: 'Human Kinetics, odlomak o šutu', vrsta: 'treneri', adresa: 'https://us.humankinetics.com/blogs/excerpt/shooting' },
  28: { ime: 'Univerzitet Severna Karolina 2009, simulacija slobodnih bacanja', vrsta: 'istraživanje', adresa: 'https://news.ncsu.edu/?p=579' },
  29: { ime: 'Okazaki i Rodacki 2012, skok šut sa tri udaljenosti, 10 iskusnih odraslih', vrsta: 'istraživanje', adresa: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3737873' },
  30: { ime: 'Cabarkapa i sar. 2022, 10 profesionalaca', vrsta: 'istraživanje', adresa: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9590067/' },
  31: { ime: 'Cabarkapa i sar. 2021, šut iz mesta i posle koraka, 29 odraslih', vrsta: 'istraživanje', adresa: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8822900/' },
  33: { ime: "Coach's Clipboard, skok šut", vrsta: 'treneri', adresa: 'https://www.coachesclipboard.net/youth/JumpShot.html' },
  34: { ime: 'Pro Skills Basketball, ravnoteža u šutu', vrsta: 'treneri', adresa: 'https://proskillsbasketball.com/?p=1561' },
  35: { ime: 'Hal Wissel, vežbe šuta posle driblinga', vrsta: 'treneri', adresa: 'https://www.coachesclipboard.net/youth/WisselShootingShootingDrills2.html' },
};

/** Koliko je nešto dokazano. Ovo je naša procena iz pročitanih radova: docs/struka.md, odeljak 2. */
export const DOKAZI = {
  srednje: 'srednje dokazano, u malom broju istraživanja',
  slabo: 'slabo dokazano, istraživanja su mala ili se ne slažu',
  treneri: 'iskustvo trenera, bez istraživanja',
  nema: 'nemamo izvor koji se odnosi na šut',
} as const;
export type Dokaz = keyof typeof DOKAZI;
