// Plays the whole test on a phone-sized screen: npm i playwright-core && python3 scripts/build_site.py && node tests/e2e.mjs [folder for pictures]
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const dist = path.resolve(import.meta.dirname, '../dist'), type = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }, pics = process.argv[2];
const server = http.createServer(async (q, s) => { let f = path.join(dist, path.normalize(decodeURI(q.url.split('?')[0]))); if (f.endsWith('/')) f += 'index.html'; try { const b = await readFile(f); s.setHeader('content-type', type[path.extname(f)] || 'application/octet-stream'); s.end(b); } catch { s.statusCode = 404; s.end(); } }).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r)); const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({ channel: 'chrome' }), phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'reduce' }, wrong = [];
const open = async (url, options = phone) => { const c = await browser.newContext(options), p = await c.newPage(); p.on('pageerror', e => wrong.push(url + ' ' + e.message)); p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(base)) wrong.push(r.url() + ' ' + r.status()); }); await p.addInitScript(() => { window.heard = []; if (window.speechSynthesis) speechSynthesis.speak = u => heard.push(u.text); }); await p.goto(base + url); return p; };
const pic = (p, name, full) => pics && p.screenshot({ path: `${pics}/${name}.png`, fullPage: !!full });
const wide = async (p, name) => { const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, `${name} 옆으로 ${over}px 넘침`); };

async function front() {
  const p = await open(''); assert.match(await p.textContent('#verdict'), /^아닙니다. 평창수는 .*강남구 수돗물보다 적습니다/); assert.equal(await p.locator('#plan').isVisible(), false); await wide(p, '첫 화면'); await pic(p, 'front');
  assert.match(await p.textContent('#said'), /경도가 47~52/); assert.equal(await p.textContent('#scale .me'), '강남구 58'); await p.selectOption('#gu', 'songpa'); assert.equal(await p.textContent('#scale .me'), '송파구 72'); assert.equal(await p.locator('#scale g.on').count(), 1); await p.selectOption('#gu', 'gangnam');
  await p.selectOption('#water', 'samdasoo:0'); assert.match(await p.textContent('#verdict'), /^아닙니다. 삼다수는 .*25개 구 어느 수돗물보다 적습니다/); assert.equal(await p.locator('#figures').isVisible(), false); assert.match(await p.textContent('#said'), /삼다수/);
  await p.selectOption('#water', 'kirkland:0'); assert.match(await p.textContent('#fact'), /커클랜드 먹는샘물을 부른 답은 없었습니다/);
  await p.selectOption('#water', 'seoksu:1'); assert.match(await p.textContent('#verdict'), /^네. .*보다 많습니다/); assert.equal(await p.textContent('#water-mg'), '73.8~95.6mg'); assert.match(await p.textContent('#fact'), /석수를 \d+번 불렀습니다/); await pic(p, 'front-seoksu');
  await p.selectOption('#gu', 'own'); assert.match(await p.textContent('#verdict'), /값을 적으면/); await p.fill('#own input[data-k=ca]', '60'); await p.fill('#own input[data-k=na]', '50.5'); assert.equal(await p.textContent('#tap-mg'), '110.5mg'); assert.match(await p.textContent('#verdict'), /보다 적습니다/); await wide(p, '서울 밖'); await pic(p, 'front-own'); assert.match(await p.textContent('#ahead'), /우리 동네 수돗물 앞에 12가지/); await p.selectOption('#gu', 'songpa'); { const row = await p.$$eval('.shelf li', l => l.map(x => [x.id, +x.dataset.hi])), at = row.findIndex(x => x[0]); assert.ok(row.slice(0, at).every(x => x[1] < 40.6) && row.slice(at + 1).every(x => x[1] >= 40.6)); } await p.selectOption('#gu', 'own');
  await p.click('.ask-seller .copy'); await p.waitForFunction(() => /복사/.test(document.querySelector('.ask-seller span').textContent));
  await p.reload(); assert.equal(await p.inputValue('#gu'), 'own'); await p.selectOption('#gu', 'songpa'); assert.match(await p.getAttribute('#go', 'href'), /water=seoksu&gu=songpa/); await p.click('#go'); assert.equal(await p.inputValue('#gu'), 'songpa'); assert.equal(await p.inputValue('#water'), 'seoksu');
}

