// The phone is the judge: it alone knows which cup is different until the third answer.
import { $, data, fit, keep, marks } from './marks.js';
import { ROUNDS, deal, hits, josa, korean, later, liked, luck, odd, runsOut, today, year } from './judge.js';

const PLACE = ['왼쪽', '가운데', '오른쪽'], NUMBER = ['한', '두', '세'], RIGHT = ['한 번도 못 맞혔습니다', '세 번 중 한 번', '세 번 중 두 번', '세 번 다 맞혔습니다'];
const gu = $('gu'), water = $('water'), who = $('who'), url = new URLSearchParams(location.search);
const names = () => ({ A: gu.value ? `${gu.selectedOptions[0].text} 수돗물` : '우리 집 수돗물', B: water.value ? water.selectedOptions[0].text : '생수' });
const safe = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt()};`), won = n => n.toLocaleString('ko-KR') + '원';
let stage, rounds, at, alone, awake;

const voice = 'speechSynthesis' in window;
const say = text => { if (!voice) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'ko-KR'; u.rate = .95; speechSynthesis.speak(u); };
const buzz = n => navigator.vibrate?.(Array.from({ length: n * 2 - 1 }, (_, i) => i % 2 ? 90 : 70));

function screen(cls, html, on = {}) {
  stage.className = 'stage ' + cls; stage.innerHTML = html; stage.scrollTop = 0;
  for (const [id, act] of Object.entries(on)) stage.querySelector('#' + id)?.addEventListener('click', act);
  (stage.querySelector('h2') || stage).focus?.();
}
const cups = (set, pick) => `<ol class="cups">${[...set].map((w, i) => `<li class="${w}${pick === i ? ' picked' : ''}"><span></span><b>${alone ? i + 1 + '번' : PLACE[i]}</b><em>${safe(names()[w])}</em></li>`).join('')}</ol>`;
const quit = '<button class="plain quit" id="quit">그만두기</button>';

function begin(solo) {
  alone = solo; rounds = deal().map(set => ({ set, pick: null })); at = 0; keep.set('last', { gu: gu.value, water: water.value, who: who.value.trim() });
  const mine = stage = document.createElement('dialog'); stage.setAttribute('aria-label', '세 잔 가리기'); document.body.append(stage); stage.showModal(); stage.addEventListener('close', () => { if (stage === mine) leave(); });
  stage.addEventListener('cancel', e => { if (stage.classList.contains('drink')) e.preventDefault(); });
  navigator.wakeLock?.request('screen').then(lock => { if (stage === mine) awake = lock; else lock.release(); }, () => {}); pour();
}
function leave() { if (voice) speechSynthesis.cancel(); awake?.release(); awake = null; const old = stage; stage = null; old.close(); old.remove(); records(); }

function pour() {
  const again = at ? '<p>컵을 비우고 다시 따릅니다.</p>' : '';
  screen('pour', `<p class="turn">${at + 1}번째 판, 모두 세 판</p><h2 tabindex="-1">${alone ? '번호대로 따르세요' : '따르는 사람만 보세요'}</h2>${again}${cups(rounds[at].set)}
    <p>세 잔에 똑같이, 두 모금씩만. ${alone ? '컵 바닥에는 1, 2, 3을 적어 붙여 둡니다.' : '다 따랐으면 폰을 건네고 말없이 돌아앉습니다. 표정으로도 답이 샙니다.'}</p><button class="go" id="next">${alone ? '따랐습니다' : '따랐습니다. 폰을 넘깁니다'}</button>${quit}`,
  { next: alone ? shuffle : drink, quit: leave });
}

function drink() {
  let held = null; const last = at === ROUNDS - 1;
  screen('drink', `<p class="how">눈을 감고 세 잔을 맛본 뒤, 다른 잔이 놓인 자리를 두 번 누릅니다.${voice ? '' : ' 이 폰은 소리로 읽지 못하니 따른 사람이 읽어 주세요.'}</p><div class="thirds">${PLACE.map((p, i) => `<button data-i="${i}">${p}</button>`).join('')}</div>`);
  say(at ? '눈을 감으세요. 다시 세 잔입니다. 다른 한 잔을 찾으면 그 자리를 누르세요.' : '눈을 감으세요. 앞에 세 잔이 있습니다. 두 잔은 같은 물이고 한 잔만 다릅니다. 천천히 맛보고, 다른 잔이 놓인 자리를 화면에서 누르세요. 왼쪽, 가운데, 오른쪽입니다.');
  stage.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
    const i = +b.dataset.i; buzz(i + 1);
    if (held !== i) { held = i; stage.querySelectorAll('[data-i]').forEach(x => x.classList.toggle('held', x === b)); say(`${PLACE[i]}. 맞으면 한 번 더 누르세요.`); return; }
    answer(i, last ? '끝났습니다. 눈을 뜨세요.' : '적었습니다. 눈을 감은 채로 따르는 사람에게 폰을 건네주세요.');
  });
}

function shuffle() {
  screen('shuffle', `<p class="turn">${at + 1}번째 판</p><h2 tabindex="-1">눈을 감고 섞으세요</h2><p>컵을 이리저리 열 번쯤 옮겨 어느 잔이 어디 있는지 잊습니다. 그대로 눈을 감고 맛봅니다. 다른 한 잔을 정했으면 눈을 뜨고 컵 바닥의 번호를 누르세요.</p><div class="numbers">${[1, 2, 3].map(n => `<button class="go" id="n${n}">${n}번</button>`).join('')}</div>${quit}`,
    { n1: () => answer(0), n2: () => answer(1), n3: () => answer(2), quit: leave });
}

function answer(pick, line) { rounds[at].pick = pick; if (line) say(line); if (++at < ROUNDS) return alone ? pour() : pass(); taste(); }

function pass() {
  screen('pass', `<h2 tabindex="-1">${NUMBER[at - 1]} 판을 마쳤습니다</h2><p>맞았는지는 세 판이 끝나면 알려 드립니다. 폰을 따르는 사람에게 건네주세요. 마시는 사람은 물로 입을 헹굽니다.</p><button class="go" id="next">따르는 사람입니다</button>${quit}`, { next: pour, quit: leave });
}

function taste() {
  const done = t => () => result(t);
  screen('taste', '<h2 tabindex="-1">마지막 판,<br>어느 쪽이 맛있었나요?</h2><p>결과를 보기 전에 고릅니다.</p><button class="go" id="odd">내가 고른 한 잔</button><button class="go" id="same">나머지 두 잔</button><button class="plain" id="none">잘 모르겠습니다</button>', { odd: done('odd'), same: done('same'), none: done(null) });
}

function verdict(right, like, n) {
  if (right < ROUNDS) return [RIGHT[right], right === 2 ? `아깝지만, 아무 잔이나 찍어도 네 번에 한 번(${Math.round(luck(2) * 100)}%)은 이만큼 맞힙니다. 구별했다고 하기엔 이릅니다.` : '오늘은 구별하지 못했습니다. 맛 때문에 시켰다면 한 번 쉬어 볼 만합니다.'];
  const base = '찍어서 이렇게 될 확률은 27분의 1입니다. 우연으로 보기 어렵습니다.';
  return [RIGHT[3], base + (like === 'B' ? ` 맛있다고 고른 쪽은 ${n.B}입니다. 시키던 대로 시키면 됩니다.` : like === 'A' ? ` 그런데 맛있다고 고른 쪽은 ${n.A}입니다.` : '')];
}

function result(t) {
  const right = hits(rounds), n = names(), like = liked(rounds, t), [head, text] = verdict(right, like, n), keepBuying = like === 'B', me = who.value.trim();
  const log = keep.get('log') || []; log.unshift({ day: today(), who: me, a: n.A, b: n.B, right, like }); keep.set('log', log.slice(0, 20));
  const pick = { ...(gu.value && { gu: gu.value }), ...(water.value && { water: water.value }) }, link = `${data.site}blind/?${new URLSearchParams({ ...pick, hits: right })}`, saved = keep.get('cost') || {};
  const field = (id, max, value, label) => `<input id="${id}" type="number" min="0" max="${max}" inputmode="numeric" value="${+value || ''}" aria-label="${label}">`;
  screen('result', `<h2 tabindex="-1">${me ? safe(me) + ', ' : ''}${head}</h2><p class="lead">${safe(text)}</p>
    <ol class="rounds">${rounds.map((r, i) => `<li><b>${i + 1}</b>${cups(r.set, r.pick)}<i>${r.pick === odd(r.set) ? '맞힘' : '틀림'}</i></li>`).join('')}</ol>
    <h3>${keepBuying ? '다음 주문은' : '이번 주 주문은'}</h3><p class="cost">2리터짜리를 한 주에 ${field('per', 200, saved.per, '한 주에 마시는 병 수')}병, 한 병에 ${field('price', 20000, saved.price, '한 병 값')}원${keepBuying ? `, 지금 ${field('left', 500, '', '남은 병 수')}병 남음` : ''}</p><p id="sum" role="status"></p>
    ${keepBuying ? '<button class="go" id="plan">떨어지는 날 적어 두기</button>' : '<p>한 주만 미루고 수돗물을 받아 차게 마셔 봅니다. 그동안 안 산 병과 돈은 첫 화면에서 세어 드립니다.</p><button class="go" id="plan">이번 주 주문 쉬기</button>'}<p id="told" role="status"></p><div id="next" hidden><button class="plain" id="ics">달력에도 넣기</button><a href="../">첫 화면에서 보기</a></div>
    <ul class="todo">${keepBuying
    ? `<li>이름이 같아도 수원지가 다르면 다른 물입니다.${water.value ? ` <a href="../water/${water.value}/">${n.B}의 수원지와 판매자에게 물어볼 말</a>` : ''}</li><li>수돗물 냄새로 알아챘다면, 받아서 냉장고에 하룻밤 둔 물로 다시 해 보세요.</li>`
    : '<li>집 배관이 걱정되면 서울시가 무료로 검사해 줍니다. <a href="https://arisu.seoul.go.kr/home/sub?menukey=7402">아리수품질확인제 신청</a></li>'}</ul>
    <button class="go" id="share">다른 사람에게 시켜 보기</button><p id="sent" role="status"></p><button class="plain" id="again">다시 하기</button><button class="plain" id="quit">닫기</button>`,
  { again: () => { leave(); begin(alone); }, quit: leave, plan: () => plan(keepBuying, n.B, pick), share: () => share(link, right, n) });
  const count = () => {
    const per = amount('per'), price = amount('price'), y = year(per, price, data.tariff); keep.set('cost', { per, price });
    stage.querySelector('#sum').textContent = y.bottles && y.paid ? `1년이면 ${y.bottles}병, ${won(y.paid)}입니다. 같은 양을 서울 수돗물로 받으면 ${won(y.tap)}입니다.` : '병 수와 값을 적으면 한 해 값을 계산합니다. 어디에도 보내지 않습니다.';
  }; for (const id of ['per', 'price']) stage.querySelector('#' + id).oninput = count; count();
}
const amount = id => Math.max(0, +stage.querySelector('#' + id)?.value || 0);

/** One tap turns the result into something the first screen counts from tomorrow on. */
function plan(keepBuying, name, pick) {
  const per = amount('per'), price = amount('price'), left = amount('left'), now = today(), told = stage.querySelector('#told');
  if (keepBuying && !(per && left)) { told.textContent = '한 주에 마시는 병 수와 지금 남은 병 수를 적어 주세요.'; stage.querySelector(per ? '#left' : '#per').focus(); return; }
  const on = keepBuying ? runsOut(left, per, now) : later(now, 7), b = water.value ? name : '생수';
  keep.set('plan', keepBuying ? { kind: 'next', on, name: b, pick } : { kind: 'rest', from: now, per, price, name: b, pick });
  told.textContent = keepBuying ? `${josa(b, '은/는')} ${korean(on, false)}쯤 떨어집니다. 그날 첫 화면에서 알려 드립니다.` : `오늘부터 쉽니다. ${korean(on, false)}에 다시 가려 보세요.`;
  stage.querySelector('#next').hidden = false; stage.querySelector('#ics').onclick = () => calendar(on, keepBuying ? '생수 시키기 전에, 물 세 잔' : '물 세 잔, 다시 가려 보기', pick);
}

async function share(link, right, n) {
  const text = `눈 감고 ${josa(n.A, '과/와')} ${josa(n.B, '을/를')} 가려 봤습니다. ${RIGHT[right]}.`, told = stage.querySelector('#sent');
  try { if (navigator.share) { await navigator.share({ title: '물 세 잔', text, url: link }); return; } await navigator.clipboard.writeText(`${text} ${link}`); told.textContent = '글과 주소를 복사했습니다.'; }
  catch (e) { if (e.name !== 'AbortError') told.innerHTML = `복사하지 못했습니다. 이 주소를 보내세요: <a href="${safe(link)}">${safe(link)}</a>`; }
}

function calendar(on, title, pick) {
  const date = on.replaceAll('-', ''), now = new Date().toISOString().replace(/[-:]|\.\d+/g, '');
  const file = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//three-cups//KO', 'BEGIN:VEVENT', `UID:${Date.now()}@three-cups`, `DTSTAMP:${now}`, `DTSTART:${date}T200000`, `DTEND:${date}T201000`, `SUMMARY:${title}`, `URL:${data.site}blind/?${new URLSearchParams(pick)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([file], { type: 'text/calendar' })); a.download = 'three-cups.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); stage.querySelector('#told').textContent = `${korean(on, false)} 저녁 8시 일정을 받았습니다. 파일을 열면 달력에 들어갑니다.`;
}

