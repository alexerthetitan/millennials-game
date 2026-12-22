import { PerspectiveCamera, Vector3 } from 'three';
import { COLORS, ROUND, type Character } from '../shared/constants.ts';
import { monitor, ro } from '../shared/strings.ro.ts';

export const VICTORY_SECONDS = 7;
type Pen = CanvasRenderingContext2D;
const ink = '#18223c', cream = '#fff6db', yellow = '#ffdb42';
const palette = [...Object.values(COLORS), '#ff3675', '#398fff'];
const tau = Math.PI * 2;
const camera = new PerspectiveCamera(55, 16 / 9, .04, 12);
const vector = new Vector3();

// The lens faces the couch from the TV wall. Stage actors in apartment metres.
function project(x: number, y: number, z: number) {
  const p = vector.set(x, y, z).project(camera);
  return { x: 800 + p.x * 800, y: 450 - p.y * 450, scale: 2.4 / (camera.position.x - x) };
}

function shift(c: Pen, x: number, y: number, angle = 0, scale = 1) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(scale, scale);
}
function paint(c: Pen, color: string, line: number) {
  c.fillStyle = color;
  c.fill();
  if (line) { c.strokeStyle = ink; c.lineWidth = line; c.stroke(); }
}
function box(c: Pen, x: number, y: number, w: number, h: number, r: number, color: string, line = 0) {
  c.beginPath(); c.roundRect(x, y, w, h, r); paint(c, color, line);
}
function oval(c: Pen, x: number, y: number, rx: number, ry: number, color: string, line = 0) {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, tau); paint(c, color, line);
}
function curve(c: Pen, color: string, width: number, x: number, y: number, cx: number, cy: number, tx: number, ty: number) {
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(cx, cy, tx, ty);
  c.lineWidth = width; c.strokeStyle = color; c.stroke();
}
function text(c: Pen, label: string, size: number, color: string, x: number, y: number, outline = 0) {
  c.font = '900 ' + size + 'px Nunito, "Avenir Next", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (outline) { c.strokeStyle = ink; c.lineWidth = outline; c.strokeText(label, x, y); }
  c.fillStyle = color; c.fillText(label, x, y);
}
function sparkle(c: Pen, x: number, y: number, size: number, color: string) {
  shift(c, x, y, .18, size);
  c.beginPath();
  c.moveTo(0,-1);
  for (let i = 0; i < 4; i++) { c.quadraticCurveTo(.12,-.12,1,0); c.rotate(tau / 4); }
  paint(c, color, 0);
  c.restore();
}

function livingRoom(c: Pen) {
  const edge = project(.05, 0, .05);
  const wall = c.createLinearGradient(0,0,0,edge.y);
  wall.addColorStop(0, '#e78d65'); wall.addColorStop(1, '#ffe1a0');
  c.fillStyle = wall; c.fillRect(0,0,1600,900);
  const inset = 1600 - edge.x;
  for (const side of [-1,1]) {
    shift(c, 800, 0);
    c.scale(side, 1);
    c.beginPath(); c.moveTo(800-inset,0); c.lineTo(800,0); c.lineTo(800,900);
    c.lineTo(800-inset,edge.y); paint(c,'#ca7059',0);
    c.restore();
  }
  for (let i = 0; i < 16; i++) {
    const x = inset + i * (1600 - 2*inset) / 15;
    box(c,x,0,4,edge.y,0,'#ffecbb42');
  }
  box(c,inset,435,1600-2*inset,edge.y-435,0,'#b85443');
  box(c,inset,424,1600-2*inset,16,1,cream);
  box(c,inset,edge.y-18,1600-2*inset,18,0,'#73364a');
  box(c,0,edge.y,1600,900-edge.y,0,'#c6734f');
  for (let i = -10; i <= 10; i++) {
    const x = 800 + i * 95;
    curve(c,'#a95747',4,x,edge.y,800 + i*160,770,800 + i*225,910);
  }
  for (const y of [678,740,838]) box(c,0,y,1600,4,1,'#a95747');
  oval(c,780,795,762,110,'#84374b');
  oval(c,780,786,746,99,'#ee745e',7);
  oval(c,780,785,697,83,'#ffae63');
  oval(c,780,785,664,74,'#e56255');
  // Framed mountain print and a brass reading lamp behind the sofa.
  shift(c,1152,270,.07);
  box(c,-102,-103,204,205,5,cream,9);
  box(c,-80,-80,160,160,1,'#75bcce');
  oval(c,30,-32,25,25,yellow);
  c.beginPath(); c.moveTo(-80,42); c.lineTo(-23,-24); c.lineTo(20,25);
  c.lineTo(53,0); c.lineTo(80,35); c.lineTo(80,80); c.lineTo(-80,80); paint(c,'#2b5465',0);
  c.restore();
  const sofa = project(.76,0,2.77);
  shift(c,sofa.x,sofa.y,0,sofa.scale*1.28);
  box(c,-365,-40,730,60,18,ink);
  box(c,-375,-354,750,320,63,'#187984',10);
  for (let i=-1; i<=1; i++) {
    box(c,225*i-111,-336,222,215,42,'#4ab6ae',7);
    box(c,225*i-110,-156,220,85,21,'#89d6bd',7);
  }
  box(c,-403,-203,806,178,38,'#227e85',9);
  for (const side of [-1,1]) {
    box(c,side*357-50,-255,100,206,36,'#399e9e',8);
    shift(c,side*253,-226,side*.25);
    box(c,-71,-71,142,142,22,side<0 ? yellow : '#ff7761',7);
    c.restore();
  }
  c.restore();
  box(c,1402,345,14,314,7,ink);
  oval(c,1409,656,69,13,ink);
  const glow = c.createRadialGradient(1409,345,15,1409,345,225);
  glow.addColorStop(0,'#fff8b6e0'); glow.addColorStop(1,'#fff4aa00');
  c.fillStyle = glow; c.fillRect(1180,120,450,450);
  c.beginPath(); c.moveTo(1340,222); c.lineTo(1478,222); c.lineTo(1518,353);
  c.lineTo(1300,353); c.closePath(); paint(c,yellow,7);
  oval(c,1409,353,109,13,cream,6);
}

