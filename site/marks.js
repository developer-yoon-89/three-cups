// Draws every canvas.mark when it comes near the screen, and keeps what the person chose.
import { korean } from './judge.js';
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
  for (const b of root.querySelectorAll('button.copy')) b.onclick = async () => { const text = b.parentNode.querySelector('p').textContent, told = b.parentNode.querySelector('[role=status]'); try { await navigator.clipboard.writeText(text); told.textContent = '복사했습니다. 쇼핑몰의 판매자 문의에 붙여 넣으세요.'; } catch { told.textContent = '복사하지 못했습니다. 위 글을 길게 눌러 복사하세요.'; } };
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

// A page can stay open in a kitchen for days. Ask once whether a newer week is out, and say so when the asking is slow or fails.
const { week, root } = document.documentElement.dataset, kept = week && `지금 보이는 것은 ${korean(week)} 주 기록입니다.`, line = $('fresh');
const tell = (text, button, act) => { line.textContent = text; if (button) { const b = document.createElement('button'); b.className = 'plain'; b.textContent = button; b.onclick = act; line.append(' ', b); } };
export async function check(limit = 8000) {
  const stop = new AbortController(), slow = setTimeout(() => tell(`${line.dataset.slow} ${kept}`), 2500), end = setTimeout(() => stop.abort(), limit);
  try {
    const r = await fetch(root + 'week.json', { cache: 'no-store', signal: stop.signal }); if (!r.ok) throw new Error(r.status); const now = (await r.json()).week;
    if (now > week) tell('새로 잰 주의 기록이 올라왔습니다.', '새로 고침', () => location.reload()); else if (Date.now() - Date.parse(week) > 21 * 864e5) tell(`GenRank.com의 새 기록을 3주 넘게 받지 못했습니다. ${kept} 수돗물과 생수 값은 그대로 맞습니다.`); else tell('');
  } catch { tell(`${navigator.onLine ? line.dataset.fail : line.dataset.off} ${kept}`, '다시 확인', () => { tell('확인하고 있습니다.'); check(); }); }
  finally { clearTimeout(slow); clearTimeout(end); }
}
if (week) check();
