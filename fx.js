const { ipcRenderer } = require('electron');
const c = document.getElementById('c'), g = c.getContext('2d');
let W, H, N, snow, lava;
const COL = 6, on = {};
let parts = [], men = [], scars = [], water = 0, mx = -999, my = -999, t = 0;
const rnd = (a, b) => a + Math.random() * (b - a);
function resize() { W = c.width = innerWidth; H = c.height = innerHeight; N = Math.ceil(W / COL); snow = new Float32Array(N); lava = new Float32Array(N); }
onresize = resize; resize();
ipcRenderer.on('mouse', (e, x, y) => {
  mx = x; my = y;
});
ipcRenderer.on('icons', (e, list) => {
  const auto = list.map(([x, y]) => ({ x: x + 24, y: y + 4, h: 0, auto: true }));
  for (const l of auto) { const old = ledges.find(o => o.auto && Math.abs(o.x - l.x) < 4 && Math.abs(o.y - l.y) < 4); if (old) l.h = old.h; }
  ledges = ledges.filter(l => !l.auto).concat(auto);
});
ipcRenderer.on('cmd', (e, k) => {
  if (k === 'man') addMan(mx > 0 && mx < W - 290 ? mx : rnd(60, W - 320));
  else if (k === 'build') { building = !building; hold = 0; }
  else if (k === 'plow') plow = { x: -80 };
  else if (k === 'war') startWar();
  else if (k === 'ledge') ledges.push({ x: mx, y: my - 20, h: 0 });
  else if (k === 'clear') { for (const i in on) on[i] = false; parts = []; men = []; scars = []; snow.fill(0); lava.fill(0); water = 0; balls = []; ledges.forEach(l => l.h = 0); ledges = ledges.filter(l => l.auto); drag = null; building = false; war = 0; plow = null; }
  else on[k] = !on[k];
});
function add(type, o) { parts.push({ type, x: rnd(-50, W + 50), y: -20, vx: 0, vy: 1, r: 3, a: rnd(0, 6), life: 1, ...o }); }
function spawn() {
  if (on.snow) for (let i = 0; i < 3; i++) add('snow', { vy: rnd(.7, 2), r: rnd(1.5, 4) });
  if (on.rain) for (let i = 0; i < 9; i++) add('rain', { vy: rnd(13, 18), vx: -2 });
  if (on.meteor && Math.random() < .03) add('meteor', { x: rnd(0, W * 1.3), vx: rnd(-9, -4), vy: rnd(8, 12), r: rnd(7, 16) });
  if (on.lava) for (let i = 0; i < 2; i++) add('lava', { vy: rnd(2, 5), r: rnd(3, 8) });
  if (on.sakura && Math.random() < .25) add('sakura', { vy: rnd(.8, 1.6), r: rnd(6, 10) });
  if (on.leaf && Math.random() < .18) add('leaf', { vy: rnd(1, 2), r: rnd(8, 13), col: ['#d9822b', '#b5451f', '#e0b32e', '#5f9e3a'][Math.random() * 4 | 0] });
}
const circle = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, Math.max(r, 0), 0, 7); g.fill(); };
function pile(arr, x, amt, max) {
  const i = x / COL | 0;
  for (let d = -3; d <= 3; d++) if (i + d >= 0 && i + d < N) arr[i + d] = Math.min(max, arr[i + d] + amt * (1 - Math.abs(d) / 4));
}
function impact(p) {
  scars.push({ x: p.x, r: p.r * 3, life: 900 });
  for (let i = 0; i < 30; i++) add('spark', { x: p.x, y: H - 5, vx: rnd(-6, 6), vy: rnd(-11, -2), r: rnd(1, 4) });
  for (const m of men) if (Math.abs(m.x - p.x) < 90) m.hp = 0;
  for (let i = 0; i < N; i++) if (Math.abs(i * COL - p.x) < p.r * 5) snow[i] *= .2;
}
function move(p) {
  p.x += p.vx; p.y += p.vy; p.a += .04;
  const i = Math.max(0, Math.min(N - 1, p.x / COL | 0));
  const ground = H - Math.max(snow[i], lava[i], water);
  if (p.type === 'snow') {
    p.x += Math.sin(p.a) * .6;
    for (const l of ledges) if (Math.abs(p.x - l.x) < 26 && p.y >= l.y - l.h && p.y - p.vy < l.y - l.h + 2) { l.h = Math.min(18, l.h + p.r * .25); return false; }
    circle(p.x, p.y, p.r, '#fff');
    if (p.y >= ground) { if (!water && !lava[i]) pile(snow, p.x, p.r * .12, 110); return false; }
  } else if (p.type === 'rain') {
    g.strokeStyle = '#7fb8ffcc'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx, p.y - 14); g.stroke();
    if (p.y >= ground) { snow[i] *= .97; lava[i] *= .98; return false; }
  } else if (p.type === 'meteor') {
    for (let k = 8; k >= 0; k--) circle(p.x - p.vx * k, p.y - p.vy * k, p.r * (1 - k / 11), k ? `rgba(255,${160 - k * 15},0,${.7 - k * .07})` : '#4a2a20');
    if (p.y >= H - 8) { impact(p); return false; }
  } else if (p.type === 'lava') {
    circle(p.x, p.y, p.r, '#ff5a00'); circle(p.x, p.y, p.r * .5, '#ffd000');
    if (p.y >= ground) { pile(lava, p.x, p.r * .15, 90); snow[i] *= .8; return false; }
  } else if (p.type === 'spark') {
    p.vy += .35; p.life -= .02; circle(p.x, p.y, p.r, `rgba(255,${180 * p.life | 0},0,${p.life})`);
    return p.life > 0;
  } else {
    if (p.y < H - 6 - snow[i] - water) p.x += Math.sin(p.a) * 1.6;
    else { p.y = H - 6 - snow[i] - water + Math.sin(p.a) * 2; p.vy = 0; p.life -= .003; }
    g.save(); g.translate(p.x, p.y); g.rotate(Math.sin(p.a) * 2); g.globalAlpha = Math.max(p.life, 0);
    g.fillStyle = p.type === 'sakura' ? '#ffb7d0' : p.col;
    g.beginPath(); g.moveTo(-p.r, 0);
    g.quadraticCurveTo(0, -p.r, p.r, p.type === 'sakura' ? -2 : 0);
    if (p.type === 'sakura') g.lineTo(p.r * .6, 0), g.lineTo(p.r, 2);
    g.quadraticCurveTo(0, p.r, -p.r, 0); g.fill(); g.restore();
    return p.life > 0;
  }
  return p.y < H + 30;
}
let balls = [], ledges = [], building = false, hold = 0, plow = null, war = 0, shots = [], nextWar = 0, kind = 0;
const TYPES = {
  uykucu: ['Zzz... beş dakika daha...', 'Yastığımı kim aldı?', 'Uyandırmayın beni.'],
  tatilci: ['Güneş kremi getiren var mı?', 'Tatil gibisi yok!', 'Burası da çok soğukmuş.'],
  cayci: ['Bir çay daha koy!', 'Tavşan kanı olmuş.', 'Çaysız sohbet olmaz.'],
  normal: ['Merhaba komşu!', 'Ne güzel kar yağıyor.', 'Hava da serinledi.'],
  yazilimci: ['Bende çalışıyordu!', 'Bir bug daha...', 'Commit atmadan erimem.']
};
const NAMES = Object.keys(TYPES);
function addMan(x) { men.push({ x, s: 1, hp: 1, type: NAMES[kind++ % NAMES.length], say: '', sayT: 0, off: rnd(0, 6) }); }
const groundAt = x => H - (snow[Math.max(0, Math.min(N - 1, x / COL | 0))] || 0) * .7;
const box = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
const line = (x1, y1, x2, y2, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
const text = (s, x, y, col, size) => { g.font = size + 'px system-ui'; g.textAlign = 'center'; g.fillStyle = col; g.fillText(s, x, y); };

let drag = null, hovering = false;
const setHover = h => { if (h !== hovering) { hovering = h; ipcRenderer.send('hover', h); } };
const manAt = (x, y) => men.find(m => Math.abs(m.x - x) < 36 * m.s && y < groundAt(m.x) + 5 && y > groundAt(m.x) - 125 * m.s);
const ballAt = (x, y) => balls.find(b => b.length === 1 && Math.hypot(x - b[0].x, y - (groundAt(b[0].x) - b[0].r)) < b[0].r + 4);
const snowAt = (x, y) => snow[x / COL | 0] > 4 && y > H - snow[x / COL | 0] - 8;

onmousedown = e => {
  if (e.button !== 0) return;
  const x = e.clientX, y = e.clientY, m = manAt(x, y), b = ballAt(x, y);
  if (m) drag = { man: m, dx: m.x - x };
  else if (b) { balls.splice(balls.indexOf(b), 1); drag = { ball: b[0] }; }
  else if (snowAt(x, y)) drag = { ball: { x, r: 7 } };
};
onmouseup = () => {
  if (!drag) return;
  const q = drag.ball; drag = null;
  if (!q) return;
  const base = balls.find(b => Math.abs(b[0].x - q.x) < b[0].r && q.r < b[b.length - 1].r);
  if (!base) return void balls.push([q]);
  base.push({ x: base[0].x, r: q.r });
  if (base.length === 3) { balls.splice(balls.indexOf(base), 1); addMan(base[0].x); men[men.length - 1].s = Math.max(.7, Math.min(1.5, base[0].r / 28)); }
};
function dragging() {
  setHover(!!(drag || manAt(mx, my) || ballAt(mx, my) || snowAt(mx, my)));
  if (!drag) return;
  const x = Math.max(20, Math.min(W - 20, mx));
  if (drag.man) { drag.man.x = Math.max(20, Math.min(W - 20, mx + drag.dx)); return; }
  const q = drag.ball, moved = Math.abs(x - q.x);
  if (moved > 1) {
    const i = x / COL | 0;
    if (snow[i] > 1) { q.r = Math.min(45, q.r + moved * .06); for (let d = -2; d <= 2; d++) if (i + d >= 0 && i + d < N) snow[i + d] *= .85; }
    q.x = x;
  }
  circle(q.x, groundAt(q.x) - q.r, q.r, '#fff');
}

function snowman(m) {
  const T = t / 20 + m.off, wave = Math.sin(T) * 6, k = m.type;
  g.save(); g.translate(m.x, groundAt(m.x)); g.scale(m.s, m.s); g.rotate(Math.sin(T / 2) * (k === 'uykucu' ? .1 : .04));
  circle(0, -24, 28, '#eef4ff'); circle(0, -62, 21, '#fff');
  if (k === 'uykucu') { g.fillStyle = '#2450c8'; g.beginPath(); g.moveTo(-22, -68); g.lineTo(22, -68); g.lineTo(34, 0); g.lineTo(-34, 0); g.fill(); }
  if (k === 'tatilci') { box(-19, -76, 38, 30, '#23b5a8'); for (const d of [-10, 2, 12]) circle(d, -62 + d / 3, 3, '#fff'); }
  if (k === 'cayci') { box(-20, -77, 13, 34, '#c5352c'); box(7, -77, 13, 34, '#c5352c'); }
  line(-18, -65, -38, -72 - (k === 'normal' ? wave * 2 : 0), '#6b4226', 4);
  const hx = 36, hy = -68 + (k === 'cayci' || k === 'tatilci' ? wave : 0);
  line(18, -65, hx, hy, '#6b4226', 4);
  circle(0, -94 + Math.sin(T) * 1.5, 16, '#fff');
  if (k === 'uykucu') { line(-9, -96, -3, -96, '#222', 2); line(3, -96, 9, -96, '#222', 2); text('z Z', 26, -112 - (t % 60) / 4, '#7fb8ff', 14); }
  else { circle(-6, -97, 2.2, '#222'); circle(6, -97, 2.2, '#222'); }
  g.fillStyle = '#f80'; g.beginPath(); g.moveTo(0, -93); g.lineTo(17, -89); g.lineTo(0, -87); g.fill();
  if (k === 'uykucu') { g.fillStyle = '#7b4bc4'; g.beginPath(); g.moveTo(-15, -105); g.lineTo(15, -105); g.lineTo(24 + wave / 2, -135); g.fill(); circle(24 + wave / 2, -135, 5, '#fff'); }
  if (k === 'tatilci') { box(-24, -110, 48, 5, '#e8c15a'); box(-13, -122, 26, 13, '#e8c15a'); box(-12, -100, 10, 6, '#222'); box(2, -100, 10, 6, '#222'); box(hx - 6, hy - 14, 11, 16, '#ffa028'); line(hx, hy - 14, hx + 7, hy - 24, '#e33', 2); }
  if (k === 'cayci') { box(-17, -112, 34, 8, '#7a5230'); box(4, -106, 18, 4, '#7a5230'); line(-8, -86, 8, -86, '#543', 4); g.fillStyle = '#b3240f'; g.beginPath(); g.moveTo(hx - 6, hy - 16); g.lineTo(hx + 6, hy - 16); g.lineTo(hx + 2, hy - 8); g.lineTo(hx + 6, hy); g.lineTo(hx - 6, hy); g.lineTo(hx - 2, hy - 8); g.fill(); }
  if (k === 'normal') { box(-14, -116, 28, 12, '#2d74d6'); circle(0, -119, 6, '#fff'); box(-17, -80, 34, 8, '#f2b705'); box(8, -76, 8, 22, '#f2b705'); }
  if (k === 'yazilimci') { g.strokeStyle = '#333'; g.lineWidth = 3; g.beginPath(); g.arc(0, -96, 19, Math.PI, 0); g.stroke(); box(-23, -100, 7, 13, '#333'); box(16, -100, 7, 13, '#333');
    g.strokeStyle = '#2e9e6b'; g.lineWidth = 2; g.strokeRect(-12, -101, 11, 8); g.strokeRect(1, -101, 11, 8); box(-20, -52 + (t % 10 < 5), 40, 22, '#555'); text('</>', 0, -37, '#6f6', 11); }
  g.restore();
  if (m.sayT > 0) m.sayT--; else if (Math.random() < .002) { m.say = TYPES[k][Math.random() * 3 | 0]; m.sayT = 240; }
  if (m.sayT > 0) { const y = groundAt(m.x) - 150 * m.s; g.font = '13px system-ui'; const w = g.measureText(m.say).width + 16; box(m.x - w / 2, y - 16, w, 23, '#fffe'); text(m.say, m.x, y, '#222', 13); }
}

function startWar() {
  if (war || men.length < 5) return;
  war = 600; for (const m of men) { m.say = 'SAVAŞ!'; m.sayT = 120; }
}

function extras() {
  dragging();
  for (const l of ledges) if (l.h > 1) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(l.x, l.y, 28, l.h, 0, Math.PI, 0); g.fill(); }
  for (const b of balls) { let y = groundAt(b[0].x); for (const q of b) { circle(q.x, y - q.r, q.r, '#fff'); y -= q.r * 1.7; } }
  // 5 veya daha fazla kardan adam varsa 3 dakikada bir savaş
  if (men.length < 5) { nextWar = 0; war = 0; shots = []; }
  else if (!nextWar) nextWar = Date.now() + 180000;
  else if (Date.now() >= nextWar && !war) startWar();
  if (war) {
    if (war % 12 === 0) { const a = men[Math.random() * men.length | 0], b = men[Math.random() * men.length | 0]; if (a !== b) shots.push({ a: a.x, b: b.x, p: 0 }); }
    if (--war === 0) {
      for (let i = 0; i < 2; i++) { const m = men.splice(Math.random() * men.length | 0, 1)[0]; pile(snow, m.x, 60, 110); }
      shots = []; nextWar = Date.now() + 180000;
    }
  }
  shots = shots.filter(s => { s.p += .025; circle(s.a + (s.b - s.a) * s.p, H - 80 - Math.sin(s.p * Math.PI) * 120, 6, '#fff'); return s.p < 1; });
  if (plow) {
    const x = plow.x += 4, y = groundAt(x + 70);
    for (let i = 0; i < N; i++) if (i * COL < x + 62) snow[i] = 0;
    men = men.filter(m => m.x > x + 62); balls = balls.filter(b => b[0].x > x + 62); if (drag) drag = null;
    box(x - 40, y - 42, 70, 30, '#f5a623'); box(x - 20, y - 66, 34, 26, '#f5a623'); box(x - 14, y - 60, 22, 16, '#9fd8ff');
    circle(x - 24, y - 10, 12, '#222'); circle(x + 16, y - 10, 12, '#222');
    g.fillStyle = '#c33'; g.beginPath(); g.moveTo(x + 40, y - 44); g.lineTo(x + 66, y); g.lineTo(x + 40, y); g.fill(); line(x + 30, y - 24, x + 48, y - 22, '#555', 5);
    if (x > W + 60) plow = null;
  }
}

