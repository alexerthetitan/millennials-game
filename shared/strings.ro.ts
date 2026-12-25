export const ro = {
  title: 'Dă Căldura!',
  brand: 'Millennials',
  studio: 'Divine Integrity Studio',
  sebi: 'Sebi',
  /** M-075: in marker on the carton on his balcony. */
  boxNote: ['NU UMBLA', '(Sebi)'],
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
  scanOr: 'Scanează cu telefonul sau intră pe',
  choose: 'Pe cine alegi?',
  takenLabel: 'Ocupat',
  chosen: 'Ales',
  team: 'Gașca ta',
  ready: 'Pregătit',
  empty: 'Liber',
  win: 'Ați câștigat!',
  bill: 'FACTURĂ',
  amount: '9.999 €',
  euro: '€',
  skip: 'Enter sau clic pentru a sări',
  lose: 'A expirat timpul!',
  loseGhosts: 'Sebi v-a prins pe toți!',
  /** M-115a: his hammer had the last word. */
  loseBroken: 'Sebi a făcut praf termostatul!',
  start: 'Start',
  replay: 'Joacă din nou',
  startedRound: 'Runda a început!',
  waiting: 'Așteptăm ca gazda să înceapă',
  levels: 'Alege nivelul',
  back: 'Înapoi în lobby',
  returnLevels: 'Niveluri',
  /** The TV is in its F2 furniture editor (dev only, M-025): the round stands still. */
  paused: 'Pauză: gazda aranjează mobila',
  lock: 'Se deblochează după Dă Căldura!',
  unknown: '???',
  soon: 'În curând',
  offline: 'Deconectat',
  reconnecting: (s: number) => 'Se reconectează · ' + s + ' s',
  connecting: 'Se face legătura…',
  disconnected: 'Se reface legătura…',
  failed: 'Nu am găsit serverul. Verifică rețeaua și reîncarcă pagina.',
  wifi: 'Conectează-te la aceeași rețea Wi-Fi ca laptopul.',
  device: { label: 'Joc de pe', phone: '📱 Telefon', desktop: '💻 Laptop', auto: 'automat' },
  errors: {
    wrongCode: 'Cod greșit. Uită-te pe televizor și mai încearcă.',
    started: 'Runda a început deja.',
    taken: 'Personajul e ocupat. Alege altul.',
    needPlayer: 'E nevoie de cel puțin un jucător.',
    invalid: 'Alegere indisponibilă.',
    host: 'Televizorul doar arată camerele. Intră de pe telefonul sau laptopul tău.',
    noRoom: 'Camera nu e gata încă. Alegeți jocul pe televizor.',
    full: 'Camera e plină.',
  },
};

/** M-009 step 0: the TV's warning before the first round, and the lobby's switch against static and flickering light. */
/** 15 minute, 20 de minute. */
const minutes = (n: number) => n + (n % 100 >= 20 || n % 100 === 0 ? ' de minute' : ' minute');
/** The TV lobby's difficulty: how long a round lasts (ROUND_MINUTES). */
export const lasting = { label: 'Dificultate', levels: { 25: 'Ușor', 20: 'Mediu', 15: 'Greu' }, minutes };
export const safety = {
  warning: 'Atenție, jocul are lumini intermitente și sunete bruște.',
  ok: 'Am înțeles',
  calm: 'Fără paraziți și lumini care pâlpâie',
};
export const roomNames = {
  living: 'Sufragerie', kitchen: 'Bucătărie', hall: 'Hol',
  bath: 'Baie', bath2: 'Baia 2',
  sebi: 'Camera lui Sebi', andrei: 'Camera lui Andrei', gaming: 'Camera lui Marică',
};
/** M-128: the words of the chases: one each, and none says which way is better. */
export const chaseWords = { pull: 'TRAGE' };
/** The short texts ON the action buttons are English (AGENTS.md); lines, hints and aria labels are Romanian. */
export const controls = {
  heat: 'Pornește căldura de la termostat', hold: 'HOLD', start: 'TURN ON', turn: 'TURN',
  radiator: 'Calorifer · ține apăsat ca să-i deschizi robinetul', untape: 'Termostat lipit cu bandă · ține apăsat ca s-o dezlipești',
  move: 'Mișcare', look: 'Privește în jur', use: 'USE',
  open: 'Deschide ușa', close: 'Închide ușa', on: 'Aprinde lumina', off: 'Stinge lumina',
  sit: 'SIT', sitHere: 'Așază-te', stand: 'STAND', standUp: 'Ridică-te', pc: 'PC', pcOn: 'Deschide PC-ul lui Marică',
  hide: 'HIDE', hideHere: 'Ascunde-te', unhide: 'Ieși din ascunzătoare', exit: 'EXIT',
  closeWindow: 'Închide geamul',
  take: 'TAKE', drop: 'DROP', takeClothes: 'Ia hainele lui Sebi', dropClothes: 'Aruncă hainele pe jos',
  tapOn: 'Dă drumul la apă', tapOff: 'Oprește apa',
  sebiTvOn: 'Pornește televizorul lui Sebi', sebiTvOff: 'Oprește televizorul lui Sebi',
  livingTvOn: 'Pornește televizorul din sufragerie', livingTvOff: 'Oprește televizorul din sufragerie',
  talk: 'TALK', talkTo: 'Ia-l la vorbă pe Sebi', talkAdita: 'Vorbește cu Adiță',
  throw: 'THROW', throwKey: 'G', throwAria: 'Ține apăsat, uită-te la cineva și dă drumul ca să-i arunci termostatul',
  pull: 'PULL',
  hang: 'PLACE', hangUp: 'Pune termostatul la loc pe perete', takeThermostat: 'Ia termostatul',
  redDoor: 'Intră pe ușa roșie', leave: 'Ține apăsat ca să ieși', touch: 'Atinge obiectul',
  // M-029: the red room takes one living player at a time.
  redBusy: 'LOCKED', redBusyAria: (name: string) => `Ușa roșie nu se deschide: ${name} e înăuntru`,
  redBusyHint: (name: string) => `Ușa nu se deschide: ${name} e înăuntru`,
  /** The TV's large red-room feed. */
  redInside: (name: string) => `Camera roșie · ${name}`,
  // M-027: furniture, items, builds.
  openUp: 'OPEN', shut: 'CLOSE', pick: 'TAKE', place: 'PLACE', throwIt: 'DROP', give: 'GIVE', wear: 'WEAR',
  fuseIn: 'PLACE',
  openPiece: 'Deschide', shutPiece: 'Închide', pickItem: (name: string) => 'Ia ' + name,
  placePart: (name: string) => 'Pune ' + name + ' aici', throwItem: (name: string) => 'Aruncă ' + name + ' pe jos',
  giveTea: 'Dă-i ceaiul lui Sebi', askItem: (item: string) => 'Încearcă ' + item + ' aici',
  fuse: 'Pune siguranța în tablou',
  inventory: 'Obiectele tale', slot: (name: string) => name + ' · atinge ca să-l alegi, ține apăsat ca să-l lași jos',
  emptySlot: 'Loc liber', full: 'Ai mâinile pline (5 obiecte)',
  noGraphics: 'Nu pot porni grafica 3D. Încearcă un browser cu WebGL 2.',
  loadingApartment: 'Se încarcă apartamentul…',
  // M-030 step 2: a tap on a radiator explains the hold; a disabled USE says why.
  holdHint: 'Ține apăsat ca să deschizi robinetul', breakOut: 'Ține apăsat ca să spargi scândurile',
  // M-054: the finds of the floors.
  force: 'FORCE', forceDoor: 'Ține apăsat ca să forțezi ușa',
  unchain: 'Ține apăsat ca să scoți lanțul', chainOff: 'Scoate lanțul', hit: 'HIT', hitAria: 'Dă-i cu făcălețul', slap: 'SLAP', slapAria: (name: string) => 'Dă-i o palmă lui ' + name, spray: 'SPRAY', sprayAria: 'Dă cu sprayul', putCake: 'Pune tortul jos',
  // M-030 step 6: a player's first round only, each once when it first matters.
  firstHints: { radiator: 'Ține butonul apăsat până se deschide robinetul', flicker: 'Luminile pâlpâie: ascunde-te!', dim: 'Lumina scade: ascunde-te!',
    item: 'Atinge USE ca să-l iei în geantă', itemKey: 'E îl pune în geantă' },
  earHeld: 'Sebi te ține de ureche', lectureHeld: 'Predică',
  // M-030 step 3: the thermostat on and untaped answers with a read-only label.
  // M-030 step 5: the drop button by the bag, and a full bag in front of an item.
  dropIt: 'DROP', dropItKey: 'DROP · G', dropItem: (name: string) => 'Aruncă ' + name + ' pe jos', bagFull: 'Geanta e plină',
  statOn: 'ON', statOnHint: 'Termostat · pornit · deschideți caloriferele',
};