function arm(c: Pen, color: string, x: number, y: number, ex: number, ey: number, hx: number, hy: number) {
  curve(c,ink,48,x,y,ex,ey,hx,hy);
  curve(c,color,34,x,y,ex,ey,hx,hy);
  oval(c,hx,hy,24,21,color,6);
}

/** The players' own photos (M-035's avatars); a face still loading is drawn. */
export type Faces = Partial<Record<Character, CanvasImageSource & { complete?: boolean; naturalWidth?: number }>>;

function friend(c: Pen, face: Faces[Character], key: Character, lean: number, spring: number, solo: boolean, outside: number) {
  const color = COLORS[key];
  for (const side of [-1,1]) {
    const kick = spring * 26;
    curve(c,ink,35,side*36,-84,side*(36+kick),-46,side*(42+kick),-19-kick*.5);
    oval(c,side*(44+kick),-18-kick*.5,34,17,cream,7);
  }
  shift(c,0,-58,lean);
  box(c,-84,-272,168,265,80,color,9);
  curve(c,'#ffffff95',11,-61,-198,-59,-230,-31,-243);
  if (face?.complete && face.naturalWidth) {
    c.save();
    oval(c,0,-196,98,98,color,8);
    c.beginPath(); c.arc(0,-196,94,0,tau); c.clip();
    c.drawImage(face,-111,-302,222,222);
    c.restore();
    c.beginPath(); c.arc(0,-196,98,0,tau); c.strokeStyle = cream; c.lineWidth = 8; c.stroke();
  } else drawnFace(c, key);
  for (const s of [-1,1]) {
    if (solo) arm(c,color,s*71,-96,s*100,-15,-s*34,-64);
    else if (s === outside) arm(c,color,s*73,-116,s*(136+spring*20),-135,s*148,-187-spring*55);
  }
  c.restore();
  c.restore();
}
function drawnFace(c: Pen, key: Character) {
  if (key === 'marica') {
    curve(c,ink,20,-82,-183,-65,-345,82,-183);
    for (const s of [-1,1]) box(c,82*s-15,-213,30,61,14,cream,6);
  }
  if (key === 'rada') {
    box(c,-76,-276,152,60,28,yellow,7);
    box(c,-93,-239,186,23,11,yellow,7);
    box(c,-13,-288,26,52,10,cream,6);
  }
  for (const s of [-1,1]) {
    if (key === 'alex' || key === 'klax') box(c,s*35-31,-198,62,47,14,key === 'alex' ? '#fff7ddad' : ink,7);
    if (key === 'klax') curve(c,cream,5,s*35-10,-169,s*35,-178,s*35+10,-185);
    else curve(c,ink,8,s*35-14,-169,s*35,-191,s*35+14,-169);
    oval(c,s*56,-141,13,7,'#e4496490');
  }
  if (key === 'alex' || key === 'klax') curve(c,ink,7,-4,-181,0,-185,4,-181);
  oval(c,0,-121,22,22,ink);
  oval(c,0,-111,14,8,'#ff7b83');
}

function crying(c: Pen, t: number) {
  const shake = Math.sin(t*23);
  for (const s of [-1,1]) oval(c,s*83,-38,75,36,'#ad2a61',9);
  shift(c,0,-34,shake*.028);
  box(c,-115,-337,230,323,108,'#ff4376',10);
  curve(c,'#ffb8a7',12,-87,-255,-77,-293,-39,-304);
  for (const s of [-1,1]) {
    curve(c,ink,11,s*74,-261,s*43,-254,s*23,-275);
    curve(c,ink,10,s*72,-222,s*45,-201,s*23,-224);
    for (let j=0; j<5; j++) {
      const k = (t*1.8 + j/5) % 1;
      const x = s*(47+140*k), y = -212-92*k+245*k*k;
      oval(c,x,y,9*(1-k*.42),12,'#8deaff',3);
    }
  }
  oval(c,0,-176,30,20+shake*3,ink);
  oval(c,0,-167,17,7,'#f3849b');
  shift(c,0,-74, -.12 + .04*shake);
  box(c,-132,-67,264,151,6,cream,7);
  text(c,ro.bill,26,ink,0,-38);
  box(c,-109,-19,218,3,1,ink);
  text(c,ro.amount,48,'#d41f50',0,20);
  for (let i = 0; i < 32; i++) box(c,-83+i*5,53,1+i%3,15,0,ink);
  c.restore();
  for (const s of [-1,1]) arm(c,'#ff4376',s*102,-144,s*174,-115,s*122,-56-s*15);
  c.restore();
}

