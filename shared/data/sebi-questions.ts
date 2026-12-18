// Sebi's hot takes for the lecture mini-game. PLACEHOLDERS until Sebi fills in his sheet.
// Shape matches the spreadsheet export: one row per take, same column names, no code change to swap.
// take: the topic as Sebi throws it at you · answerSebi: his short answer · answerOther: the opposite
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
    take: 'Terapia e pentru oameni slabi?',
    answerSebi: 'Nu. Terapia e igienă, ca dușul.',
    answerOther: 'Da. Problemele trec cu un ceai.',
    fullTake: 'Dacă îți rupi mâna, mergi la medic. Dacă ți se rupe ceva pe dinăuntru, aștepți să treacă singur? Terapia nu e un lux, e întreținere. Ar trebui decontată ca o plombă.',
  },
  {
    id: 'burnout', topic: 'Bani și muncă',
    take: 'Burnoutul e doar lene cu nume fancy?',
    answerSebi: 'Nu. E sistemul care te stoarce.',
    answerOther: 'Da. Pe vremuri nu exista.',
    fullTake: 'Pe vremuri exista, doar că i se zicea „așa e viața”. Când ți se cere să fii disponibil 24 din 24 pe un salariu care nu ține pasul cu chiria, nu ești leneș. Ești un om, nu o baterie.',
  },
  {
    id: 'rent', topic: 'Bani și muncă',
    take: 'Chiria la 25 de ani e bani aruncați?',
    answerSebi: 'Nu. Problema e piața, nu chiriașul.',
    answerOther: 'Da. Trebuia să-ți iei apartament.',
    fullTake: 'Cu ce să-l iei? Cu salariul de debutant și un credit pe 30 de ani? Nu generația noastră e iresponsabilă, prețurile au fugit de salarii. Locuința ar trebui să fie un drept, nu un pariu la bursă.',
  },
  {
    id: 'hustle', topic: 'Bani și muncă',
    take: 'Dacă muncești destul, te îmbogățești?',
    answerSebi: 'Nu. Contează mult de unde pleci.',
    answerOther: 'Da. Oricine poate, dacă vrea.',
    fullTake: 'Cunosc oameni care muncesc două ture și tot nu le ajung banii. Și cunosc oameni care au moștenit trei apartamente. Munca e importantă, dar startul nu e același pentru toți. Meritocrația e un mit frumos.',
  },
  {
    id: 'feelings', topic: 'Psihologie',
    take: 'Băieții nu plâng?',
    answerSebi: 'Ba plâng. Și e sănătos.',
    answerOther: 'Nu plâng. Rezolvă.',
    fullTake: 'Emoțiile nu dispar dacă le ignori, doar se mută în altă parte, de obicei în spate sau în ceartă la trei dimineața. Un bărbat care plânge la un film bun e un bărbat cu sistemul în regulă.',
  },
  {
    id: 'boomers', topic: 'Societate',
    take: 'Părinții noștri au avut-o mai ușor?',
    answerSebi: 'La locuințe, clar da.',
    answerOther: 'Nu. Noi suntem răsfățați.',
    fullTake: 'Au avut alte greutăți, sigur. Dar au primit apartament de la stat la 25 de ani. Noi primim un abonament la streaming și sfaturi să nu mai cumpărăm cafea. Calculul nu iese.',
  },
  {
    id: 'phones', topic: 'Psihologie',
    take: 'Telefonul ne strică atenția?',
    answerSebi: 'Da, e făcut special să ne-o fure.',
    answerOther: 'Nu. E doar o unealtă.',
    fullTake: 'O unealtă nu are o echipă de o mie de ingineri care optimizează cât timp stai lipit de ea. Aplicațiile sunt cazinouri în buzunar. Nu e vina ta că nu te poți opri, dar e treaba ta să pui limite.',
  },
  {
    id: 'heating', topic: 'Bani și muncă',
    take: 'Căldura la 23 de grade e un moft?',
    answerSebi: 'Da. Pune-ți un pulover.',
    answerOther: 'Nu. E iarnă, frate.',
    fullTake: 'Factura la gaz nu se plătește din vibe-uri. Un pulover costă o dată, caloriferul costă în fiecare lună. Și oricum, la 19 grade se doarme mai bine, e demonstrat științific. Mai sau mai puțin.',
  },
  {
    id: 'influencers', topic: 'Societate',
    take: 'Influencerii sunt un job adevărat?',
    answerSebi: 'E muncă, dar vând nesiguranță.',
    answerOther: 'Nu. E doar distracție.',
    fullTake: 'Să faci conținut zilnic e muncă, recunosc. Problema e ce se vinde: ideea că ești incomplet până nu cumperi ceva. Un întreg sistem care trăiește din faptul că te simți prost cu tine.',
  },
  {
    id: 'selfcare', topic: 'Psihologie',
    take: 'Self-care înseamnă bombe de baie?',
    answerSebi: 'Nu. Înseamnă limite și somn.',
    answerOther: 'Da. Și o mască de față.',
    fullTake: 'Self-care-ul adevărat e plictisitor: te culci la timp, spui „nu” la a treia ședință, mănânci ceva verde. Restul e marketing care a furat un concept bun și l-a pus într-o cutie roz.',
  },
  {
    id: 'remote', topic: 'Bani și muncă',
    take: 'Munca de acasă e o vacanță?',
    answerSebi: 'Nu. E mai eficientă pentru mulți.',
    answerOther: 'Da. Toți stau în pijama.',
    fullTake: 'Studiile arată că mulți lucrează mai mult de acasă, nu mai puțin. Doar că șefii vor să te vadă, nu să vadă rezultatele. Două ore de trafic pe zi nu fac pe nimeni mai productiv.',
  },
  {
    id: 'astrology', topic: 'Psihologie',
    take: 'Zodia îți spune cine ești?',
    answerSebi: 'Nu. Dar e un limbaj pentru emoții.',
    answerOther: 'Da. Sunt Scorpion, se vede.',
    fullTake: 'Stelele nu știu că exiști. Dar oamenii folosesc zodiile ca să vorbească despre ei fără să pară că vorbesc despre ei. E un fel de terapie fără diplomă. Mai bine decât nimic, mai rău decât terapie.',
  },
  {
    id: 'tips', topic: 'Bani și muncă',
    take: 'Bacșișul e opțional?',
    answerSebi: 'Teoretic da. Moral, nu prea.',
    answerOther: 'Da. Și-au luat salariul.',
    fullTake: 'Salariul ăla e de multe ori minimul pe economie, iar bacșișul e restul. Dacă ți-ai permis să ieși în oraș, îți permiți și zece la sută. Altfel, gătește acasă, nu e nicio rușine.',
  },
  {
    id: 'cities', topic: 'Societate',
    take: 'Bicicleta e pentru hipsteri?',
    answerSebi: 'Nu. Orașele trebuie făcute pentru oameni.',
    answerOther: 'Da. Orașul e al mașinilor.',
    fullTake: 'Un oraș în care nu poți merge pe jos fără să fii aproape călcat e un oraș stricat. Piste, trotuare late, transport public bun. Nimeni nu iubește traficul, nici măcar cei din mașini.',
  },
  {
    id: 'introvert', topic: 'Psihologie',
    take: 'Introverții sunt doar timizi?',
    answerSebi: 'Nu. Își încarcă bateria altfel.',
    answerOther: 'Da. Trebuie să iasă mai mult.',
    fullTake: 'Timiditatea e frică. Introversiunea e energie. Poți fi un introvertit sigur pe tine care pur și simplu preferă trei prieteni buni unei petreceri cu cincizeci de necunoscuți. Respectați bateria socială.',
  },
  {
    id: 'fastfashion', topic: 'Societate',
    take: 'Hainele ieftine sunt o afacere bună?',
    answerSebi: 'Nu. Cineva plătește diferența.',
    answerOther: 'Da. Cine dă mai mult e fraier.',
    fullTake: 'Un tricou de zece lei înseamnă că cineva, undeva, a fost plătit aproape nimic să-l coasă, iar planeta a plătit restul. Cumpără mai puțin, cumpără mai bine, și dacă se poate, la mâna a doua.',
  },
  {
    id: 'sleep', topic: 'Psihologie',
    take: 'Dormi când mori?',
    answerSebi: 'Nu. Somnul e baza a tot.',
    answerOther: 'Da. Somnul e pentru slabi.',
    fullTake: 'Fără somn, creierul tău e un browser cu patruzeci de taburi deschise și bateria la doi la sută. Toate deciziile proaste din viața ta au fost luate după ora două noaptea. Coincidență? Nu cred.',
  },
  {
    id: 'savings', topic: 'Bani și muncă',
    take: 'Tinerii nu știu să strângă bani?',
    answerSebi: 'Nu au ce strânge, e altceva.',
    answerOther: 'Da. Dau tot pe livrări.',
    fullTake: 'Să-mi spui că nu-mi permit o casă din cauza shaormei de vineri e o glumă. Chiria mănâncă jumătate din salariu. Educația financiară e bună, dar nu înlocuiește un salariu decent.',
  },
  {
    id: 'compliments', topic: 'Psihologie',
    take: 'Complimentele te fac moale?',
    answerSebi: 'Nu. Validarea sănătoasă e combustibil.',
    answerOther: 'Da. Critica te face puternic.',
    fullTake: 'Nimeni n-a devenit mai bun pentru că a fost certat zilnic. Oamenii cresc când se simt în siguranță. Spune-i colegului că a făcut treabă bună. Nu te costă nimic și îi schimbă ziua.',
  },
  {
    id: 'four-day', topic: 'Bani și muncă',
    take: 'Săptămâna de patru zile e o utopie?',
    answerSebi: 'Nu. Testele arată că merge.',
    answerOther: 'Da. Economia s-ar prăbuși.',
    fullTake: 'Au testat-o mai multe țări și companii: aceeași productivitate, oameni mai fericiți, mai puține concedii medicale. Ziua de opt ore a fost și ea o utopie, cândva. Progresul arată mereu imposibil, până nu mai e.',
  },
];
