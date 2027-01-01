import { $, data, fit, keep, marks, show } from './marks.js';
import { josa, span, versus } from './judge.js';

const gu = $('gu'), water = $('water'), mg = (id, pair) => { $(id).innerHTML = `${span(pair)}<small>mg</small>`; };

function ownTap() {
  const own = {}; let sum = 0;
  for (const i of document.querySelectorAll('#own input')) { const v = Math.max(0, +i.value || 0); own[i.dataset.k] = [v, v]; sum += v; }
  return { id: 'own', name: '우리 동네', water: own, sum: Math.round(sum * 10) / 10 };
}
const chosen = () => {
  const [id, n] = water.value.split(':'), b = data.bottles.find(x => x.id === id), s = b.src[n];
  return { tap: gu.value === 'own' ? ownTap() : data.gu.find(g => g.id === gu.value), b, s, name: (s.town ? s.town + ' ' : '') + b.name };
};

function say(tap, name, sum) {
  if (!tap.sum) return '수돗물 값을 적으면 견줘 드립니다. 값을 몰라도 눈 감고 가리기는 할 수 있습니다.';
  const how = versus(tap.sum, sum);
  if (how === 'less') { const all = tap.id !== 'own' && data.gu.every(g => g.sum > sum[1]); return `${josa(name, '은/는')} 라벨에 적힌 가장 큰 값을 더해도 ${all ? '서울 25개 구 어느' : tap.name} 수돗물보다 적습니다.`; }
  if (how === 'more') return `${josa(name, '은/는')} 라벨에 적힌 가장 작은 값을 더해도 ${tap.name} 수돗물보다 많습니다.`;
  return `${josa(name, '은/는')} 병에 따라 ${tap.name} 수돗물보다 많기도 하고 적기도 합니다.`;
}

/** The tap water stands in the row where its own mark belongs: every water before it holds less for certain. */
function place(tap, first) {
  const row = $('tap-row'); if (!row) return;
  const others = [...row.parentNode.children].filter(li => li !== row), next = others.find(li => +li.dataset.hi >= tap.sum), ahead = next ? others.indexOf(next) : others.length, link = row.querySelector('a'), canvas = row.querySelector('canvas');
  row.parentNode.insertBefore(row, next || null); row.querySelector('b').textContent = `${tap.name} 수돗물`; row.querySelector('small').firstChild.textContent = `${tap.sum.toFixed(1)}mg`; if (tap.id === 'own') link.removeAttribute('href'); else link.href = `gu/${tap.id}/`;
  $('ahead').textContent = !tap.sum ? '위에서 수돗물 값을 적으면 자리를 찾아 드립니다.' : ahead ? `${tap.name} 수돗물 앞에 ${ahead}가지가 놓입니다.` : `${tap.name} 수돗물이 맨 앞에 놓입니다.`;
  if (first) { canvas.dataset.water = JSON.stringify(tap.water); canvas.dataset.seed = 'gu:' + tap.id; } else show(canvas, tap.water, 'gu:' + tap.id);
}

function update(first) {
  const { tap, b, s, name } = chosen(), [left, right] = document.querySelectorAll('.hero canvas'), same = first && gu.value === 'gangnam' && water.value === 'samdasoo:0';
  $('own').hidden = tap.id !== 'own'; $('tap-name').textContent = `${tap.name} 수돗물`; $('water-name').textContent = name; mg('tap-mg', [tap.sum, tap.sum]); mg('water-mg', s.sum);
  if (!same) { show(left, tap.water, 'gu:' + tap.id); show(right, s.water, water.value); left.setAttribute('aria-label', `${tap.name} 수돗물이 마른 자국`); right.setAttribute('aria-label', `${josa(name, '이/가')} 마른 자국`); }
  $('verdict').textContent = say(tap, name, s.sum);
  if (data.mineral) { const m = data.mineral, called = b.called ? `${josa(b.name, '을/를')} ${b.called}번 불렀습니다.` : `${josa(b.name, '을/를')} 부른 답은 없었습니다.`; $('fact').firstChild.textContent = `AI ${m.ais}곳에 “${m.text}”라고 ${m.asked}번 물었더니 ${called} `; }
  if ($('words')) { $('words').hidden = !b.called; $('words').href = `water/${b.id}/`; }
  $('go').href = `blind/?water=${b.id}` + (tap.id === 'own' ? '' : `&gu=${tap.id}`);
  place(tap, first);
  fit(gu); fit(water);
  if (!first) { keep.set('pick', { gu: gu.value, water: water.value }); history.replaceState(null, '', `?gu=${gu.value}&water=${water.value}`); }
}

if (gu && data) {
  const asked = new URLSearchParams(location.search), old = keep.get('pick') || {}, set = (el, v) => { if (v && [...el.options].some(o => o.value === v)) el.value = v; };
  set(gu, asked.get('gu') || old.gu); set(water, asked.get('water') || old.water);
  for (const i of document.querySelectorAll('#own input')) { i.value = keep.get('own')?.[i.dataset.k] ?? ''; i.oninput = () => { keep.set('own', Object.fromEntries([...document.querySelectorAll('#own input')].map(x => [x.dataset.k, x.value]))); update(); }; }
  gu.onchange = water.onchange = () => update(); update(true);
}
marks();
