import type { Dvojezicno } from './jezik.ts';

/** Izvori na koje se poruke pozivaju. Redni brojevi su isti kao u docs/struka.md. */
export interface Izvor {
  ime: Dvojezicno;
  vrsta: 'istraživanje' | 'treneri';
  adresa: string;
}

const istrazivanje = (sr: string, en: string, adresa: string): Izvor => ({ ime: { sr, en }, vrsta: 'istraživanje', adresa });
const treneri = (sr: string, en: string, adresa: string): Izvor => ({ ime: { sr, en }, vrsta: 'treneri', adresa });

export const IZVORI: Record<number, Izvor> = {
  1: istrazivanje(
    'França i sar. 2021, pregled radova o skok šutu mladih',
    'França et al. 2021, review of studies on the jump shot in young players',
    'https://www.mdpi.com/1660-4601/18/6/3283',
  ),
  2: istrazivanje(
    'Doslednost izbačaja i procenat šuta, 2021, 12 igrača',
    'Release consistency and shooting percentage, 2021, 12 players',
    'https://pmc.ncbi.nlm.nih.gov/articles/PMC8256521/',
  ),
  3: istrazivanje(
    'Cabarkapa i sar. 2021, 17 odraslih',
    'Cabarkapa et al. 2021, 17 adults',
    'https://pdfs.semanticscholar.org/f8cc/3a170fddfea0dae543e01dc3db62f3113240.pdf',
  ),
  4: istrazivanje(
    'Cabarkapa i sar. 2023, 34 odrasla',
    'Cabarkapa et al. 2023, 34 adults',
    'https://www.frontiersin.org/articles/10.3389/fspor.2023.1208915',
  ),
  5: istrazivanje(
    'Cabarkapa i sar. 2026, trojke',
    'Cabarkapa et al. 2026, three-pointers',
    'https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2026.1732293',
  ),
  8: treneri(
    'Kima, šta prvo ispravljati kod mladih',
    'Kima, what to fix first in young players',
    'https://kima.coach/learn/training/youth-shooting-form-what-to-fix-first',
  ),
  9: treneri(
    'ShootingStat, česte greške',
    'ShootingStat, common mistakes',
    'https://www.shootingstat.com/en/learn/technique/common-shooting-mistakes',
  ),
  10: treneri(
    'Ballarat Basketball, vežbe šuta',
    'Ballarat Basketball, shooting drills',
    'https://ballaratbasketball.com/wp-content/uploads/2024/06/SHOOTING.pdf',
  ),
  12: istrazivanje(
    'Kolena pri doskoku, video i 3D sistem, 2016',
    'Knees on landing, video and a 3D system, 2016',
    'https://pmc.ncbi.nlm.nih.gov/articles/PMC4890697/',
  ),
  16: istrazivanje(
    'Vickers i sar. 2019, pogled u obruč, 12 vrhunskih igrača',
    'Vickers et al. 2019, looking at the rim, 12 elite players',
    'https://pmc.ncbi.nlm.nih.gov/articles/PMC6836760/',
  ),
  17: treneri(
    'Sportplan, šut kod mladih',
    'Sportplan, youth shooting',
    'https://www.sportplan.net/drills/Basketball/trends/form-shooting-youth-foundation-2025-02.jsp',
  ),
  18: treneri(
    'Basketball For Coaches, osnove šuta',
    'Basketball For Coaches, shooting basics',
    'https://www.basketballforcoaches.com/two-steps-great-shooter/',
  ),
  19: treneri(
    'Under Armour, kako se šutira',
    'Under Armour, how to shoot',
    'https://www.underarmour.com/en-us/t/playbooks/basketball/how-to-shoot-a-basketball-better',
  ),
  20: treneri(
    'Human Kinetics, odlomak iz knjige Hala Wissela',
    'Human Kinetics, excerpt from a book by Hal Wissel',
    'https://us.humankinetics.com/blogs/excerpt/develop-your-shot-with-shooting-mechanics',
  ),
  22: treneri(
    "X's & O's of Basketball, pomoćna ruka",
    "X's & O's of Basketball, the guide hand",
    'http://coachingbetterbball.blogspot.com/2010/04/proper-use-of-guide-hand-in-shooting.html',
  ),
  23: treneri(
    'GRIND, tehnika šuta (blog prodavca opreme)',
    'GRIND, shooting form (an equipment seller’s blog)',
    'https://www.grindbasketball.com/blogs/blog/basketball-shooting-form-breakdown',
  ),
  25: treneri(
    'Basketball Xpert, šut sa pomoćnom rukom',
    'Basketball Xpert, shooting with the guide hand',
    'https://basketballxpert.com/drills/details/two-hand-form-shooting-with-the-guide-hand',
  ),
  26: treneri(
    'Human Kinetics, odlomak o šutu',
    'Human Kinetics, excerpt on shooting',
    'https://us.humankinetics.com/blogs/excerpt/shooting',
  ),
  28: istrazivanje(
    'Državni univerzitet Severne Karoline 2009, simulacija slobodnih bacanja',
    'North Carolina State University 2009, simulation of free throws',
    'https://news.ncsu.edu/?p=579',
  ),
  29: istrazivanje(
    'Okazaki i Rodacki 2012, skok šut sa tri udaljenosti, 10 iskusnih odraslih',
    'Okazaki and Rodacki 2012, jump shots from three distances, 10 experienced adults',
    'https://pmc.ncbi.nlm.nih.gov/articles/PMC3737873',
  ),
  30: istrazivanje(
    'Cabarkapa i sar. 2022, 10 profesionalaca',
    'Cabarkapa et al. 2022, 10 professionals',
    'https://pmc.ncbi.nlm.nih.gov/articles/PMC9590067/',
  ),
  31: istrazivanje(
    'Cabarkapa i sar. 2021, šut iz mesta i posle koraka, 29 odraslih',
    'Cabarkapa et al. 2021, shots from a stand and after a step, 29 adults',
    'https://pmc.ncbi.nlm.nih.gov/articles/PMC8822900/',
  ),
  33: treneri(
    "Coach's Clipboard, skok šut",
    "Coach's Clipboard, the jump shot",
    'https://www.coachesclipboard.net/youth/JumpShot.html',
  ),
  34: treneri(
    'Pro Skills Basketball, ravnoteža u šutu',
    'Pro Skills Basketball, balance in the shot',
    'https://proskillsbasketball.com/?p=1561',
  ),
  35: treneri(
    'Hal Wissel, vežbe šuta posle driblinga',
    'Hal Wissel, drills for shooting off the dribble',
    'https://www.coachesclipboard.net/youth/WisselShootingShootingDrills2.html',
  ),
  46: treneri(
    "Coach's Clipboard, osnove šuta",
    "Coach's Clipboard, shooting fundamentals",
    'https://www.coachesclipboard.net/Shooting.html',
  ),
};

/** Koliko je nešto dokazano. Ovo je naša procena iz pročitanih radova: docs/struka.md, odeljak 2. */
export const DOKAZI = {
  srednje: { sr: 'srednje dokazano, u malom broju istraživanja', en: 'moderate evidence, from a small number of studies' },
  slabo: { sr: 'slabo dokazano, istraživanja su mala ili se ne slažu', en: 'weak evidence, the studies are small or disagree' },
  treneri: { sr: 'iskustvo trenera, bez istraživanja', en: 'coaching experience, no studies' },
  nema: { sr: 'nemamo izvor koji se odnosi na šut', en: 'we have no source that is about shooting' },
} satisfies Record<string, Dvojezicno>;
export type Dokaz = keyof typeof DOKAZI;