export const caught = {
  ghost: 'Ești fantomă',
  lives: (n: number) => 'Vieți: ' + n,
  ghostDetail: 'Fantomele nu vorbesc! Ajută-i doar cu sunete.',
  ghostSebi: (room: string) => 'Sebi: ' + room,
  knock: 'Bate în calorifer',
  noRadiator: 'Aici nu e calorifer',
  ping: 'Arată un indiciu',
  pingIdle: 'Indiciu: în camera roșie',
  /** M-051: one help per floor of the climb. */
  helps: { lamp: 'Fă lampa să pâlpâie', adverts: 'Bate pe scară: Sebi întârzie', lock: 'Sperie gândacii', odd: 'Luminează o anomalie' } as Partial<Record<string, string>>, helped: 'Ai ajutat la etajul ăsta',
  wait: (label: string, s: number) => label + ' · ' + s + ' s',
  previous: 'Camera anterioară',
  next: 'Camera următoare',
};

/** M-055: caught from 16 °C on. No text says what drives him away. */
export const lockup = {
  inside: 'Te-a închis în Baia 2.',
  told: (names: string[]) => names.length < 2 ? names.join() + ' e sub cheie în Baia 2!'
    : names.slice(0, -1).join(', ') + ' și ' + names[names.length - 1] + ' sunt sub cheie în Baia 2!',
};

/** The red door (act 3): the objective line on the phone and the TV, and the ice counter. */
export const redDoor = {
  room: '???',
  ice: (found: number, need: number) => 'Gheață ' + found + '/' + need,
  taken: 'Sebi a luat termostatul!',
  broken: 'Gheața s-a spart · ia termostatul!',
  mine: 'Duci termostatul · pune-\u2060l la loc în camera lui Sebi',
  carried: (name: string) => name + ' duce termostatul',
  floor: 'Termostatul e pe jos!',
  hung: 'Termostatul e la loc · deschideți caloriferele până la 23 °C',
  curtain: 'Te-ai ascuns după draperii',
  leaving: 'Ușa scârțâie… ține apăsat',
};
/** M-032: the stairwell loop in act 3. */
export const stairwell = {
  room: 'Scara blocului',
  /** M-051: no sign says how many floors there are. */
  floor: (n: number) => 'ETAJUL ' + n,
  almost: 'ETAJUL 23', home: 'PARTER',
  /** What each floor is, under its number. */
  themes: { unicorn: 'Vecina cu unicornii', bunica: 'La Proprietară', gore: 'Aici nu mai locuiește nimeni' },
  /** M-051: Sebi has the thermostat; every floor asks for the same. */
  goal: 'Găsiți termostatul',
  /** M-051: as the first of them walks in. They tease; no text in the game gives a floor's trick away. */
  hello: { unicorn: 'Umblă la lampă.', bunica: 'Lidl: oferte ucigaș de atractive!', gore: 'Auziți cum foșnesc pereții?', top: 'Găsește anomaliile!' },
  taken: 'Sebi a luat termostatul!',
  climb: 'Urcați pe scară',
  back: 'Nu e aici · înapoi pe scară',
  wait: (here: number, all: number) => 'Toți pe scară · ' + here + '/' + all,
  up: 'Toți sunt aici · urcați pe scară', blocked: 'Sebi e pe scară · așteptați să treacă',
  down: 'Toți sunt aici · coborâți pe scară', descend: 'Coborâți pe scară',
  onWall: 'Luați termostatul din Camera lui Sebi', carryDown: 'Cu termostatul, jos pe scară',
  /** M-051: USE on the flight up before its time, on that phone only. */
  notYet: (n: number) => 'Sus e încuiat · terminați întâi etajul\u00a0' + n, waitAll: (here: number, all: number) => 'Așteptați-i pe toți · ' + here + '/' + all,
  withoutIt: 'Luați întâi termostatul',
  /** Sebi's notes in the three hiding places, and what the screens say after them. */
  notes: { unicorn: 'Rece.', bunica: 'Tot rece.', gore: 'Căldicel. Nu vă bucurați.' }, noteBy: 'Sebi', /** M-118: the head of the papers in the Proprietara's cabinet. */ contract: 'CONTRACT DE ÎNCHIRIERE', notHere: 'Nu e aici', goOn: 'căutați mai sus',
  /** Floor 23: a find (never how many are left), the thermostat before the last find. */
  foundOdd: (name: string) => name + ' a găsit o anomalie',
  more: (n: number) => n <= 3 ? 'Mai aveți câteva...' : n <= 5 ? 'Încă puțin...' : n === 6 ? 'Încă una și scăpați!' : '',
  holds: 'Încă nu. Ceva nu e la locul lui.',
  sebi: 'Sebi vine pe scări!',
  /** M-053: until his steps are gone again. */
  searching: 'Sebi e pe etaj!',
  lift: 'DEFECT',
  /** M-052, before floor 23. */
  inLift: 'E ceva în lift · deschideți-l', openLift: 'Deschide liftul',
  carried: 'Termostatul e la voi', gone: 'Termostatul a dispărut', seen: 'Termostatul e pe perete',
  goUp: 'Urcă pe scară', goDown: 'Coboară pe scară', notHome: 'Asta nu e la locul ei', search: 'Ține apăsat: caută în dulap', frontDoor: 'Ușa de la intrare',
  quiet: 'Papuci în picioare: nu te aude 30 s',
  locked: 'Încuiat',
  /** M-109, floor 1. */
  noHandle: 'Ușa n-are clanță', lamp: 'Schimbă culoarea lămpii', takeHandle: 'Ia clanța', fitHandle: 'Ține apăsat ca să pui clanța',
  mistakes: { adverts: 'Proprietara: Cine-i acolo?', lock: 'Cod greșit!' },
  /** The padlock's keypad. The dots under its places are the dots by the digits on the walls: nothing says so. */
  keypad: { title: 'Codul lacătului', wrong: 'Greșit', back: 'Șterge', close: 'Închide', digit: (n: number) => 'Cifra ' + n, open: 'Formează codul lacătului' },
  hurry: 'Sebi vine mai repede',
  slippers: 'Pune papucii', boiler: 'Pornește boilerul: +1 °C',
};
/** Laptop and PC players (M-023): key hints instead of the joystick and the USE button, and the Esc menu. */
export const desktop = {
  hints: 'WASD mers · Shift fugă · E folosește · 1–5 alege un obiect · G îl lasă jos · Space ține-ți respirația · Esc meniu',
  ghostHints: '← → schimbă camera · E bate în calorifer · Q arată un obiect',
  lectureHints: 'Răspunde cu 1 / 2 sau A / B',
  key: 'E',
  click: 'Dă click ca să te uiți în jur',
  paused: 'Meniu',
  resume: 'Continuă',
  sensitivity: 'Sensibilitate mouse',
  invert: 'Inversează axa Y',
  note: 'Jocul merge mai departe cât ești în meniu.',
};
/** M-046: the TV pauses the round (Esc or "Niveluri"); the phones show the title. */
export const pause = { title: 'Pauză', go: 'Continuă', end: 'Termină runda' };
/** M-030 step 4: the menu (phone: the burger top left; Esc on a laptop; the lobby too): how to play, controls, leave. */
export const help = {
  open: 'Meniu și ajutor', close: 'Închide',
  sound: { on: 'Sunet pornit', off: 'Sunet oprit' },
  tabs: { how: 'Cum se joacă', controls: 'Comenzi', pages: 'Caietul lui Sebi', leave: 'Ieși din cameră' },
  how: [
    ['Scopul', 'Încălziți apartamentul la 23 °C înainte să se termine timpul.'],
    ['Caloriferele', 'Ține apăsat USE 2,5 s pe un calorifer ca să-i deschizi robinetul. Cu cât sunt mai multe deschise, cu atât se încălzește mai repede. Termostatul trebuie să fie pornit.'],
    ['Sebi', 'Le închide la loc. {sign}, ascunde-te: vine după voi. Sub pat ține degetul nemișcat pe cercul de respirație cât se uită.'],
    ['Obiecte și construcții', 'Ia obiecte din mobilă în geantă. O construcție cere 3 piese, puse în ordine, la locul ei.'],
  ] as [string, string][],
  /** What `{sign}` says above: the lights flicker, or only go dim (the calm switch). */
  sign: (calm: boolean) => calm ? 'Când scade lumina' : 'Când pâlpâie luminile',
  phone: [
    ['Joystick (stânga jos)', 'mergi; trecut de cerc alergi, iar Sebi te aude'],
    ['Restul ecranului', 'trage cu degetul ca să te uiți în jur'],
    ['USE', 'atinge: ușă, lumină, obiect · ține apăsat: calorifer, bandă, ușa roșie din interior'],
    ['Meniul (stânga sus)', 'ajutorul de aici și sunetul pornit sau oprit'],
    ['Geanta (jos)', 'atinge un loc ca să alegi obiectul; „DROP” sau o apăsare lungă îl lasă jos'],
  ] as [string, string][],
  laptop: [
    ['WASD · Shift', 'mergi · alergi'], ['Mouse', 'te uiți în jur'],
    ['M', 'oprești sau pornești sunetul'], ['E', 'USE (apăsat scurt sau ținut, ca pe telefon)'], ['1–5 · G', 'alegi un obiect din geantă · îl lași jos'],
    ['Space', 'îți ții respirația sub pat'], ['Esc', 'meniul acesta'],
  ] as [string, string][],
  laptopTitle: 'Pe laptop', phoneTitle: 'Pe telefon',
  leaveLobby: 'Ieși din cameră? Personajul tău rămâne liber pentru altcineva.',
  leaveRound: 'Ieși din cameră? Runda continuă fără tine. Cu același cod te poți întoarce pe același personaj.',
  confirm: 'Da, ies', stay: 'Rămân',
  running: 'Jocul merge mai departe cât e deschis meniul.',
};

