// Draws every canvas.mark when it comes near the screen, and keeps what the person chose.
import { stain, dry } from './stain.js';

const playing = new WeakMap(), watch = 'IntersectionObserver' in window ? new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { watch.unobserve(e.target); show(e.target); } }), { rootMargin: '120px' }) : null;
const big = canvas => !canvas.matches('.tiny, .small');

export function show(canvas, water, seed) {
  if (water) { canvas.dataset.water = JSON.stringify(water); canvas.dataset.seed = seed; }
  canvas.classList.add('on'); playing.get(canvas)?.(); const draw = stain(canvas, JSON.parse(canvas.dataset.water), canvas.dataset.seed);
  if (big(canvas)) playing.set(canvas, dry(draw, 4200)); else draw(1);
}
export function marks(root = document) {
  for (const c of root.querySelectorAll('canvas.mark')) watch ? watch.observe(c) : show(c);
  for (const b of root.querySelectorAll('button.wet')) b.onclick = () => show(b.querySelector('canvas'));
}

export const data = JSON.parse(document.getElementById('data')?.textContent || 'null');
export const $ = id => document.getElementById(id);
export const keep = { // private windows refuse storage; the page works without it
  get(k) { try { return JSON.parse(localStorage.getItem('cups.' + k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem('cups.' + k, JSON.stringify(v)); } catch { /* nothing to keep */ } },
};

/** A select inside a sentence is as wide as its words, not as its longest option. */
export function fit(select) {
  if (CSS.supports('field-sizing', 'content')) return;
  const c = fit.c ??= document.createElement('canvas').getContext('2d'), s = getComputedStyle(select);
  c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; select.style.width = Math.ceil(c.measureText(select.selectedOptions[0].text).width + parseFloat(s.fontSize) * .7) + 'px';
}

let sized; addEventListener('resize', () => { clearTimeout(sized); sized = setTimeout(() => { document.querySelectorAll('select').forEach(fit); }, 200); });
document.fonts?.ready.then(() => document.querySelectorAll('select').forEach(fit));

const age = data ? (Date.now() - Date.parse(data.week)) / 864e5 : 0;
if (age > 21) $('fresh').textContent = `AI 답은 ${data.week} 주 기록입니다. 그 뒤 기록을 아직 받지 못했습니다. 수돗물과 생수 값에는 영향이 없습니다.`;
