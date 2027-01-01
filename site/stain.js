// The mark a litre of water leaves when it dries. One speck is 0.1 mg of calcium, magnesium, potassium or sodium.
export const SPECK = 0.1;
const INK = { ca: [246, 241, 228], mg: [186, 214, 222], k: [236, 196, 158], na: [214, 219, 232] };
export function random(seed) { let a = 2166136261; for (const c of seed) a = Math.imul(a ^ c.charCodeAt(0), 16777619); return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const layer = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);

/** water: {ca:[lo,hi], mg, k, na}. Returns draw(t): t = 0 is wet, 1 is dry. */
export function stain(canvas, water, seed, size) {
  const S = size || canvas.clientWidth || 180, dpr = Math.min(3, window.devicePixelRatio || 1), W = Math.round(S * dpr), r = random(seed);
  canvas.width = canvas.height = W; const g = canvas.getContext('2d'), R = W * .405, u = W / 380, gauss = () => (r() + r() + r() + r() - 2) * .86;
  const waves = [2, 3, 4, 5, 7].map((k, i) => [k, (.052 - i * .008) * (r() - .3), r() * 6.28]), rim = a => waves.reduce((s, [k, m, p]) => s + m * Math.sin(k * a + p), 1);
  const at = (a, f) => [W / 2 + Math.cos(a) * R * rim(a) * f, W / 2 + Math.sin(a) * R * rim(a) * f];
  const path = (c, f) => { c.beginPath(); for (let i = 0; i <= 120; i++) c.lineTo(...at(i / 120 * Math.PI * 2, f)); c.closePath(); };
  // Which places on the rim caught more: the same uneven rim for every mineral.
  const heavy = [r() * 6.28, r() * 6.28, r() * 6.28], around = () => { for (;;) { const a = r() * 6.283, p = .55 + .2 * Math.sin(a + heavy[0]) + .16 * Math.sin(2 * a + heavy[1]) + .12 * Math.sin(5 * a + heavy[2]); if (r() < p) return a; } };
  const rings = [layer(W, W), layer(W, W), layer(W, W)], low = Object.values(water).reduce((s, v) => s + v[0], 0);
  const thick = a => .5 + .3 * Math.sin(a + heavy[0]) + .2 * Math.sin(2 * a + heavy[1]) + .25 * Math.sin(5 * a + heavy[2]);
  rings.forEach(([, c], i) => { // the milky film under the specks: broken, thicker where the rim caught more
    const f = [.985, .9, .8][i], power = Math.min(.55, low / 95) * [1, .42, .2][i]; c.filter = `blur(${[1.5, 2.6, 5][i] * u}px)`;
    for (let k = 0; k < 90; k++) { const a = r() * 6.283, long = .06 + r() * .3, far = f - Math.abs(gauss()) * [.018, .04, .1][i]; c.strokeStyle = `rgba(238,234,222,${Math.max(0, power * thick(a) * (.3 + r() * .7))})`; c.lineWidth = (.8 + r() * [3.4, 4, 9][i]) * u; c.beginPath(); for (let q = 0; q <= 6; q++) c.lineTo(...at(a + long * q / 6, far + Math.sin(q + k) * .003)); c.stroke(); }
    c.filter = 'none';
  });
  const clumps = Array.from({ length: 9 }, () => [r() * 6.283, Math.sqrt(r()) * .78]); let count = 0;
  for (const [m, [lo, hi]] of Object.entries(water)) for (let i = 0, n = Math.round(hi / SPECK), sure = Math.round(lo / SPECK); i < n; i++) {
    const where = r(); let ring = 0, a = around(), f = .985 - Math.abs(gauss()) * .05;
    if (where > .84) { ring = 2; if (r() < .6) { const [ca, cf] = clumps[Math.floor(r() * 9)]; a = ca + gauss() * .5; f = Math.min(.86, Math.abs(cf + gauss() * .1)); } else f = Math.sqrt(r()) * .86; } else if (where > .64) { ring = 1; f = .905 - Math.abs(gauss()) * .055; }
    const c = rings[ring][1], [x, y] = at(a, f), z = (.66 + r() * r() * 1.7) * u * 1.7, ink = INK[m], solid = i < sure; count++;
    c.fillStyle = `rgba(${ink},${solid ? .66 + r() * .34 : .26})`; c.beginPath(); const turn = r() * 6.28, sides = 4 + Math.floor(r() * 3);
    for (let k = 0; k < sides; k++) c.lineTo(x + Math.cos(turn + k / sides * 6.283) * z * (.7 + r() * .5), y + Math.sin(turn + k / sides * 6.283) * z * (.7 + r() * .5)); c.fill();
  }
  const [wet, w] = layer(W, W); path(w, 1); w.save(); w.clip(); w.fillStyle = 'rgba(5,11,13,.5)'; w.fillRect(0, 0, W, W);
  const depth = w.createRadialGradient(W * .5, W * .52, R * .2, W * .5, W * .5, R * 1.05); depth.addColorStop(0, 'rgba(120,160,168,.10)'); depth.addColorStop(.8, 'rgba(0,0,0,.05)'); depth.addColorStop(1, 'rgba(0,0,0,.42)'); w.fillStyle = depth; w.fillRect(0, 0, W, W);
  w.filter = `blur(${2.2 * u}px)`; w.fillStyle = 'rgba(232,240,240,.5)'; // the window in the water
  for (const [px, py] of [[.30, .27], [.415, .245], [.315, .385], [.43, .36]]) { w.beginPath(); w.moveTo(W * px, W * py); w.lineTo(W * (px + .095), W * (py - .02)); w.lineTo(W * (px + .108), W * (py + .08)); w.lineTo(W * (px + .013), W * (py + .1)); w.fill(); }
  w.filter = `blur(${5 * u}px)`; w.lineWidth = 9 * u; w.strokeStyle = 'rgba(214,232,234,.42)'; w.beginPath(); for (let i = 0; i <= 40; i++) w.lineTo(...at(.35 + i / 40 * 1.5, .93)); w.stroke(); w.restore();
  w.lineWidth = 1.6 * u; const edge = w.createLinearGradient(0, 0, W, W); edge.addColorStop(0, 'rgba(255,255,255,.5)'); edge.addColorStop(.45, 'rgba(255,255,255,.06)'); edge.addColorStop(1, 'rgba(255,255,255,.34)'); w.strokeStyle = edge; path(w, 1); w.stroke();
  const draw = t => {
    g.clearRect(0, 0, W, W); const damp = 1 - ease((t - .72) / .28);
    if (damp > 0) { g.globalAlpha = damp * .32; g.fillStyle = '#050b0d'; g.filter = `blur(${6 * u}px)`; path(g, .99); g.fill(); g.filter = 'none'; }
    [[.12, .55], [.42, .75], [.6, .97]].forEach(([a, b], i) => { g.globalAlpha = ease((t - a) / (b - a)); g.drawImage(rings[i][0], 0, 0); });
    const f = 1 - ease((t - .4) / .5); if (f > .02) { g.save(); g.globalAlpha = Math.min(1, f * 1.4) * (1 - ease((t - .1) / .85) * .45); g.translate(W / 2, W / 2); g.scale(f, f); g.drawImage(wet, -W / 2, -W / 2); g.restore(); }
    g.globalAlpha = 1;
  };
  draw.count = count; draw.path = path; return draw;
}

export function dry(draw, ms = 3600, each) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(1); each?.(1); return () => {}; }
  let id, start; const step = now => { start ??= now; const t = Math.min(1, (now - start) / ms); draw(t); each?.(t); if (t < 1) id = requestAnimationFrame(step); }; draw(0); id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
}