export const hiding = {
  bed: 'Te-ai ascuns sub pat',
  wardrobe: 'Te-ai ascuns în dulap',
  bathCurtain: 'Te-ai ascuns după perdeaua de duș',
  sebiCurtain: 'Te-ai ascuns după draperie',
  /** The button says EXIT while somebody is hidden. */
  detail: 'Sebi nu te vede aici. Apasă EXIT ca să ieși.', detailKey: 'Sebi nu te vede aici. Apasă E (EXIT) ca să ieși.',
  breathWarn: 'Sebi verifică ascunzătoarea!',
  breath: 'Ține-ți respirația: degetul nemișcat pe cerc',
  breathKey: 'Ține-ți respirația: ține apăsat Space',
  sweater: 'Sebi ți-a pus un pulover. Abia te miști…',
  /** From 16 °C: the same slow, no sweater. */
  cold: 'Ți-au înghețat picioarele. Abia te miști…',
  /** M-074: the place in front has somebody in it, or rests. */
  taken: 'OCUPAT', takenBy: (name: string) => `Ocupat: ${name} e deja aici`,
  rest: (seconds: number) => `${seconds} s`, resting: (seconds: number) => `Ascunzătoarea e liberă în ${seconds} s`,
  carrying: 'Duci hainele lui Sebi · aruncă-le undeva ca să-l atragi',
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
  metrics: (fps: number, ping: number | undefined, age: number, lost?: number) =>
    fps + ' FPS · Ping ' + (ping ?? '–') + ' ms · Date ' + age + ' ms' + (lost === undefined ? '' : ' · Atingeri pierdute ' + lost),
  recording: 'ÎNREG.',
  time: 'Timp rămas',
  temperature: 'Temperatură',
  degrees: (n: number) => n + ' °C',
  heating: 'Caloriferele încălzesc',
  cooling: 'Niciun calorifer pornit',
  hold: (s: number) => 'Mai rezistați ' + s + ' s',
  /** M-026: the heating's state on the TV, most pressing first. */
  radiators: (n: number, of: number) => 'Calorifere ' + n + '/' + of,
  /** M-030 step 6: how fast it heats now ("~1 min/grad", "~40 s/grad"). */
  pace: (seconds: number) => seconds < 60 ? '~' + Math.max(5, Math.round(seconds / 5) * 5) + ' s/grad'
    : '~' + String(Math.round(seconds / 30) / 2).replace('.', ',') + ' min/grad',
  /** M-090: open ones, like the radiators. */
  windows: (n: number, of: number) => 'Geamuri ' + n + '/' + of,
  // Never where it hangs (Xer): that is for them to find.
  thermostatOff: 'Termostat oprit', thermostatTaped: 'Termostat lipit cu bandă',
  thermostatMoving: 'Sebi mută termostatul…',
  /** Tags on a camera feed: the radiator, and the thermostat when it hangs in that room. */
  on: 'PORNIT', off: 'OPRIT', tape: 'BANDĂ', dial: 'T', windowOpen: 'DESCHIS',
  watch: 'Ceasul lui Sebi',
  calm: 'Fără alertă',
  alert: 'Alertă!',
  approaching: 'Spre termostat',
  next: (n: number) => 'Alertă la ' + n + ' °C',
  states: {
    Routine: 'Rutină', GoToThermostat: 'Spre termostat', Investigate: 'Investighează',
    Lecture: 'Predică', Debate: 'Dezbatere', Distracted: 'Distras', EjectPlayer: 'Duce de ureche', Stare: 'Se uită fix',
    Check: 'Verifică ascunzătorile', Hunt: 'Vânează',
    Carry: 'Duce termostatul', RedCheck: 'Verifică ușa roșie', Signs: 'Se uită după voi', Tea: 'Își face ceai', Ceiling: 'Pe tavan',
    Relocate: 'Mută termostatul', Stairs: 'Urcă pe scară', Leave: 'Pleacă', Locked: 'Bate în ușă',
    LockUp: 'Încuie Baia 2', Watch: 'Ascultă la uși', Visitor: 'La ușă', Flee: 'Fuge', Smash: 'Dă cu ciocanul',
  },
  visible: 'Vede',
  knock: 'TOC! TOC!',
  safe: (s: number) => 'Sebi citește factura · liber ' + s + ' s',
  // M-026, his rhythm.
  signs: 'Sebi se uită după voi',
  hunting: 'Sebi vă vânează!',
  /** M-054: behind boards or a chain. */
  shutIn: (room: string) => 'Sebi e închis în ' + room + '!',
  tea: (s: number) => 'Sebi își face ceai · liber ' + s + ' s',
  feeds: 'Camere de supraveghere',
};

/** M-104: the path through the round (shared/quest.ts says when each comes). A goal or a question, never the how. */
export const quest = {
  early: {
    cold: 'Casa e un frigider. Dați căldura!',
    secret: 'Încălziți casa. Sebi nu trebuie să afle!',
    watched: 'De ce umblă Sebi la căldură?',
    strange: 'Sebi nu mai e în apele lui…',
  },
  where: 'Unde duce Sebi termostatul?',
  redDoor: 'Ce se află după ușa roșie???',
  look: 'Ceva e altfel în camera asta…', take: 'Ia termostatul!',
  inside: (name: string) => name + ' a intrat pe ușa roșie…',
  /** Small, under "Găsiți termostatul" (stairwell.goal), on the neighbours' floors. */
  neighbours: 'Cine mai stă pe scara asta?',
  copy: 'Parcă ați ajuns acasă…',
  home: 'Duceți termostatul acasă', back: 'Puneți termostatul la loc',
  most: 'Dați căldura la maximum!',
  hold: (s: number) => 'Mai rezistați ' + s + ' s',
  /** M-115a: each for a moment. */
  smash: 'Luați termostatul, altfel îl sparge!', wall: 'Puneți termostatul la loc pe perete!',
};

