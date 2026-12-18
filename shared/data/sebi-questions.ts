// Sebi's hot takes for the lecture mini-game.
// The 20 takes are the ones in the vault note "Sebi - questions for the lecture and debate" (v3).
// answerSebi / answerOther / fullTake are PLACEHOLDER guesses until Sebi's sheet comes back.
// Shape matches the spreadsheet export: one row per take, same column names, no code change to swap.
// take: the statement · answerSebi: his short answer · answerOther: the opposite
// fullTake: what he says at length when you get it wrong (text now, his AI voice later).
export interface SebiTake {
  id: string;
  topic: string;
  take: string;
  answerSebi: string;
  answerOther: string;
  fullTake: string;
}

export const sebiTakes: readonly SebiTake[] = [
  {
    id: 'therapy', topic: 'Psihologie',
    take: 'Toată lumea ar trebui să meargă la terapie, chiar dacă „n-are nimic”.',
    answerSebi: 'De acord. E igienă, ca dușul.',
    answerOther: 'Nu. Terapia e pentru cine are probleme.',
    fullTake: 'Nu aștepți să-ți cadă dinții ca să mergi la dentist. Capul are nevoie de întreținere la fel ca restul corpului, și cine zice că „n-are nimic” de obicei are cel mai mult de lucru.',
  },
  {
    id: 'childhood', topic: 'Psihologie',
    take: 'Majoritatea problemelor de adult vin din copilărie.',
    answerSebi: 'De acord. Acolo se pun fundațiile.',
    answerOther: 'Nu. Fiecare își face singur viața.',
    fullTake: 'Nu e despre a da vina pe părinți. E despre a înțelege de unde vin reacțiile tale, ca să le poți schimba. Ce n-ai văzut niciodată la tine acasă, greu înveți singur.',
  },
  {
    id: 'boys-cry', topic: 'Psihologie',
    take: '„Băieții nu plâng” a stricat o generație întreagă de bărbați.',
    answerSebi: 'De acord. I-a învățat să tacă.',
    answerOther: 'Nu. I-a făcut mai puternici.',
    fullTake: 'Emoțiile nu dispar dacă le înghiți. Se transformă în nervi, în băutură, în tăcere la masă. Un bărbat care poate spune „mi-e greu” e mai puternic, nu mai slab.',
  },
  {
    id: 'burnout', topic: 'Psihologie',
    take: 'Burnout-ul nu e slăbiciune, e un job prost.',
    answerSebi: 'De acord. Problema e jobul, nu omul.',
    answerOther: 'Nu. Unii pur și simplu nu rezistă.',
    fullTake: 'Dacă jumătate din echipă cade pe rând, nu sunt toți slabi. E un sistem care cere disponibilitate non-stop pe un salariu care nu ține pasul. Oamenii nu sunt baterii.',
  },
  {
    id: 'waiters', topic: 'Psihologie',
    take: 'Oamenii care țipă la chelneri îți arată exact cine sunt.',
    answerSebi: 'De acord. Așa tratează pe oricine.',
    answerOther: 'Nu. Toată lumea are o zi proastă.',
    fullTake: 'Felul în care vorbești cu cineva care nu-ți poate răspunde înapoi spune tot. Respectul care apare doar în fața șefului nu e respect, e calcul.',
  },
  {
    id: 'feelings', topic: 'Psihologie',
    take: 'Să-ți spui sentimentele e mai important decât să nu superi pe nimeni.',
    answerSebi: 'De acord. Altfel te macini singur.',
    answerOther: 'Nu. Pacea în casă e mai importantă.',
    fullTake: 'Pacea în care unul tace mereu nu e pace, e o bombă cu ceas. Poți spune ce simți fără să rănești. Ce nu spui oricum iese, doar mai târziu și mai urât.',
  },
  {
    id: 'spanking', topic: 'Psihologie',
    take: 'Bătaia „educativă” e abuz, punct.',
    answerSebi: 'De acord. Nu există bătaie educativă.',
    answerOther: 'Nu. O palmă la timp n-a omorât pe nimeni.',
    fullTake: '„Și eu am luat bătaie și am ieșit bine” e exact fraza care arată că n-ai ieșit chiar bine. Copilul învață din bătaie doar frică, nu lecția.',
  },
  {
    id: 'hustle', topic: 'Bani și muncă',
    take: '„Muncește mai mult și o să reușești” e o minciună pentru săraci.',
    answerSebi: 'De acord. Contează de unde pleci.',
    answerOther: 'Nu. Oricine poate, dacă vrea.',
    fullTake: 'Cunosc oameni care muncesc două ture și tot nu le ajung banii. Munca e importantă, dar startul nu e același pentru toți. Meritocrația e un mit foarte comod pentru cei de sus.',
  },
  {
    id: 'billionaires', topic: 'Bani și muncă',
    take: 'Nimeni nu devine miliardar cinstit.',
    answerSebi: 'De acord. Nu din munca lui, oricum.',
    answerOther: 'Nu. Unii au idei geniale.',
    fullTake: 'Nicio idee nu valorează cât o mie de vieți de muncă. Un miliard se strânge din munca altora plătită prost, din taxe ocolite și din monopoluri, nu din trezitul la cinci dimineața.',
  },
  {
    id: 'taxes', topic: 'Bani și muncă',
    take: 'Bogații ar trebui să plătească taxe mult mai mari.',
    answerSebi: 'De acord. Cine are mai mult dă mai mult.',
    answerOther: 'Nu. Ar pleca toți din țară.',
    fullTake: 'Un profesor plătește procentual mai mult decât un om care trăiește din chirii și dividende. Spitalele și școlile nu se fac din promisiuni, se fac din taxe.',
  },
  {
    id: 'four-day', topic: 'Bani și muncă',
    take: 'Săptămâna de lucru de 4 zile ar trebui să fie lege.',
    answerSebi: 'De acord. Testele arată că merge.',
    answerOther: 'Nu. Economia s-ar prăbuși.',
    fullTake: 'Au testat-o mai multe țări și companii: aceeași productivitate, oameni mai fericiți, mai puține concedii medicale. Ziua de opt ore a fost și ea o utopie, cândva.',
  },
  {
    id: 'mindset', topic: 'Bani și muncă',
    take: 'Cursurile de „mindset de bogat” sunt țepe.',
    answerSebi: 'De acord. Se îmbogățește doar trainerul.',
    answerOther: 'Nu. Unele chiar te motivează.',
    fullTake: 'Dacă metoda ar funcționa, n-ar avea nevoie să ți-o vândă cu 997 de lei și reducere până la miezul nopții. Vinde speranță celor disperați. Asta nu e mindset, e țeapă.',
  },
  {
    id: 'housing', topic: 'Bani și muncă',
    take: 'Locuința e un drept, nu o investiție.',
    answerSebi: 'De acord. Un acoperiș nu e un pariu.',
    answerOther: 'Nu. E piață liberă, cine poate cumpără.',
    fullTake: 'Când apartamentele stau goale ca să crească prețul, iar tinerii dau jumătate din salariu pe chirie, ceva e stricat. Casa ar trebui să fie un loc unde trăiești, nu un produs la bursă.',
  },
  {
    id: 'unions', topic: 'Bani și muncă',
    take: 'Sindicatele sunt mai necesare azi decât acum 30 de ani.',
    answerSebi: 'De acord. Singur nu negociezi nimic.',
    answerOther: 'Nu. Sunt o relicvă comunistă.',
    fullTake: 'Weekendul, ziua de opt ore, concediul plătit: toate au venit din oameni care s-au organizat. Singur ești înlocuibil. Împreună ești o negociere.',
  },
  {
    id: 'poverty', topic: 'Societate',
    take: 'Sărăcia e o problemă de sistem, nu de lene.',
    answerSebi: 'De acord. Sistemul te ține jos.',
    answerOther: 'Nu. Cine vrea, muncește.',
    fullTake: 'Copiii născuți săraci n-au ales nimic. Școala proastă, transportul lipsă și salariile mici nu sunt lene, sunt ziduri. Oamenii săraci muncesc, de obicei, mai mult decât restul.',
  },
  {
    id: 'feminism', topic: 'Societate',
    take: 'Feminismul ajută și bărbații.',
    answerSebi: 'De acord. Ne scapă și pe noi de roluri.',
    answerOther: 'Nu. E doar pentru femei.',
    fullTake: 'Concediul de paternitate, dreptul de a plânge, ideea că nu trebuie să fii singurul care aduce bani: toate vin din feminism. Rolurile rigide strică viața tuturor.',
  },
  {
    id: 'recycling', topic: 'Societate',
    take: 'Marile companii poluează, dar ne pun pe noi să reciclăm.',
    answerSebi: 'De acord. Vina e mutată pe noi.',
    answerOther: 'Nu. Fiecare trebuie să-și facă partea.',
    fullTake: 'Reciclează, sigur. Dar o mână de companii produc cea mai mare parte din emisii, iar campaniile despre „amprenta ta de carbon” le-au inventat tot ele. Paiul tău nu e problema.',
  },
  {
    id: 'violence', topic: 'Societate',
    take: 'Statul trebuie să protejeze victimele violenței domestice mai mult decât o face acum.',
    answerSebi: 'De acord. Acum le lasă singure.',
    answerOther: 'Nu. E treaba familiei.',
    fullTake: '„Ce se întâmplă în casă rămâne în casă” a costat vieți. Ordinele de protecție care nu se respectă, poliția care zice „împăcați-vă”: statul trebuie să fie de partea victimei, nu a liniștii.',
  },
  {
    id: 'young', topic: 'Societate',
    take: 'Tinerii nu sunt leneși, doar nu mai cred în promisiunile vechi.',
    answerSebi: 'De acord. Promisiunile n-au mai venit.',
    answerOther: 'Nu. Nu mai vor să muncească.',
    fullTake: 'Li s-a promis că facultate plus muncă egal casă și liniște. Au făcut tot, și casa tot nu vine. Nu e lene să nu mai crezi într-o înțelegere pe care cealaltă parte n-a respectat-o.',
  },
  {
    id: 'education', topic: 'Societate',
    take: 'Cea mai mare problemă a României e educația, nu corupția.',
    answerSebi: 'De acord. Corupția vine din lipsa ei.',
    answerOther: 'Nu. Corupția e rădăcina a tot.',
    fullTake: 'Un popor care știe să gândească critic nu votează pe cine îi dă o găleată. Corupția crește acolo unde școala nu te învață să pui întrebări. Repari școala, repari și restul.',
  },
];
