import { useEffect, useState } from 'react';
import { odIzbacaja } from './izvestaj.ts';
import { tr } from './jezik.ts';
import {
  type DeoKretnje, type Kretnja, KRETNJA_FPS, KRETNJA_PRE, KRETNJA_SLIKA, okvirKretnje, tackaKretnje, vremeKretnje,
} from './obrada/kretnja.ts';
import { druga, type Strana, STRANE } from './obrada/tacke.ts';
import { OKO_IZNAD_UHA, type Pogled } from './obrada/uglovi.ts';

const RUKA: [DeoKretnje, DeoKretnje][] = [['rame', 'lakat'], ['lakat', 'saka'], ['saka', 'prsti']];
const OSTALO: [DeoKretnje, DeoKretnje][] = [['rame', 'kuk'], ['kuk', 'koleno'], ['koleno', 'clanak'], ['clanak', 'stopalo']];
/** Poluprečnik glave, u dužinama trupa. */
const GLAVA = 0.21;
/** Visina poda na crtežu. */
const TLO = 0.33;
/** Pokret se pušta četiri puta sporije nego što je bio. */
const USPORENO = 4;

type Tacka = { x: number; y: number } | null;

function Linija({ a, b, siroko }: { a: Tacka; b: Tacka; siroko?: boolean }) {
  return a && b && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={siroko ? 0.075 : 0.045} />;
}

const sredina = (tacke: Tacka[]): Tacka => {
  const t = tacke.filter((x) => x !== null);
  return t.length ? { x: t.reduce((z, a) => z + a.x, 0) / t.length, y: t.reduce((z, a) => z + a.y, 0) / t.length } : null;
};

/** Glava je krug, a kad se gleda sa strane, crtica pokazuje kuda je okrenuta. */
function Glava({ t, ruka, pogled }: { t: (deo: DeoKretnje, s: Strana) => Tacka; ruka: Strana; pogled: Pogled }) {
  const obe = (deo: DeoKretnje) => sredina(STRANE.map((s) => t(deo, s)));
  const jedno = (deo: DeoKretnje) => t(deo, ruka) ?? t(deo, druga(ruka));
  const c = pogled === 'spreda' ? obe('uho') : jedno('uho') ?? jedno('oko');
  if (!c) return null;
  const na = (ugao: number, r: number) => ({ x: c.x + Math.cos(ugao) * r, y: c.y + Math.sin(ugao) * r });
  const vrat = obe('rame');
  const oko = pogled === 'spreda' ? null : jedno('oko');
  // Oko je iznad uha i kad se gleda pravo, pa se crtica spušta za toliko, da pokazuje isto što i broj.
  const smer = oko && jedno('uho')
    ? Math.atan2(oko.y - c.y, oko.x - c.x) + (Math.sign(oko.x - c.x) * OKO_IZNAD_UHA * Math.PI) / 180
    : null;
  return (
    <>
      <circle cx={c.x} cy={c.y} r={GLAVA} fill="none" strokeWidth={0.045} />
      {vrat && <Linija a={na(Math.atan2(vrat.y - c.y, vrat.x - c.x), GLAVA)} b={vrat} />}
      {smer !== null && <Linija a={na(smer, GLAVA)} b={na(smer, GLAVA + 0.13)} />}
    </>
  );
}

export interface ZaCrtanje {
  kretnja: Kretnja;
  ruka: Strana;
  pogled: Pogled;
}

/** Igrač nacrtan linijama. Ruka kojom šutira je deblja, a sa strane je dalja polovina tela bleđa. */
function Igrac({ kretnja, ruka, pogled, slika, redni }: ZaCrtanje & { slika: number; redni: number }) {
  const t = (deo: DeoKretnje, s: Strana) => tackaKretnje(kretnja, slika, deo, s);
  return (
    <g className={`sut-${redni}`}>
      <g opacity={pogled === 'spreda' ? 1 : 0.45}>
        {[...RUKA, ...OSTALO].map(([a, b]) => <Linija key={a + b} a={t(a, druga(ruka))} b={t(b, druga(ruka))} />)}
      </g>
      {(['rame', 'kuk'] as const).map((d) => <Linija key={d} a={t(d, STRANE[0]!)} b={t(d, STRANE[1]!)} />)}
      <Glava t={t} ruka={ruka} pogled={pogled} />
      {OSTALO.map(([a, b]) => <Linija key={a + b} a={t(a, ruka)} b={t(b, ruka)} />)}
      {RUKA.map(([a, b]) => <Linija key={a + b} a={t(a, ruka)} b={t(b, ruka)} siroko />)}
    </g>
  );
}