function layer(arr, col) {
  g.fillStyle = col; g.beginPath(); g.moveTo(0, H);
  for (let i = 0; i < N; i++) g.lineTo(i * COL, H - arr[i]);
  g.lineTo(W, H); g.fill();
}
function frame() {
  t++; g.clearRect(0, 0, W, H); spawn();
  if (on.meteor) { g.fillStyle = 'rgba(90,20,0,.18)'; g.fillRect(0, 0, W, H); }
  water = on.rain ? Math.min(H * .4, water + .12) : Math.max(0, water - .6);
  men = men.filter(m => { if (on.lava && (lava[m.x / COL | 0] > 15)) m.hp -= .01; snowman(m); return m.hp > 0; });
  scars = scars.filter(s => {
    g.fillStyle = '#1a1210dd'; g.beginPath(); g.ellipse(s.x, H, s.r, s.r * .35, 0, 0, 7); g.fill();
    for (let k = -2; k <= 2; k++) circle(s.x + k * s.r / 3, H - 10 - Math.random() * 14, 5 + Math.random() * 5, k % 2 ? '#ffb000cc' : '#ff4500cc');
    if (t % 8 === 0) add('spark', { x: s.x, y: H - 20, vy: -7, vx: rnd(-1, 1), r: 3 });
    return --s.life > 0;
  });
  // move() içinde yeni kıvılcım eklenebildiği için önce listeyi ayırıyoruz
  const cur = parts; parts = [];
  const kept = cur.filter(move); parts = kept.concat(parts).slice(-2500);
  layer(snow, '#f7faffee'); layer(lava, '#ff4d00dd');
  if (!on.lava) for (let i = 0; i < N; i++) lava[i] = Math.max(0, lava[i] - .15);
  extras();
  if (water > 0) {
    g.fillStyle = 'rgba(40,120,220,.45)'; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, H - water + Math.sin(x / 60 + t / 15) * 6);
    g.lineTo(W, H); g.fill();
    for (let i = 0; i < N; i++) snow[i] *= .995;
  }
  requestAnimationFrame(frame);
}
frame();