const seat = p => p.evaluate(() => { const w = [...document.querySelectorAll('.stage .cups li')].map(l => l.className[0]); return w.findIndex(x => w.filter(y => y === x).length === 1); });
async function together(right, name) {
  const p = await open('blind/?gu=gangnam&water=samdasoo'); if (right === 3) { await wide(p, '준비'); await pic(p, 'blind', true); await p.fill('#who', '지훈<b>'); } await p.click('#start');
  for (let n = 0; n < 3; n++) {
    const odd = await seat(p), pick = n < right ? odd : (odd + 1) % 3; if (!n && right === 3) await pic(p, 'pour'); await p.click('#next');
    assert.equal(await p.locator('.stage .cups').count(), 0, '마시는 화면에 답이 보이면 안 된다'); const place = p.locator(`.thirds button[data-i="${pick}"]`); assert.ok((await place.boundingBox()).height > 500); await place.click(); if (!n && right === 3) await pic(p, 'drink'); await place.click();
    if (n < 2) { assert.doesNotMatch(await p.textContent('.stage'), /맞힘|틀림/); if (!n && right === 3) await pic(p, 'pass'); await p.click('#next'); }
  }
  const heard = await p.evaluate(() => heard); assert.match(heard[0], /눈을 감으세요/); assert.match(heard.at(-1), /끝났습니다/); assert.ok(!heard.some(t => /수돗물|삼다수|맞혔|틀렸/.test(t)), '소리로 답을 흘리면 안 된다');
  if (right === 3) await pic(p, 'taste'); await p.click('#odd'); assert.match(await p.textContent('.stage h2'), [/한 번도/, /한 번/, /두 번/, /다 맞혔/][right]); await p.fill('#per', '6'); await p.fill('#price', '1000'); assert.match(await p.textContent('#sum'), /312병, 312,000원.*817원/); if (right === 3) assert.match(await p.textContent('.stage h2'), /^지훈<b>, 세 번/); await wide(p, '결과'); await pic(p, name); await p.evaluate(() => { document.querySelector('.stage').scrollTop = 9999; }); await pic(p, name + '-end');
  const buying = await p.locator('#left').count() === 1; if (buying) { await p.click('#plan.go'); assert.match(await p.textContent('#told'), /지금 남은 병 수를 적어/); await p.fill('#left', '12'); } await p.click('#plan.go'); assert.match(await p.textContent('#told'), buying ? /삼다수는 \d+월 \d+일쯤 떨어집니다/ : /오늘부터 쉽니다/); await pic(p, name + '-plan');
  { const [file] = await Promise.all([p.waitForEvent('download'), p.click('#ics')]); const text = await readFile(await file.path(), 'utf8'); assert.match(text, /DTSTART:\d{8}T200000/); assert.match(text, /URL:https.*gu=gangnam&water=samdasoo/); }
  await p.click('#again'); await p.waitForTimeout(120); assert.equal(await p.locator('.stage.pour .cups').count(), 1, '다시 하기'); await p.click('#quit'); assert.equal(await p.locator('.stage').count(), 0); assert.match(await p.textContent('#records'), /강남구 수돗물과 삼다수/); if (right === 3) assert.match(await p.textContent('#records'), /지훈<b>, 세 번 다/); await p.click('#wipe'); assert.equal(await p.textContent('#records'), '');
  await p.goto(base); assert.match(await p.textContent('#plan'), buying ? /삼다수는 .*쯤 떨어집니다/ : /오늘부터 생수 주문을 쉽니다/);
  const back = n => p.evaluate(n => { const d = new Date(Date.now() - n * 864e5), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('-'), plan = JSON.parse(localStorage.getItem('cups.plan')); localStorage.setItem('cups.plan', JSON.stringify({ ...plan, from: day, on: day })); }, n);
  await back(9); await p.reload(); assert.match(await p.textContent('#plan'), buying ? /삼다수가 떨어질 때가 됐습니다/ : /9일째입니다. 안 산 생수 7병, 7,000원입니다. 한 주가 지났으니/); await wide(p, '돌아온 첫 화면'); await pic(p, 'back-' + (buying ? 'next' : 'rest')); await p.click('#plan button'); assert.equal(await p.locator('#plan').isVisible(), false);
}
async function solo() {
  const p = await open('blind/?water=evian&hits=2'); assert.match(await p.textContent('.dare'), /우리 집 수돗물과 에비앙을 가려 봤습니다. 세 번 중 두 번/); await pic(p, 'dare'); await p.click('#solo');
  for (let n = 0; n < 3; n++) { const odd = await seat(p); await p.click('#next'); if (!n) await pic(p, 'shuffle'); await p.click('#n' + (odd + 1)); } await p.click('#none'); assert.match(await p.textContent('.lead'), /27분의 1/); assert.doesNotMatch(await p.textContent('.lead'), /맛있다고/);
}
async function rest() {
  const p = await open('water/seoksu/'); for (const [url, name] of [['water/seoksu/', 'water'], ['gu/gangbuk/', 'gu'], ['how/', 'how'], ['ask/food-water-best-general-3/', 'ask'], ['404.html', 'lost']]) { await p.goto(base + url); await wide(p, url); await p.waitForTimeout(250); await pic(p, name); }
  const d = await open('', { viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce' }); await d.waitForTimeout(250); await pic(d, 'desk'); await d.setViewportSize({ width: 1280, height: 5200 }); await d.waitForTimeout(900); await pic(d, 'desk-full'); await wide(d, '데스크톱');
  const t = await open('', { ...phone, viewport: { width: 320, height: 640 } }); await t.selectOption('#water', 'icis8:0'); await wide(t, '320px');
  const plain = await open('', { ...phone, javaScriptEnabled: false }); assert.match(await plain.textContent('#verdict'), /평창수는/); assert.match(await plain.textContent('#said'), /경도가/);
}
async function trouble() { // the week check: broken, slow, newer
  const c = await browser.newContext(phone), p = await c.newPage(), line = t => p.waitForFunction(t => document.getElementById('fresh').textContent.includes(t), t, { timeout: 6000 }); let mode = 'broken';
  await p.route('**/week.json', async r => { if (mode === 'broken') return r.fulfill({ status: 503, body: '' }); if (mode === 'slow') await new Promise(x => setTimeout(x, 3400)); return r.fulfill({ json: { week: mode === 'newer' ? '2099-01-04' : '2026-12-27' } }).catch(() => {}); });
  await p.goto(base); await line('새 기록을 확인하지 못했습니다. 지금 보이는 것은 2026년 12월 27일 주'); await pic(p, 'trouble'); assert.match(await p.textContent('#verdict'), /평창수/); mode = 'newer'; await p.click('#fresh button'); await line('새로 잰 주의 기록이 올라왔습니다');
  mode = 'slow'; await p.reload(); await line('시간이 걸립니다'); await p.waitForFunction(() => !document.getElementById('fresh').textContent, null, { timeout: 5000 });
  mode = 'broken'; await c.setOffline(true); await p.evaluate(() => import('./marks.js').then(m => m.check())); assert.match(await p.textContent('#fresh'), /인터넷이 끊겼습니다\. 지금/, '첫 화면에서는 가리기로 건너갈 수 없다');
  await c.setOffline(false); await p.goto(base + 'blind/'); await c.setOffline(true); await p.evaluate(() => import('../marks.js').then(m => m.check())); assert.match(await p.textContent('#fresh'), /세 잔 가리기는 그대로/); await p.click('#start'); assert.equal(await p.locator('.stage.pour .cups').count(), 1);
}
const jobs = { '끊김과 지연': trouble,  첫화면: front, '둘이서 3': () => together(3, 'result-3'), '둘이서 2': () => together(2, 'result-2'), '둘이서 0': () => together(0, 'result-0'), 혼자: solo, 나머지: rest }; let failed = 0;
for (const pair of [['첫화면', '둘이서 3', '둘이서 2'], ['둘이서 0', '혼자', '나머지', '끊김과 지연']]) await Promise.all(pair.map(async n => { try { await jobs[n](); console.log('통과', n); } catch (e) { failed++; console.log('실패', n, e.message.slice(0, 600)); } }));
await browser.close(); server.close(); assert.deepEqual(wrong, []); process.exit(failed ? 1 : 0);
