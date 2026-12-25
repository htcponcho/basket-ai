const OBLICI = {
  snimak: 'M3 7.5A2.5 2.5 0 0 1 5.5 5h8A2.5 2.5 0 0 1 16 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 3 16.5zM16 10.5l5-3v9l-5-3',
  istorija: 'M4 4v4.5h4.5M4.4 8.5a8.5 8.5 0 1 1-.9 4M12 7.5V12l3 2',
  napredak: 'M4 4v14a2 2 0 0 0 2 2h14M8 15l3.5-4 3 2.5L20 7',
  kopija: 'M8 4v13M4.5 13.5 8 17l3.5-3.5M16 20V7M12.5 10.5 16 7l3.5 3.5',
  podesavanja:
    'M12 5.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM12 5.5V3M12 21v-2.5M5.5 12H3M21 12h-2.5M7.4 7.4 5.6 5.6M18.4 18.4l-1.8-1.8M7.4 16.6l-1.8 1.8M18.4 5.6l-1.8 1.8',
  igrac: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
  nazad: 'M15 5l-7 7 7 7',
  dalje: 'M9 5l7 7-7 7',
};

export const Ikona = ({ ime }: { ime: keyof typeof OBLICI }) => (
  <svg className="ikona" viewBox="0 0 24 24" aria-hidden="true">
    <path d={OBLICI[ime]} />
  </svg>
);