/** M-090: short lines beside the goal (shared/goal.ts). */
export const goals = {
  /** For a moment, as one opens (Xer: short, and never which one). */
  window: (n: number) => n > 1 ? 'Geamurile sunt deschise' : 'Geamul este deschis',
  lecture: (name: string, s?: number) => name + ' e la predică' + (s === undefined ? '' : ' · ' + s + ' s'),
  /** On the phone that did it, the first time. */
  water: 'Curge apa: Sebi o aude și vine s-o oprească',
  /** Above the stick, until this phone has run once. */
  run: 'Treci de cerc ca să alergi',
};

/** The TV's F2 furniture editor (M-025, dev only: `npm run dev`). */
export const editor = {
  title: 'Aranjează mobila',
  loading: 'Se încarcă apartamentul…',
  help: [
    'W A S D zbori · Q / E jos / sus · Shift mai repede',
    'Ține clic dreapta și mișcă mouse-ul ca să te uiți în jur',
    'Clic pe o piesă o alege · trage-o ca s-o muți pe podea',
    'R / Shift+R rotește 15° · săgețile o împing câte 1 cm (Shift: 10 cm)',
    'G grilă pornită / oprită · Del ascunde piesa · Ctrl+Z anulează',
    'Ctrl+S sau „Salvează” păstrează aranjamentul · F2 ieși',
  ],
  bake: 'Lumina e „coaptă”: o piesă mutată își păstrează lumina de acum și își lasă umbra pe locul vechi până la '
    + 'următoarea coacere a luminii. Pereții, ușile și ferestrele nu se mișcă. Sebi își face rutina în aceleași locuri.',
  none: 'Nicio piesă aleasă',
  selected: (name: string, x: number, z: number, rot: number) =>
    `${name} · x ${x.toFixed(2)} m · z ${z.toFixed(2)} m · ${Math.round(rot)}°`,
  grid: (on: boolean) => on ? 'Grilă: pornită (5 cm)' : 'Grilă: oprită',
  moved: (n: number) => n === 1 ? '1 piesă mutată' : `${n} piese mutate`,
  save: 'Salvează',
  close: 'Închide (F2)',
  saved: 'Salvat. Jocul folosește aranjamentul de acum încolo.',
  failed: 'Nu s-a putut salva.',
  remote: 'Salvarea merge doar din browserul laptopului care rulează jocul.',
  nothing: 'Nimic de anulat',
  hidden: 'Piesă ascunsă (Ctrl+Z o aduce înapoi)',
};