function money(c: Pen, t: number) {
  if (t < 1.7) return;
  for (let i = 0; i < 15; i++) {
    const elapsed = t-1.7-i*.106;
    if (elapsed < 0) continue;
    const k = (elapsed % 1.64) / 1.64;
    const dir = i%2 === 0 ? 1 : -1;
    const x = dir*(60+k*(135+i*18));
    const y = -115-(1190+(i%5)*170)*k+900*k*k;
    shift(c,x,y,dir*(k*2.7-.45),.65 + k*.7);
    c.globalAlpha = Math.min(1,(1-k)*6);
    text(c,ro.euro,64,yellow,0,0,10);
    c.restore();
  }
}

function title(c: Pen, t: number) {
  const rise = Math.min(1,t/.48);
  shift(c,787,125-265*(1-rise)**2,-.048,1+.04*Math.sin(rise*Math.PI));
  // M-035: dark glass and a strip of the logo's yellow tape.
  box(c,-470,-83,940,149,58,'#0d1832e6');
  c.strokeStyle = '#ffffff55'; c.lineWidth = 3; c.stroke();
  text(c,ro.win,86,cream,-132,-5);
  shift(c,326,-7,.05);
  c.beginPath(); c.moveTo(-128,-46); c.lineTo(-122,-60); c.lineTo(0,-55); c.lineTo(124,-60); c.lineTo(130,-22);
  c.lineTo(127,24); c.lineTo(130,55); c.lineTo(24,60); c.lineTo(-60,55); c.lineTo(-126,60); c.closePath(); paint(c,'#ffd92e',0);
  text(c,monitor.degrees(ROUND.target),76,'#0b1224',0,3);
  c.restore(); c.restore();
  for (const s of [-1,1]) sparkle(c,785+s*528,125-s*21,30+7*Math.sin(t*7),cream);
}

export function drawVictory(c: Pen, players: readonly Character[], t: number, faces: Faces = {}) {
  const { width, height } = c.canvas;
  const scale = Math.min(width/1600,height/900);
  c.save();
  c.fillStyle = ink; c.fillRect(0,0,width,height);
  c.translate((width-1600*scale)/2,(height-900*scale)/2);
  c.scale(scale,scale);
  c.lineCap = c.lineJoin = 'round';
  camera.position.set(4.38-.16*Math.min(1,t/7),.94,2.2);
  camera.lookAt(0,.94,2.2);
  camera.updateMatrixWorld();
  livingRoom(c);
  const jump = Math.max(0,t-.65);
  const group = Math.min(1,t/.72);
  const lineup: {x:number; y:number; scale:number}[] = [];
  for (const [i,key] of players.entries()) {
    const offset = i-(players.length-1)/2;
    const phase = Math.max(0,jump-i*.026) % 1;
    const air = Math.max(0,1-((phase-.4)/.4)**2);
    const z = 2.91-offset*(.435+.16*(1-group)**2);
    const x = 1.94-Math.abs(offset)*.033;
    const foot = project(x,0,z);
    const at = project(x,air*.285,z);
    oval(c,foot.x,foot.y,foot.scale*(98-air*23),16,'#67173b64');
    shift(c,at.x,at.y,0,at.scale);
    lineup.push(at);
    friend(c,faces[key],key,-offset*.075 + Math.sin(jump*tau)*.03,air,players.length===1,
      i === 0 ? -1 : i === players.length-1 ? 1 : 0);
  }
  for (let i=1; i<lineup.length; i++) {
    const a = lineup[i-1], b = lineup[i];
    const mid = (a.x+b.x)/2;
    const hug = Math.min(1,group*1.3);
    const y = (a.y+b.y)/2;
    arm(c,COLORS[players[i-1]],a.x+57,a.y-145,mid+4,y-87,mid+66*hug,y-110);
    arm(c,COLORS[players[i]],b.x-57,b.y-126,mid+2,y-54,mid-62*hug,y-90);
  }
  const boss = project(1.95,0,1.14);
  oval(c,boss.x,boss.y,182,23,'#67173b64');
  shift(c,boss.x,boss.y,0,boss.scale);
  crying(c,t); money(c,t);
  c.restore();
  for (let i=0; i<62; i++) {
    const x = (i*283)%1600 + 34*Math.sin(i+t*2);
    const y = (i*123+t*(115+i%5*31))%1020-90;
    shift(c,x,y,i+t*4);
    box(c,-5,-11,10,22,2,palette[i%palette.length]);
    c.restore();
  }
  title(c,t);
  text(c,ro.skip,23,cream,800,863,6);
  c.restore();
}
