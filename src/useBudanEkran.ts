import { useEffect } from 'react';

/** Dok je `aktivno`, telefon ne gasi ekran. */
export function useBudanEkran(aktivno: boolean) {
  useEffect(() => {
    if (!aktivno) return;
    let brava: WakeLockSentinel | null = null;
    let ziv = true;
    const uzmi = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock?.request('screen').then(
        (b) => {
          if (ziv) brava = b;
          else b.release();
        },
        () => undefined, // Štednja baterije može da odbije; sve ostalo radi i dalje.
      );
    };
    uzmi();
    document.addEventListener('visibilitychange', uzmi);
    return () => {
      ziv = false;
      document.removeEventListener('visibilitychange', uzmi);
      brava?.release();
    };
  }, [aktivno]);
}
