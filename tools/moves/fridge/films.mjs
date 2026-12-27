// Trial: many takes on Alex and Sebi, for looking only.
import { copyFileSync, mkdirSync } from 'node:fs'; import { ahead, film, lay, repo } from '../../tools/moves/filmed.mjs';
const to = 'logs/m169/films'; mkdirSync(to, { recursive: true });
const [who, ...list] = process.argv.slice(2); const file = `${to}/${who}.glb`; if (!process.env.KEEP) copyFileSync(who === 'sebi' ? 'shared/sebi/moves.glb' : `shared/players/moves/${who}.glb`, file);
for (const one of list) { const [name, from, a, b, lies] = one.split(':'), actor = film(from); actor.to(0); actor.tall -= Math.min(actor.at('LeftToeBase').y, actor.at('RightToeBase').y) - .03; await lay(actor, who === 'sebi' ? 'shared/sebi/phone/sebi.glb' : `shared/players/phone/${who}.glb`, file, name, { FROM: +a, TO: +b, MIDDLE: +a, line: ahead(actor, +a) - Math.PI / 2, ...(lies === 'l' ? { lies: true } : lies === 'm' ? { mirror: true } : {}) }); }
