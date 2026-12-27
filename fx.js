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
  for (let i = 0; i < N; i++) if (Math.abs(i * COL - x) < 40 && y > H - snow[i] - 30) snow[i] *= 0.6;
});
ipcRenderer.on('cmd', (e, k) => {
  if (k === 'man') men.push({ x: mx > 0 && mx < W - 290 ? mx : rnd(60, W - 320), s: rnd(.8, 1.3), hp: 1 });
  else if (k === 'clear') { for (const i in on) on[i] = false; parts = []; men = []; scars = []; snow.fill(0); lava.fill(0); water = 0; }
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
function snowman(m) {
  const y = H - Math.max(snow[m.x / COL | 0] || 0, water * .7) * .7;
  g.save(); g.translate(m.x, y); g.scale(m.s, m.s);
  circle(0, -24, 28, '#f4f8ff'); circle(0, -64, 20, '#fff'); circle(0, -94, 15, '#fff');
  circle(-5, -98, 2, '#222'); circle(5, -98, 2, '#222');
  g.fillStyle = '#f80'; g.beginPath(); g.moveTo(0, -94); g.lineTo(18, -90); g.lineTo(0, -88); g.fill();
  g.fillStyle = '#d33'; g.fillRect(-16, -83, 32, 7); g.fillRect(8, -80, 8, 20);
  g.fillStyle = '#222'; g.fillRect(-17, -109, 34, 4); g.fillRect(-10, -126, 20, 18);
  for (const d of [-70, -56, -30]) circle(0, d, 3, '#333');
  g.restore();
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
  if (water > 0) {
    g.fillStyle = 'rgba(40,120,220,.45)'; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, H - water + Math.sin(x / 60 + t / 15) * 6);
    g.lineTo(W, H); g.fill();
    for (let i = 0; i < N; i++) snow[i] *= .995;
  }
  requestAnimationFrame(frame);
}
frame();