/** M-039: Adiță, the drunk on the stairs: his lines as subtitles (the vault's "Adiță - voice and lines"). */
export const adita = {
  name: 'Adiță',
  lines: {
    A01: 'Bună dimineața, București! Bună dimineața, România!',
    A02: 'Șefu\'... scările astea urcă sau coboară?',
    A03: 'Nu dorm, mă. Țin blocul să nu cadă.',
    A04: 'Voi... la ce etaj stați, mă?',
    A05: 'Stau la douăzeci și trei. Cum adică... n-are blocul atâtea etaje?',
    A06: 'Cine sună? Mama?... Nu!',
    A07: 'Am urcat un etaj... și am coborât două.',
    A08: 'Am chemat liftul aseară. Vine... vine.',
    A09: 'Ăla cu termostatul iar țipă? Zi-i că mie mi-e cald.',
    A10: 'Lăsați-mă, mă, că vă ajung din urmă. Încet... dar vă ajung.',
    A11: 'Nu mai urcați... că mă amețiți.',
    A16: 'Pardon. Credeam că e ușa mea.',
    A17: 'Mamă... încă cinci minute...',
  } as Record<string, string>,
};
/** M-085: the players' lines as subtitles, by the id in shared/audio/players/manifest.json. */
export const playerVoice: Record<string, string> = {
  'K01': 'Băăă, frigiderul meu e mai cald!',
  'K02': 'Sunt leșinat de frig, bă.',
  'K03': 'Aoleu! Mor, bă!',
  'K04': 'Ce pula mea a fost aia?!',
  'K05': 'Au! Hai, bă, gata cu prosteala!',
  'K06': 'Se puede să nu?',
  'K07': 'Meaaamă, ce tare!',
  'K08': 'Reducere la Zara! Uite-l cum vine!',
  'K09': 'Gata, s-a dus dracu\'.',
  'K10': 'Ce panaramă...',
  'K11': 'Uihuuu! Bineee, bă!',
  'K12': 'Hai, bă, să rămânem prieteni.',
  'T1-K': 'Șșș, vine!',
  'T2-K': 'Băi, cine a închis caloriferul?',
  'T3-K': 'Fugi, fugi, fugi!',
  'T4-K': 'Las-o la douăzeci și trei, atât cer!',
  'T5-K': 'E pe hol!',
  'T6-K': 'Băăă, s-a luat lumina!',
  'M01': 'Real feel minus cinci aici, frate.',
  'M02': 'Îmi îngheață coaiele, frate.',
  'M03': 'Băăă, ce-a fost aia?!',
  'M04': 'Nu te uita, John! Fugi!',
  'M05': 'Ușor, John! Discutăm!',
  'M06': 'Obiectez! Obiectez! Au!',
  'M07': 'Arată bombă, sincer.',
  'M08': 'Vezi? Aveam trei surse.',
  'M09': 'Nu știu, frate. Pula.',
  'M10': 'A mers. Mă rog, relativ.',
  'M11': 'Minune! Douăzeci și trei!',
  'M12': 'Hai, gata. Mâine revanșa.',
  'T1-M': 'Șșș, vine!',
  'T2-M': 'Băi, cine a închis caloriferul?',
  'T3-M': 'Fugi, fugi, fugi!',
  'T4-M': 'Las-o la douăzeci și trei, atât cer!',
  'T5-M': 'E pe hol!',
  'T6-M': 'Băăă, s-a luat lumina!',
  'R01': 'Ce frig e, futu-i!',
  'R02': 'Cald facem cu AC-ul, da?',
  'R03': 'Doamne ferește!',
  'R04': 'M-am căcat pe mine, să mor!',
  'R05': 'Sebastiane! Urechea, Sebastiane!',
  'R06': 'Ușor, mă, că mi-o rupi!',
  'R07': 'Bombaaa!',
  'R08': 'Micile detalii fac diferența!',
  'R09': 'În alt univers mergea.',
  'R10': 'Stai, ce?',
  'R11': 'Sunt mândru de voi, bossilor!',
  'R12': 'M-am agitat degeaba.',
  'T1-R': 'Șșș, vine!',
  'T2-R': 'Băi, cine a închis caloriferul?',
  'T3-R': 'Fugi, fugi, fugi!',
  'T4-R': 'Las-o la douăzeci și trei, atât cer!',
  'T5-R': 'E pe hol!',
  'T6-R': 'Băăă, s-a luat lumina!',
  'A01': 'Efectiv nu-mi mai simt mâinile.',
  'A02': 'E frig rău. Gen, rău de tot.',
  'A03': 'Leșin, băi! Leșin!',
  'A04': 'Coaie, what the fuck?!',
  'A05': 'Au! Băi, what the fuck, urechea mea!',
  'A06': 'Bine, bine, vin! Doare rău!',
  'A07': 'Cică merge! E bombă rău!',
  'A08': 'Fix așa, băi. Fix așa.',
  'A09': 'Deci pula mea, nu merge.',
  'A10': 'Stai așa, nu știu ce-am făcut.',
  'A11': 'Morrr, am reușit!',
  'A12': 'Nu pot, băi. Eram fix la final.',
  'T1-A': 'Șșș, vine!',
  'T2-A': 'Băi, cine a închis caloriferul?',
  'T3-A': 'Fugi, fugi, fugi!',
  'T4-A': 'Las-o la douăzeci și trei, atât cer!',
  'T5-A': 'E pe hol!',
  'T6-A': 'Băăă, s-a luat lumina!',
  'D01a-K': 'Coaie, mor de frig.',
  'D01b-M': 'Și eu, frate. Hai, mișcă.',
  'D02a-M': 'Ce pula mea căutăm noi aici?',
  'D02b-K': 'Habar n-am, bă. Sebi ne-a chemat.',
  'D03a-K': 'Bă, ai auzit?',
  'D03b-M': 'Am auzit. Taci dracu\'.',
  'D04a-R': 'Băi, ce frig e, să-mi bag pula.',
  'D04b-K': 'Zi-mi și mie, că nu-mi mai simt picioarele.',
  'D05a-K': 'Unde-i Sebi?',
  'D05b-R': 'Nu știu, mă, și nici nu vreau să aflu.',
  'D06a-K': 'Hai să ieșim dracu\' de-aici.',
  'D06b-R': 'Pe unde, coaie? Pe unde?',
  'D07a-A': 'Ai găsit ceva?',
  'D07b-K': 'Pula. Un ciorap.',
  'D08a-K': 'Băăă, m-ai speriat, coaie!',
  'D08b-A': 'Scuze, scuze. Și eu m-am speriat.',
  'D09a-A': 'Nu mai pot, mor.',
  'D09b-K': 'Șșș! Mori mai încet, bă.',
  'D10a-R': 'Cine-a oprit căldura, mă?',
  'D10b-M': 'Cine pula mea crezi? Sebi.',
  'D11a-M': 'Cât mai avem până la douăzeci și trei?',
  'D11b-R': 'Mult, frate. Mult de tot.',
  'D12a-M': 'E la ușă?',
  'D12b-R': 'Nu știu, mă. Du-te tu și vezi.',
  'D13a-A': 'Frate, nu-mi mai simt degetele.',
  'D13b-M': 'Nici eu. Bagă-le în buzunar.',
  'D14a-M': 'Tu știi ce facem?',
  'D14b-A': 'Sincer? N-am nicio treabă.',
  'D15a-A': 'Zi-mi că ăla era Rada.',
  'D15b-M': 'Nu era Rada, coaie.',
  'D16a-R': 'Ce faci, mă, aici?',
  'D16b-A': 'Îngheț, coaie. Tu?',
  'D17a-A': 'Crezi că merge?',
  'D17b-R': 'Dacă nu merge, ne-am futut.',
  'D18a-R': 'Nu mișca.',
  'D18b-A': 'Nu mișc. Tremur, coaie.',
};
/** M-118: as much of a line as is heard when he breaks it off (BROKEN in shared/voice-lines.ts). */
export const voiceCut: Record<string, string> = {
  D1: 'Unu, doi... gazul, curentul...', D4: 'Dacă scot frigiderul din priză noaptea...', D5: 'Paisprezece grade. Perfect...',
  D6: 'Un bec. Un singur bec...', L04: 'Hai că deschid puțin geamul, să se aerisească...', L06: 'Lasă mă, că vă organizez eu totul. Voi doar îmi dați banii la sfârșit...',
};
/** Sebi's voice lines as subtitles, by the id in the voice manifest (Art/Audio/Sebi/manifest.json). */
export const voice: Record<string, string> = {
  L01: 'Băi! Cine a dat drumul la căldură?! Puneți-vă un pulover... nu suntem la Hidroelectrica!',
  L02: 'Stai așa... de ce e paisprezece grade aici? Vezi cu câți bani aruncați?',
  L03: 'Păi nu așa funcționează, mă. Căldura se dă în ianuarie.',
  L04: 'Hai că deschid puțin geamul, să se aerisească. Trei minute, gata.',
  L05: 'Ce caută hainele mele pe jos? Pe bune acum... De ce nu puneți lucrurile la locul lor?',
  L06: 'Lasă mă, că vă organizez eu totul. Voi doar îmi dați banii la sfârșit... pentru factură.',
  L07: 'Ce faceți în camera mea? Hai afară, hai, hai.',
  L08: 'Pff. Cine a lăsat lumina aprinsă pe hol?',
  L09: 'Ia zi, de ce tremuri? Asta e de la stres. Du-te la terapie.',
  L10: 'Stai, stai, stai. Asta e reducere la Zara? Revin imediat.',
  L11: 'Băi, stai jos puțin. Hai să vorbim ca oamenii.',
  L12: 'Nu te judec, doar întreb. Tu ce-ai zice?',
  L13: 'Tot la terapie înveți și asta.',
  L14: 'Neața... neața... neața.',
  L15: 'Vezi că știu unde ești. Păi... știu mereu.',
  L16: 'Hai aici. Hai aici. Hai... aici.',
  L17_alex: 'Băi Alex... de ce e cald?',
  L17_rada: 'Băi Rada... de ce e cald?',
  L17_marica: 'Băi Marică... de ce e cald?',
  L17_klax: 'Băi Klax... de ce e cald?',
  L18: 'Am făcut calculele. Așa, la ochi. Nu vă ajung banii.',
  L19: 'Stai jos. E miezul nopții... și avem de vorbit. Ce-ar zice Sebi?',
  L20: 'Asta nu e slăbiciune... e o putere. Hai să vedem cât reziști.',
  L21: 'Am închis geamul. Acum nu mai ieșiți.',
  L22: 'Primești o palmă peste ceafă... frățească.',
  L23: 'Lasă mă. Termostatul stă cu mine acum.',
  W01: 'Cine a lăsat apa să curgă?! Apa costă, mă!',
  L24: 'Pff... bine. Dar factura o împărțim la toți. Vă trimit eu calculele.',
  // M-026 line bank v2 (pools; texts as recorded, from the manifest).
  R1: 'Cine a deschis caloriferul? Eu l-am închis acum cinci minute.',
  R2: 'Pff. Iar. Vă bag contorizare pe fiecare cameră.',
  R3: 'Ăsta e calorifer sau șemineu? Hai că-l închid.',
  R4: 'Las\' că știu eu cine a fost. Știu mereu.',
  R5: 'Vreți căldură? Puneți mâna pe un pulover.',
  T1: 'Gata, termostatul se mută. Nu vă spun unde.',
  T2: 'Bandă adezivă. Să vedem acum cine mai umblă.',
  T3: 'De azi, termostatul stă unde vreau eu.',
  H1: 'Hmm... aud ceva.',
  H2: 'Cine e treaz la ora asta?',
  H3: 'Știți că vă aud, da?',
  H4: 'Eu număr până la zece... nu, mint. Vin acum.',
  C1: 'Stai! Stai că vorbim!',
  C2: 'Nu fugi, că e mai rău!',
  C3: 'Te-am văzut, nu te mai ascunde!',
  P1: 'Pff. Las\' că ne vedem la factură.',
  P2: 'Bine... dar eu nu uit.',
  P3: 'Mă duc să-mi fac un ceai. Să nu vă prind.',
  E1: 'Un ceai și gata. Liniște.',
  E2: 'Ahh. Ceaiul ăsta e mai cald decât casa. Și e bine așa.',
  V1: 'Deci tu ai fost. Toată lumea zice. Hai la bucătărie.',
  V2: 'Prietenii tăi te-au dat. Asta e, viața.',
  V3: 'Unanim. Hai, mergem.',
  I1: 'Ia uite... colecția nouă. Două minute.',
  I2: 'Cupon de reducere? Ăsta merge pus bine.',
  I3: 'Data viitoare le împăturiți voi. Și le călcați.',
  I4: 'Mersi... dar tot nu dau drumul la căldură.',
  I5: 'Cine a vărsat dulceața?!',
  I7: 'Ce-i asta?! Sclipici? Nu iese din haine trei luni!',
  I8: 'Tort cu unicorn... ok, doar o felie.',
  I9: 'Cine a umblat la centrală?! Știi cât costă gazul?',
  I10: 'Cine a dat drumul la televizor? Curentul nu-i gratis.',
  X1: 'Vă văd. Eu văd tot.',
  X2: 'E frig. Așa e bine. Așa rămâne.',
  X3: 'Nimeni nu iese din casa asta... până nu plătim factura.',
  X4: 'Te aud cum respiri.',
  X5: 'Ușa roșie e deschisă. Intră. Intră.',
  D1: 'Unu, doi... gazul, curentul... nu ne ajung.',
  D2: 'Pff, iar s-a dus apa caldă.',
  D3: 'Pe bune, cine bea atâta apă în casa asta?',
  // M-057 line bank v3 (said from M-054 and M-055 on; texts as recorded, from the manifest).
  B1: 'Băi! Cine a bătut scânduri la ușă?!',
  B2: 'Deschideți! Nu e amuzant... bine, e puțin amuzant.',
  B3: 'Eu stau aici. Dar contorul merge.',
  U1: 'Au! Cine a pus ulei pe jos?! Știi cât costă uleiul?',
  U2: 'Ciorapii mei... Serios?',
  O1: 'Totul e în regulă, doamnă. Vă jur.', O2: 'Bine.',
  S1: 'Gata, acum nu mai ai scuză. Fără căldură.',
  S2: 'Ridică mâinile. Așa. Și nu te scărpina.',
  S3: 'E de la mama. Îl porți până îl speli.',
  F1: 'Cine a aprins tot?! Suntem la mall?',
  J1: 'De ce nu se mai închide?! E... gumă?',
  J2: 'O monedă. Măcar pe asta o iau înapoi.',
  K1: 'Ce-ai dat aici?! Mă ustură ochii!',
  M1: 'Vin pe scări. Nu alerg. Am timp.',
  M2: 'Aici miroase a prieteni.',
  M3: 'Nimeni? Bine. Mai am etaje.',
  M4: 'V-am auzit. Mă întorc.',
  C4: 'Nu alerga, că încălzești casa!',
  C5: 'Unde fugi? Stai la mine în casă!',
  C6: 'Vino încoace! Doar vorbim... trei ore.',
  D4: 'Dacă scot frigiderul din priză noaptea... cât economisesc?',
  D5: 'Paisprezece grade. Perfect. Ca la munte.',
  D6: 'Un bec. Un singur bec. Nu cer mult.',
  G1: 'Stai aici... până te răcești.',
  G2: 'Aud ușa. Aud tot.',
  G3: 'Stinge-o! Stinge lumina!',
  G4: 'Nu mai ai lumină. Eu văd și fără.',
  // M-085 line bank v4 (texts as recorded, from the manifest).
  N1: 'Te-am prins, fir-ai al dracu\'! Hai încoace!',
  N2: 'Unde dracu\' credeai că fugi?',
  N3: 'Gata, mă, ai futut-o. Hai la bucătărie.',
  N4: 'Stai, mă, dracu\', că n-am chef de alergat!',
  N5: 'Vino-ncoace, mă, că te omor!',
  N6: 'Nu mă pune să alerg, băga-mi-aș!',
  N7: 'Unde pula mea a dispărut?',
  N8: 'Bine, mă. Stai ascuns. Te găsesc eu.',
  N9: 'Să-mi bag pula, iar am alergat degeaba.',
  N10: 'Cine pula mea a umblat la calorifer?',
  N11: 'Iar caloriferul? Voi sunteți proști?',
  N12: 'Plătiți voi gazul? Nu. Atunci lăsați-l dracu\' închis.',
  N13: 'Cine-a pus mâna pe termostat? Îi rup mâna.',
  N14: 'Cât?! V-ați tâmpit la cap?',
  N15: 'Au, futu-i! Cine-a pus ulei aici?!',
  N16: 'Au, coaiele mele... Cine-a făcut asta?',
  N17: 'Deschide, mă, ușa, că o sparg!',
  N18: 'Băi, nu-i amuzant, futu-i! Deschideți!',
  N19: 'Ăștia mă bagă în faliment, să-mi bag pula.',
  N20: 'Ce frig... Nu, e bine. E bine așa.',
  N21: 'Te aud cum te caci pe tine.',
  N22: 'Ieși dracu\' de-acolo.',
  N23: 'Nu mai pleacă nimeni. Nimeni, mă.',
  N24: 'Ți-am zis să nu umbli la căldură.',
};

