import { useSyncExternalStore } from 'react';

const prati = (f: () => void) => {
  window.addEventListener('hashchange', f);
  return () => window.removeEventListener('hashchange', f);
};

/** Ekran i ono što ide uz njega: adresa `#/analiza/12` je ['analiza', '12']. Zato radi i dugme za nazad na telefonu. */
export const useStrana = (): string[] =>
  useSyncExternalStore(prati, () => location.hash).replace(/^#\/?/, '').split('/');

/** Menja adresu bez novog koraka u istoriji pregledača, pa „nazad“ ne prolazi kroz svaki izbor na ekranu. */
export const zameniAdresu = (adresa: string): void => location.replace(adresa);

/** Na prethodni ekran, a kad ga nema, na početni. */
export function nazad(): void {
  if (window.navigation?.canGoBack) history.back();
  else location.replace('#/');
}
