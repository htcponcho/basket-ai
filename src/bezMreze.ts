/** Rad bez interneta i dodavanje ikonice. Fajlove čuva alati/sw.js. */
import { useEffect, useReducer, useState, useSyncExternalStore } from 'react';

export interface BezMreze {
  /** Null dok se ne zna, ili kad na ovom pregledaču ne može. */
  stanje: 'nije' | 'preuzima' | 'spremno' | null;
  preuzmi: () => void;
  /** Prelazi na novu verziju, kad je preuzeta. */
  zameni: (() => void) | null;
}

const moze = !import.meta.env.DEV && 'serviceWorker' in navigator;

/** Preko mobilne mreže se 50 MB ne preuzima bez pitanja. */
function skupaMreza(): boolean {
  const veza = (navigator as { connection?: { type?: string; saveData?: boolean } }).connection;
  return veza?.type === 'cellular' || veza?.saveData === true;
}

export function useBezMreze(): BezMreze {
  const [prijava, setPrijava] = useState<ServiceWorkerRegistration | null>(null);
  const [neuspeh, setNeuspeh] = useState(!moze);
  const [, osvezi] = useReducer((n: number) => n + 1, 0);

  function preuzmi() {
    navigator.serviceWorker.register('./sw.js').then((r) => {
      const prati = () => {
        r.installing?.addEventListener('statechange', osvezi);
        osvezi();
      };
      r.addEventListener('updatefound', prati);
      prati();
      setPrijava(r);
    }, () => setNeuspeh(true));
  }

  useEffect(() => {
    if (moze && (navigator.serviceWorker.controller || !skupaMreza())) preuzmi();
  }, []);

  // Aplikacija na telefonu ostaje otvorena danima, pa se nova verzija traži i kad se vrati na ekran.
  useEffect(() => {
    if (!prijava) return;
    const proveri = () => {
      if (document.visibilityState === 'visible') prijava.update().catch(() => undefined);
    };
    document.addEventListener('visibilitychange', proveri);
    return () => document.removeEventListener('visibilitychange', proveri);
  }, [prijava]);

  const nova = prijava?.active && prijava.waiting;
  return {
    stanje: neuspeh ? null : prijava?.active ? 'spremno' : prijava?.installing || prijava?.waiting ? 'preuzima' : 'nije',
    preuzmi,
    zameni: nova
      ? () => {
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
        nova.postMessage('zameni');
      }
      : null,
  };
}

let ponuda: BeforeInstallPromptEvent | null = null;
const slusaoci = new Set<() => void>();
function postavi(p: BeforeInstallPromptEvent | null) {
  ponuda = p;
  slusaoci.forEach((f) => f());
}
// Pregledač ovo javi jednom, ponekad i pre nego što se strana nacrta.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  postavi(e);
});
window.addEventListener('appinstalled', () => postavi(null));

/** Dodaje ikonicu na ovaj uređaj, ili null kad pregledač to sada ne nudi. */
export function useIkonica(): (() => void) | null {
  const p = useSyncExternalStore((f) => {
    slusaoci.add(f);
    return () => slusaoci.delete(f);
  }, () => ponuda);
  return p && (() => {
    p.prompt();
    // Ista ponuda sme da se iskoristi samo jednom.
    postavi(null);
  });
}