/** M-027: the items (design "Fun pass" §7). */
export const itemNames: Record<string, string> = {
  zara: 'revista Zara', cupon: 'cuponul Zara', haine: 'hainele lui Sebi', siguranta: 'siguranța',
  lanterna: 'lanterna frontală', ceai: 'ceaiul', scandura: 'scândura', cuie: 'cuiele', ciocan: 'ciocanul',
  cheie: 'cheia de calorifer', galeata: 'găleata', carpa: 'cârpa', banda: 'banda adezivă', moneda: 'moneda', guma: 'guma',
  ciorapi: 'ciorapii', ulei: 'uleiul', foarfeca: 'foarfeca',
  papuci: 'papucii de casă', boiler: 'cheia de la boiler',
  sclipici: 'sclipiciul', tort: 'tortul cu unicorn', dulceata: 'dulceața Proprietarei', facalet: 'făcălețul Proprietarei', spray: 'sprayul de gândaci', lant: 'lanțul de bicicletă',
};

/** M-054: what a phone says when USE is pressed with an item picked. Only that phone. A key per build: `in`, a part went in ·
 *  `missing`, by the part in the hand and then by the first one that is not there yet · `done`. No line names a whole recipe,
 *  how many parts there are, or a list of rooms; none tells the player's gender. */
export const itemHints = {
  /** The part does not belong here: the character's own line first, then the shared ones. */
  no: {
    alex: 'Nu, nu. Combo greșit.', rada: 'Nu, nu. Nici cu forța.', marica: 'Nu, nu. Și nu negociez.', klax: 'Nu, nu. Nici la reducere.',
    shared: ['Nu, nu. Asta n-are ce căuta aici.', 'Nu, nu. Frumoasă idee, alt loc.'],
  },
  builds: {
    barricade: {
      in: { scandura: ['Stă, dacă nu respiră nimeni.', 'Acum ceva ascuțit.'], cuie: ['Cu palma nu le bat.', 'Mai trebuie ceva greu.'] },
      missing: {
        cuie: { scandura: ['Mi-ar fi trebuit niște scânduri înainte.', 'Cuie în ce? În aer?'] },
        ciocan: {
          scandura: ['Am ciocan, dar n-am ce bate.', 'Bat direct în ușă? Mai bine într-o scândură.'],
          cuie: ['Ar fi fost bune niște cuie acum.', 'Ciocan am. Cu ce prind scândura?'],
        },
      },
      done: ['Pe aici nu mai intră nimeni!'],
    },
    bleed: {
      in: { cheie: ['Bolborosește. O să curgă pe parchet!', 'Repede, ceva dedesubt!'], galeata: ['Prinde aproape tot. Pe jos e baltă.', 'Dacă vede Sebi balta, ne omoară.'] },
      missing: {
        galeata: { cheie: ['Găleată am, dar nu curge nimic.', 'Întâi trebuie desfăcut ceva la calorifer.'] },
        carpa: {
          cheie: ['Ce să șterg? E uscat.', 'Întâi trebuie desfăcut ceva la calorifer.'],
          galeata: ['Curge prea tare pentru o cârpă.', 'Cârpa asta nu ține un calorifer întreg.'],
        },
      },
      done: ['Fierbe! Ăsta încălzește cât două.'],
    },
    jam: {
      in: { moneda: ['A intrat! Dar cade dacă suflu.', 'Bun. Acum să și stea acolo.'], guma: ['Scârbos, dar ține. Cât de cât.', 'Se vede de la o poștă. Trebuie acoperit.'] },
      missing: {
        guma: { moneda: ['Guma lipește, dar n-am ce lipi.', 'Întâi ceva mic și tare, să înțepenească butonul.'] },
        banda: {
          moneda: ['Doar cu bandă o dezlipește în două secunde.', 'Întâi ceva mic și tare, să înțepenească butonul.'],
          guma: ['Moneda tot cade. Ar trebui ceva lipicios.', 'Se mișcă sub bandă. Are cineva ceva de mestecat?'],
        },
      },
      done: ['Să-l văd acum cum îl mai oprește.'],
    },
    trap: {
      in: { ciorapi: ['Ciorapi pe jos, clasic. Dar nu alunecă.', 'Ar merge ceva unsuros.'] },
      missing: { ulei: { ciorapi: ['Uleiul singur se vede. Trebuie ceva deasupra.', 'Întâi ceva care pare uitat pe jos.'] } },
      done: ['Hai, Sebi, vino la geam.'],
    },
  },
  /** The barricade closed on him; the plank is on another door. */
  shutIn: 'L-am închis! Fuga la calorifere!',
  otherDoor: 'Scândura e la altă ușă.',
  doorway: 'Stă cineva în ușă.',
  /** Nothing to do with it here. */
  notHere: {
    scandura: 'Asta ar ține o ușă închisă.', cuie: 'Aici n-am ce prinde.', ciocan: 'Aici n-am ce bate.',
    cheie: 'Caut un calorifer. Unul pare încăpățânat.', galeata: 'Goală. Ca frigiderul lui Sebi.', carpa: 'Deocamdată n-am ce șterge.',
    moneda: 'Ce buton ar înțepeni un bănuț?', guma: 'Bună de lipit ceva mic.', banda: 'Ar ține ceva apăsat. De exemplu un buton.',
    ciorapi: 'Dacă i-ar călca Sebi, la geam...', ulei: 'Pe jos ar fi periculos. Perfect.',
    siguranta: 'Undeva e un tablou electric.', ceai: 'E pentru Sebi. Trebuie dat din mână în mână.',
    lanterna: 'Luminează singură, din geantă.', foarfeca: 'Bună la bandă. A lui, nu a noastră.',
    boiler: 'E deja 23. Nu forțăm.',
    // The finds of the floors.
    sclipici: 'De aruncat unde calcă Sebi.', tort: 'Cui îi place dulcele în casa asta?', dulceata: 'Un borcan spart se aude departe.',
    facalet: 'Proprietara știe cum se folosește. Când te ține cineva de ureche...', spray: 'Pentru gândaci. Sau pentru cine mai bate la cap.', lant: 'Pe o ușă ar sta perfect.',
  } as Partial<Record<string, string>>,
  busy: 'Acum n-are chef de ceai.',
  /** On the stairs and the other floors: the floors' own items, and everything else from the flat. */
  onFloor: {
    papuci: 'Îi păstrez pentru acasă. Acolo mă aude Sebi.', boiler: 'Boilerul nostru e jos, la parter.',
  } as Partial<Record<string, string>>,
  away: 'Asta e bună acasă, nu aici.',
  /** M-090: said as it is picked up: in one line, what it is for. */
  taken: {
    zara: 'Las-o pe jos: Sebi se oprește s-o răsfoiască.', cupon: 'Lasă-l pe jos: Sebi pierde timpul cu el.', haine: 'Aruncă-le departe: Sebi se duce să le strângă.',
    siguranta: 'Pentru un tablou electric: aprinde tot și îl amețește pe Sebi.',
    lanterna: 'Luminează singură când se ia lumina.', ceai: 'Dă-i-l lui Sebi în mână: stă liniștit o vreme.',
    scandura: 'Ține o ușă închisă, ca să nu mai treacă Sebi.', cuie: 'Prind ceva de o ușă, ca să nu mai treacă Sebi.', ciocan: 'De bătut ceva într-o ușă, ca să nu mai treacă Sebi.',
    cheie: 'Pentru un calorifer: poate încălzi dublu.', galeata: 'Strânge apa care curge dintr-un calorifer.', carpa: 'Șterge apa care curge dintr-un calorifer.',
    moneda: 'Înțepenește butonul termostatului, să nu-l mai oprească Sebi.', guma: 'Lipește ceva mic pe butonul termostatului.', banda: 'Lipită peste butonul termostatului, îl ține apăsat.',
    ciorapi: 'Pentru o capcană la geam: Sebi alunecă.', ulei: 'Pentru o capcană la geam: podeaua alunecă.', foarfeca: 'Din geantă: dezlipești mai repede banda de pe termostat.',
    papuci: 'Acasă, pune-i în picioare: Sebi nu te mai aude 30 s.', boiler: 'Acasă, pornește boilerul: +1 °C.',
    sclipici: 'Aruncă-l unde calcă Sebi: îl oprește din drum.', tort: 'Pune-l jos: Sebi se oprește la el.', dulceata: 'Aruncă borcanul: Sebi aude și se duce acolo.',
    facalet: 'Când te ține Sebi de ureche, lovește-l și scapi.', spray: 'Dă cu el în Sebi: tușește și stă pe loc.', lant: 'Pe o ușă: Sebi nu mai trece.',
  } as Partial<Record<string, string>>,
};

