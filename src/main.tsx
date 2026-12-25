import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { HvatacGresaka } from './HvatacGresaka.tsx';
import { useStrana } from './strana.ts';
import './stil.css';

/** Ekrane hvata i sama aplikacija, a ovo je za slučaj da ne može ni da se pokrene. */
function Koren() {
  return <HvatacGresaka adresa={useStrana().join('/')}><App /></HvatacGresaka>;
}

createRoot(document.getElementById('koren')!).render(
  <StrictMode>
    <Koren />
  </StrictMode>,
);
