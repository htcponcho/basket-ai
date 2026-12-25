/** Na čemu je aplikacija otvorena. Od toga zavisi kako se dodaje ikonica i kako se to zove. */
export type Uredjaj = 'iPhone' | 'iPad' | 'telefon' | 'tablet' | 'racunar';

export function prepoznaj({ userAgent, maxTouchPoints }: Pick<Navigator, 'userAgent' | 'maxTouchPoints'>): Uredjaj {
  if (/iPhone|iPod/.test(userAgent)) return 'iPhone';
  // iPad se predstavlja kao Mac, ali Mac nema ekran na dodir.
  if (/iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'iPad';
  if (!/Android/.test(userAgent)) return 'racunar';
  return /Mobile/.test(userAgent) ? 'telefon' : 'tablet';
}
