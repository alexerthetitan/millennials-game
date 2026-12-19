export const ro = {
  title: 'Dă Căldura!',
  brand: 'Millennials',
  sebi: 'Sebi',
  install: 'Adaugă pe ecranul principal',
  openSafari: 'Deschide în Safari',
  safariMenu: 'În bara de adrese, apasă pe „…”, apoi pe „Partajează”.',
  safariScroll: 'Derulează în jos și apasă pe „Adaugă pe ecranul principal”. Dacă lipsește, folosește „Editează acțiunile” ca să adaugi opțiunea.',
  safariApp: 'Lasă „Deschide ca aplicație web” activat și apasă pe „Adaugă”.',
  menu: 'Deschide meniul browserului',
  confirmInstall: 'Adaugă',
  close: 'Am înțeles',
  level: 'Nivelul 01',
  apartment: 'Apartamentul lui Sebi',
  characters: { alex: 'Alex', rada: 'Rada', marica: 'Marică', klax: 'Klax' },
  rotate: 'Întoarce telefonul orizontal',
  code: 'Codul camerei',
  join: 'Intră în joc',
  scan: 'Scanează cu telefonul',
  choose: 'Pe cine alegi?',
  takenLabel: 'Ocupat',
  team: 'Gașca ta',
  ready: 'Pregătit',
  empty: 'Liber',
  win: 'Ați câștigat!',
  bill: 'FACTURĂ',
  amount: '9.999 €',
  euro: '€',
  skip: 'Enter sau clic pentru a sări',
  lose: 'A expirat timpul!',
  start: 'Start',
  replay: 'Joacă din nou',
  startedRound: 'Runda a început!',
  waiting: 'Așteptăm ca gazda să înceapă',
  levels: 'Alege nivelul',
  back: 'Înapoi în lobby',
  returnLevels: 'Niveluri',
  lock: 'Se deblochează după Dă Căldura!',
  unknown: '???',
  soon: 'În curând',
  offline: 'Deconectat',
  reconnecting: (s: number) => 'Se reconectează · ' + s + ' s',
  connecting: 'Se face legătura…',
  disconnected: 'Se reface legătura…',
  failed: 'Nu am găsit serverul. Verifică rețeaua și reîncarcă pagina.',
  wifi: 'Conectează-te la aceeași rețea Wi-Fi ca laptopul.',
  errors: {
    wrongCode: 'Cod greșit. Uită-te pe televizor și mai încearcă.',
    started: 'Runda a început deja.',
    taken: 'Personajul e ocupat. Alege altul.',
    needPlayer: 'E nevoie de cel puțin un jucător.',
    invalid: 'Alegere indisponibilă.',
  },
};

export const roomNames = {
  living: 'Sufragerie', kitchen: 'Bucătărie', hall: 'Hol',
  bath: 'Baie', bath2: 'Baia 2',
  sebi: 'Camera lui Sebi', andrei: 'Camera lui Andrei', gaming: 'Camera gaming',
};
export const controls = {
  heat: 'Termostat · Ține apăsat ca să dai căldura', hold: 'ȚINE',
  move: 'Mișcare', look: 'Privește în jur', use: 'USE',
  open: 'Deschide ușa', close: 'Închide ușa', on: 'Aprinde lumina', off: 'Stinge lumina',
  hide: 'Ascunde-te', unhide: 'Ieși din ascunzătoare', exit: 'Ieși',
  noGraphics: 'Nu pot porni grafica 3D. Încearcă un browser cu WebGL 2.',
  loadingApartment: 'Se încarcă apartamentul…',
};

export const caught = {
  ear: 'Sebi te-a prins în camera lui!',
  earDetail: 'Te scoate de ureche pe hol…',
};

export const hiding = {
  bed: 'Te-ai ascuns sub pat',
  wardrobe: 'Te-ai ascuns în dulap',
  detail: 'Sebi nu te vede aici. Apasă USE ca să ieși.',
};

export const lecture = {
  coming: 'Sebi te-a văzut! Vine să-ți țină o predică…',
  title: (i: number, n: number) => 'Predica lui Sebi · ' + i + '/' + n,
  pick: 'Ce ar zice Sebi?',
  right: 'Exact! Asta ar fi zis și el.',
  wrong: 'Nu chiar. Sebi îți explică pe larg:',
  verdict: 'Ești de acord cu el?',
  agree: 'De acord',
  disagree: 'Nu',
  grumble: 'Sebi bombăne nemulțumit…',
  // Made-up grumbling, not real words.
  sounds: ['Hrrmpf…', 'Blârgh-mârț…', 'Pfrr-tâc…', 'Mrrr-bâl-bâl…', 'Tz-tz-tz…', 'Hâm-zâm-bâm…', 'Gnnrr-ști…'],
  seconds: (s: number) => s + ' s',
};

export const monitor = {
  metrics: (fps: number, ping: number | undefined, age: number) =>
    fps + ' FPS · Ping ' + (ping ?? '–') + ' ms · Date ' + age + ' ms',
  recording: 'ÎNREG.',
  time: 'Timp rămas',
  temperature: 'Temperatură',
  degrees: (n: number) => n + ' °C',
  heating: 'Cineva ține căldura',
  cooling: 'Nimeni la termostat',
  hold: (s: number) => 'Mai țineți ' + s + ' s',
  watch: 'Ceasul lui Sebi',
  calm: 'Fără alertă',
  alert: 'Alertă!',
  approaching: 'Spre termostat',
  next: (n: number) => 'Alertă la ' + n + ' °C',
  states: {
    Routine: 'Rutină', GoToThermostat: 'Spre termostat', Investigate: 'Investighează',
    Lecture: 'Predică', Debate: 'Dezbatere', Distracted: 'Distras', EjectPlayer: 'Dă afară', Stare: 'Se uită fix',
  },
  visible: 'Vede',
  feeds: 'Camere de supraveghere',
};
