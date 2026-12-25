import { useSyncExternalStore } from 'react';
import { jezik, pratiJezik } from './jezik.ts';

/** Izabrani jezik. Kad se promeni, ponovo se crta komponenta koja ga koristi i sve ispod nje. */
export const useJezik = () => useSyncExternalStore(pratiJezik, jezik, jezik);