function records() {
  const log = keep.get('log') || []; $('records').innerHTML = log.length ? `<h2>이 폰에 남은 기록</h2><ul class="log">${log.map(r => `<li><b>${r.who ? safe(r.who) + ', ' : ''}${RIGHT[r.right]}</b><span>${safe(/^\d{4}-/.test(r.day) ? korean(r.day) : r.day)}, ${safe(josa(r.a, '과/와'))} ${safe(r.b)}</span></li>`).join('')}</ul><button class="plain" id="wipe">기록 지우기</button>` : '';
  $('wipe')?.addEventListener('click', () => { keep.set('log', []); records(); });
}

const last = keep.get('last') || keep.get('pick') || {}, set = (el, v) => { if (v != null && [...el.options].some(o => o.value === v)) el.value = v; };
who.value = last.who || ''; set(gu, url.get('gu') ?? last.gu); set(water, (url.get('water') ?? last.water)?.split(':')[0]); gu.onchange = water.onchange = () => { fit(gu); fit(water); }; fit(gu); fit(water);
if (/^[0-3]$/.test(url.get('hits') ?? '')) $('blind').insertAdjacentHTML('afterbegin', `<p class="dare">앞사람은 ${safe(josa(names().A, '과/와'))} ${safe(josa(names().B, '을/를'))} 가려 봤습니다. ${RIGHT[+url.get('hits')]}. 이번에는 당신 차례입니다.</p>`);
$('start').onclick = () => begin(false); $('solo').onclick = () => begin(true); records(); marks();