/** Sačuvane tačke se mere od stopala u trenutku izbačaja, a tada je igrač možda u vazduhu. Zato se crtež spušta na pod. */
function naPod(k: Kretnja) {
  const o = okvirKretnje(k);
  // Kad se stopala ne vide, ne zna se gde je pod.
  const pomak = o.dole > 0.2 ? TLO - o.dole : 0;
  return { ...o, gore: o.gore + pomak, pomak };
}

/** Jedan ili dva sačuvana šuta, poravnata na trenutak izbačaja i na mesto stopala. */
export function Kretnje({ sutevi }: { sutevi: ZaCrtanje[] }) {
  const [slika, setSlika] = useState(KRETNJA_PRE);
  const [pusta, setPusta] = useState(false);
  const poslednja = KRETNJA_SLIKA - 1;

  useEffect(() => {
    if (!pusta) return;
    let id = 0;
    const pocetak = performance.now();
    const od = slika >= poslednja ? 0 : slika;
    const korak = (sada: number) => {
      const s = od + Math.floor((Math.max(0, sada - pocetak) / 1000) * (KRETNJA_FPS / USPORENO));
      setSlika(Math.min(poslednja, s));
      if (s >= poslednja) setPusta(false);
      else id = requestAnimationFrame(korak);
    };
    id = requestAnimationFrame(korak);
    return () => cancelAnimationFrame(id);
    // Početna slika se uzima samo kad puštanje krene.
  }, [pusta]);

  const idi = (s: number) => {
    setPusta(false);
    setSlika(Math.min(poslednja, Math.max(0, s)));
  };
  const t = vremeKretnje(slika);
  const okviri = sutevi.map((s) => naPod(s.kretnja));
  // Kad igrač skače ili trči, treba više mesta.
  const levo = Math.min(-1.8, ...okviri.map((o) => o.levo - 0.3));
  const desno = Math.max(1.8, ...okviri.map((o) => o.desno + 0.3));
  const gore = Math.min(-4.5, ...okviri.map((o) => o.gore - 0.3));
  return (
    <div className="kretnje">
      <svg viewBox={`${levo} ${gore} ${desno - levo} ${0.5 - gore}`} role="img" aria-label={sutevi.length > 1 ? tr('Dva šuta jedan preko drugog', 'Two shots, one over the other') : tr('Pokret tela u šutu', 'Movement of the body during the shot')}>
        <line className="tlo" x1={levo} x2={desno} y1={TLO} y2={TLO} strokeWidth={0.02} />
        {sutevi.map((s, i) => (
          <g key={i} transform={`translate(0 ${okviri[i]!.pomak})`}><Igrac {...s} slika={slika} redni={i + 1} /></g>
        ))}
      </svg>
      <div className="komande">
        <input type="range" min={0} max={poslednja} value={slika} onChange={(e) => idi(Number(e.target.value))} aria-label={tr('Trenutak šuta', 'Moment of the shot')} />
        <output>{odIzbacaja(t)}</output>
        <div className="dugmad">
          <button type="button" className="sporedno" onClick={() => idi(slika - 1)} aria-label={tr('Slika nazad', 'Back one frame')}>−1</button>
          <button type="button" className="sporedno" onClick={() => idi(slika + 1)} aria-label={tr('Slika napred', 'Forward one frame')}>+1</button>
          <button type="button" onClick={() => setPusta(!pusta)}>{pusta ? tr('Stani', 'Pause') : tr('Pusti', 'Play')}</button>
          <button type="button" className="sporedno siroko" onClick={() => idi(KRETNJA_PRE)}>{tr('Izbačaj', 'Release')}</button>
        </div>
      </div>
    </div>
  );
}
