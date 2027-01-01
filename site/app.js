import { $, data, fit, keep, marks, show } from './marks.js';
import { josa, korean, rested, span, today, versus } from './judge.js';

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

/** The headline asks whether the bottle holds more. This answers it. */
function say(tap, name, sum) {
  if (!tap.sum) return '수돗물 값을 적으면 견줘 드립니다. 값을 몰라도 눈 감고 가리기는 할 수 있습니다.';
  const how = versus(tap.sum, sum);
  if (how === 'less') { const all = tap.id !== 'own' && data.gu.every(g => g.sum > sum[1]); return `아닙니다. ${josa(name, '은/는')} 라벨에 적힌 가장 큰 값을 더해도 ${all ? '서울 25개 구 어느' : tap.name} 수돗물보다 적습니다.`; }
  if (how === 'more') return `네. ${josa(name, '은/는')} 라벨에 적힌 가장 작은 값을 더해도 ${tap.name} 수돗물보다 많습니다.`;
  return `병에 따라 다릅니다. ${josa(name, '은/는')} ${tap.name} 수돗물보다 많기도 하고 적기도 합니다.`;
}

/** What an AI said about this bottle, word for word, and the 25 measured taps beside any hardness it gave. */
function claim(tap, b) {
  const s = b.said, m = data.mineral, by = $('by'), own = b.id === data.claim; $('claim').hidden = !s && !m; $('said').hidden = !s; $('said').textContent = s ? s.text : '';
  by.textContent = s ? `${s.ai}, ${korean(s.date)}, “${s.asked}”에. ` : '이번 주 답에는 이 물을 소개한 말이 없습니다.';
  if (s) by.append(Object.assign(document.createElement('a'), { href: 'https://www.genrank.com/ko-kr/q/' + s.slug, textContent: 'GenRank.com에서 보기' }));
  if (m) $('fact').textContent = `“${m.text}”라고 AI ${m.ais}곳에 ${m.asked}번 물었더니 ` + (b.called ? `${josa(b.name, '을/를')} ${b.called}번 불렀습니다.` : `${josa(b.name, '을/를')} 부른 답은 없었습니다.`) + ` GenRank.com, ${korean(m.week)} 주까지 4주.`;
  $('words').href = `water/${b.id}/`; $('figures').hidden = !own; if (!own) return;
  const me = $('scale').querySelector('.me'); for (const dot of $('scale').querySelectorAll('[data-gu]')) { const on = dot.dataset.gu === tap.id; dot.classList.toggle('on', on); if (on) me.setAttribute('x', dot.dataset.x); } me.textContent = tap.hard ? `${tap.name} ${tap.hard}` : '';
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
  const { tap, b, s, name } = chosen(), [left, right] = document.querySelectorAll('.hero canvas'), same = first && gu.value === data.pick[0] && water.value === data.pick[1], drawn = who => `${who} 1리터의 미네랄 네 가지를 점으로 찍은 물자국`;
  $('own').hidden = tap.id !== 'own'; $('tap-name').textContent = `${tap.name} 수돗물`; $('water-name').textContent = name; mg('tap-mg', [tap.sum, tap.sum]); mg('water-mg', s.sum);
  if (!same) { show(left, s.water, water.value); show(right, tap.water, 'gu:' + tap.id); left.setAttribute('aria-label', drawn(name)); right.setAttribute('aria-label', drawn(`${tap.name} 수돗물`)); }
  $('verdict').textContent = say(tap, name, s.sum); claim(tap, b); place(tap, first);
  $('go').href = `blind/?water=${b.id}` + (tap.id === 'own' ? '' : `&gu=${tap.id}`);
  fit(gu); fit(water);
  if (!first) { keep.set('pick', { gu: gu.value, water: water.value }); history.replaceState(null, '', `?gu=${gu.value}&water=${water.value}`); }
}

/** After a test the first screen remembers what was decided, so there is something to come back to. */
function remind() {
  const plan = keep.get('plan'), box = $('plan'), won = n => n.toLocaleString('ko-KR') + '원'; box.hidden = !plan; if (!plan) return;
  let text;
  if (plan.kind === 'rest') { const r = rested(plan, today()); text = (r.days ? `생수 주문을 쉰 지 ${r.days}일째입니다.` : '오늘부터 생수 주문을 쉽니다.') + (r.bottles ? ` 안 산 생수 ${r.bottles}병${r.won ? ', ' + won(r.won) : ''}입니다.` : '') + (r.days >= 7 ? ' 한 주가 지났으니 다시 가려 볼 때입니다.' : ''); }
  else text = today() < plan.on ? `${josa(plan.name, '은/는')} ${korean(plan.on, false)}쯤 떨어집니다. 시키기 전에 한 번 더 가려 보세요.` : `${josa(plan.name, '이/가')} 떨어질 때가 됐습니다. 시키기 전에 한 번 더 가려 보세요.`;
  const again = Object.assign(document.createElement('a'), { href: 'blind/?' + new URLSearchParams(plan.pick), textContent: '다시 가려 보기' }), stop = Object.assign(document.createElement('button'), { className: 'plain', textContent: plan.kind === 'rest' ? '다시 시키기로 했습니다' : '지우기', onclick: () => { keep.set('plan', null); remind(); } });
  box.replaceChildren(Object.assign(document.createElement('p'), { textContent: text }), again, stop);
}

if (gu && data) {
  const asked = new URLSearchParams(location.search), old = keep.get('pick') || {}, set = (el, v) => { if (v && [...el.options].some(o => o.value === v)) el.value = v; };
  set(gu, asked.get('gu') || old.gu); set(water, asked.get('water') || old.water);
  for (const i of document.querySelectorAll('#own input')) { i.value = keep.get('own')?.[i.dataset.k] ?? ''; i.oninput = () => { keep.set('own', Object.fromEntries([...document.querySelectorAll('#own input')].map(x => [x.dataset.k, x.value]))); update(); }; }
  gu.onchange = water.onchange = () => update(); update(true); remind();
}
marks();