/** M-028: "Cine a fost?" on every phone and the TV. */
export const poll = {
  radiator: 'Cine a dat drumul la căldură?',
  tv: 'Cine a pornit televizorul?',
  where: (room: string) => 'Sebi a găsit caloriferul deschis: ' + room,
  whereTv: 'Sebi a găsit televizorul pornit în sufragerie',
  pick: 'Votează pe cineva (nu pe tine)',
  sent: 'Ai votat. Așteptăm…',
  you: 'tu',
  seconds: (s: number) => s + ' s',
  votes: (n: number) => n === 1 ? '1 vot' : n + ' voturi',
  called: (name: string) => name + ', la bucătărie!', calledHorror: (name: string) => 'Vine după ' + name + '!',
  calledMe: 'Tu! La bucătărie, la predică!', calledMeHorror: 'Tu! Vine după tine!',
  unanimous: 'Unanim.',
};

/** M-076: the opening scene, and Sebi's voice message on every phone. (Xer's recorded lines, word for word.) */
export const opening = {
  from: 'Sebi', voice: 'Mesaj vocal', coupon: 'CUPON',
  /** The message's parts, each shown while it is said; `lines[1]` is the second recording. */
  lines: [['Vreți căldură?', 'Puneți mâna pe un pulover.'], ['Căldura se dă în ianuarie.']],
  watch: 'Uitați-vă la televizor', skip: 'Orice tastă: sari peste',
} as const;

/** M-083: the losing scene (Xer's recorded lines, word for word). `title` is the picture's text too (host/losing/title.webp). */
export const losing = {
  title: 'Încă o rundă?',
  who: 'Sebi',
  /** Whoever looks round the door. */
  whoever: 'Sebi?',
  morning: 'Neața.', sip: 'Ahh.', tea: 'Ceaiul ăsta e mai cald decât casa.', fine: 'Și e bine așa.',
  visits: { side: ['Hai să vedem cât reziști.'], low: ['Vă văd. Eu văd tot.'], over: ['V-am auzit.', 'Mă întorc.'] },
} as const;

/** M-037: the win scene and the credits on the TV. The credits are Xer's text, word for word; the sources
 *  whose licence wants a name are in CREDITS.md. */
export const win = {
  subtitles: {
    count: 'Sebi: Unu, doi... gazul, curentul...',
    short: 'Sebi: ...nu ne ajung.',
    fine: 'Sebi: Pff... bine.',
    split: 'Sebi: Dar factura o împărțim la toți.',
    sums: 'Sebi: Vă trimit eu calculele.',
  },
  /** M-045: Adiță, after the credits (Xer's words). */
  wake: {
    what: 'Adiță: Ce-i asta, mă?',
    where: 'Adiță: Băăă, unde sunteți?',
    done: "Adiță: Ce dreacu' am mai făcut de data asta?",
    looking: "Adiță: Voi la ce dreacu' vă uitați?",
    laugh: 'Adiță: V-au cam sărit chiloții, este?',
  },
  theEnd: 'The End',
  degrees: '23 °C',
  after: '(factura rămâne la el)',
  skip: 'Enter: sari peste',
  bill: {
    gas: 'gaze naturale · decembrie',
    client: 'Client: Sebi',
    temperature: 'Temperatură finală: 23 °C',
    rows: [['Căldură', '2.300 €'], ['Geam deschis „să se', ''], ['aerisească”', '7.676 €'], ['Pulover nepurtat', '23 €']],
    total: 'TOTAL DE PLATĂ',
    due: 'Scadent: ieri',
  },
  credits: {
    roles: [
      ['Un joc de', 'Iliescu Alexandru'], ['Ideea', 'Iliescu Alexandru'], ['Scenariul', 'Iliescu Alexandru'],
      ['Regia', 'Iliescu Alexandru'], ['Designul jocului', 'Iliescu Alexandru'], ['Direcția artistică', 'Iliescu Alexandru'],
      ['Decorurile', 'Iliescu Alexandru'], ['Muzica aleasă de', 'Iliescu Alexandru'], ['Producător', 'Iliescu Alexandru'],
      ['Cine a pus banii', 'Tot el'],
    ],
    /** `big` and `small`: how a line is set; plain text otherwise. */
    parts: [
      { title: 'Actori', lines: ['Sebastian Paraschivoiu', 'Badea Claudiu', 'Ionut Rada', 'Dumitru Marian', 'Adrian Simion', 'Dna. Proprietara'] },
      { title: 'Cel mai șmecher dev', big: 'Claude' },
      { title: 'Imagini, voci și modele 3D', big: 'Magnific' },
      { title: 'Făcut cu', lines: ['Three.js, Blender și Socket.io'] },
      { title: 'Factura la gaz', big: '9.999 €', small: ['Scadentă ieri. Se împarte la toți.'] },
      { title: 'Mulțumiri speciale', lines: ['Puloverului nepurtat', 'Geamului deschis „să se aerisească”', 'Celor 23 °C'] },
    ] as { title: string; lines?: string[]; big?: string; small?: string[] }[],
    notes: ['Niciun calorifer nu a fost rănit în timpul producției.', 'Adiță doarme în continuare. Nu-l treziți.'],
    thanks: 'Mulțumim că ați jucat!',
  },
};

