import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Proba } from './Proba.tsx';
import './stil.css';

createRoot(document.getElementById('koren')!).render(
  <StrictMode>
    <Proba />
  </StrictMode>,
);