/** M-044: the story, six pages from Sebi's notebook (Xer's words, exactly). Only the server sends them: nothing on a
 *  page may import this, or every phone would have the whole story. */
export const notebookPages = [
  'Factura pe noiembrie: 212 lei. Bun. Lor le spun că-i mare.',
  'La 10 grade am auzit ceva în perete. La 9 a tăcut.',
  'Ușa de pe hol nu era pe plan când am închiriat.',
  'I-am zis lui Marică să-și pună un pulover. Nu pot să-i zic de ce.',
  'La 16 se trezește. Să nu ajungă NICIODATĂ la 16.',
  'Dacă citiți asta, e deja cald. Nu mai sunt eu.',
];
/** M-073: Marică's PC (client/pc.ts, shared/pc.ts). */
export const pcText = {
  title: 'Cum se face', left: ['Gata', 'Mai ai 1', 'Mai ai 2', 'Mai ai 3'], bar: 'PC Marică', clock: '23:23',
  open: 'OPEN', close: 'CLOSE', openKey: 'E · OPEN', closeKey: 'Q · CLOSE', openHint: 'Deschide un indiciu', closeIt: 'Închide PC-ul',
};
/** M-096: Andrei's laptop, and what Proprietara says at the door. */
export const landlady = {
  name: 'Proprietara', bar: 'Laptop Andrei', send: 'SEND', sendKey: 'E · SEND', sendIt: 'Trimite mesajul',
  /** `mine`: Andrei's. The last one waits for SEND. */
  chat: [{ text: 'Andrei, ați plătit curentul?' }, { mine: true, text: 'Da, doamnă. Mulțumesc.' }, { text: 'Bine, mamă. Dacă e ceva, îmi scrii.' }, { mine: true, text: 'Bună seara! E cam frig la noi.' }],
  lines: {
    PR1: 'Sebi? Deschide, mamă. Mi-a scris cineva că e frig la voi.', PR2: 'Și câte grade ai aici?', PR3: 'Mie-mi tremură și proteza.',
    PR4: 'Bine, mamă. Dar nu da căldura tare. Știi ce-ai pățit data trecută.',
  } as Record<string, string>,
};
export const notebook = {
  found: (name: string, n: number, total: number) => `${name} a găsit o pagină · ${n}/${total}`,
  recap: (n: number, total: number) => `Pagini găsite: ${n}/${total}`,
  right: 'Sebi avea dreptate.',
  title: 'Pagină din caietul lui Sebi',
  page: (n: number, total: number) => `Pagina ${n}/${total}`,
  take: 'Ia pagina din caiet',
  close: 'Atinge ca să închizi',
  closeKey: 'Apasă E ca să închizi',
};

/** M-028: stars and the recap on the TV at the end of a round. */
export const recap = {
  title: 'Reluarea serii',
  skip: 'Mai departe',
  moments: {
    catch: (name: string) => 'Prima prindere: ' + name,
    vote: (name: string, votes: string) => 'Cine a fost? ' + name + ' (' + votes + ')',
    escape: (name: string) => 'Evadare din camera roșie: ' + name,
    ghost: (name: string) => 'Ultima fantomă: ' + name,
  },
  guilty: 'Și chiar a fost!',
  innocent: 'Nici măcar n-a fost!',
  titles: { caught: 'Cel mai prins', snitch: 'Turnătorul serii', favorite: 'Favoritul lui Sebi', survivor: 'Ultimul supraviețuitor' },
  detail: {
    caught: (n: number) => n === 1 ? '1 prindere' : n + ' prinderi',
    snitch: (n: number) => n === 1 ? '1 vot care a trimis pe cineva la predică' : n + ' voturi care au trimis lumea la predică',
    favorite: (n: number) => n === 0 ? 'nicio prindere' : n === 1 ? 'o singură prindere' : n + ' prinderi',
    survivor: () => 'n-a rămas niciodată în mâna lui Sebi',
  },
  stars: (n: number) => n + ' din 3 stele',
  /** `n`: the minutes of the third star's limit in this round (the stairwell adds to it). */
  rules: (n: number, limit = minutes(n)) => ['câștigat', 'nicio fantomă', `sub ${limit} sau ați scăpat de fiecare dată`],
  time: (seconds: number) => Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'),
  empty: 'Nimic de reluat: Sebi n-a prins pe nimeni.',
};

/** M-030 step 11: the TV's game-mode screen and the loading screen before a round. */
export const modes = {
  title: 'Alege jocul',
  hint: 'Telefoanele voastre sunt controllerele',
  play: 'Joacă',
  soon: 'În curând',
  heat: { title: 'Dă Căldura!', line: 'Încălziți apartamentul lui Sebi la 23 °C, pe\u00a0ascuns.' },
  players: (a: number, b: number) => `${a}–${b} jucători`,
  solo: 'sau singur',
  minutes: (from: number, to: number) => `${from}–${minutes(to)}`,
};
export const loading = {
  title: 'Cum se joacă',
  waiting: 'Runda începe când toată lumea a apăsat READY.',
  state: { loading: 'se încarcă', press: 'apasă READY', ready: 'gata', away: 'deconectat' },
  back: 'Înapoi la cameră',
  prev: 'Înapoi', next: 'Mai departe',
  page: (i: number, n: number) => `${i} / ${n}`,
  /** `{minutes}`: how long this room's rounds last.
   *  `calm`: the lines with the switch against flickering light on.
   *  The how-to pages, the same on the TV and the phones; their drawings are in shared/howto-art.ts, in this order.
   *  `numbered`: the controls, numbered as in the drawing. Not the first-round hints' words: those come later, in the
   *  flat. The longer version is in the burger menu (help). */
  pages: [
    { title: 'Scopul: 23 °C', lines: ['Încălziți apartamentul lui Sebi la 23 °C.', 'Aveți {minutes} și până la trei stele.'] },
    { title: 'Caloriferele', lines: ['Ține apăsat USE 2,5 s ca să deschizi robinetul.', 'Mai multe deschise, căldură mai repede.', 'Termostatul trebuie să fie pornit.'] },
    { title: 'Sebi', lines: ['Pâlpâie luminile? Ascunde-te sub pat sau în dulap.', 'Sub pat, ține degetul nemișcat pe cerc.', 'Te-a prins? Ghicește ce ar zice el la predică.'],
      calm: ['Scade lumina într-o cameră? Ascunde-te sub pat sau în dulap.', 'Sub pat, ține degetul nemișcat pe cerc.', 'Te-a prins? Ghicește ce ar zice el la predică.'] },
    { title: 'Obiecte', lines: ['Caută prin mobilă. În geantă încap 5 obiecte.', 'Alege unul din geantă, apoi apasă USE.', 'Construcțiile cer piesele puse în ordine.'] },
    { title: 'Comenzi', numbered: true, lines: ['Mergi. Împins până la capăt, alergi.', 'Trage cu degetul ca să te uiți în jur.', 'USE: atinge sau ține apăsat.', 'Geanta: atinge un obiect ca să-\u2060l alegi.'],
      laptop: ['WASD: mergi. Cu Shift, alergi.', 'Mouse: te uiți în jur.', 'E: USE, apăsat scurt sau ținut.', '1–5: alegi din geantă. G: lași jos.', 'Space: îți ții respirația sub pat.'] },
    { title: 'Miezul nopții', lines: ['De la 16 °C, termostatul e după ușa roșie.', 'Găsiți trei diferențe ca să-\u2060l scoateți.', 'Prins? Te închide în Baia 2: ține apăsat pe ușă.'] },
  ] as { title: string; lines: string[]; numbered?: boolean; laptop?: string[]; calm?: string[] }[],
  ready: 'READY',
  readying: (percent: number) => `Se încarcă… ${percent}%`,
  waitOthers: 'Ești gata. Așteptăm restul echipei.',
};

