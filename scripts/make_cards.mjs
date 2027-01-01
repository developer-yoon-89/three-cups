// Draws the pictures shown when a link is shared. By hand, after label or tap values change:
//   npm i playwright-core && python3 scripts/build_site.py && node scripts/make_cards.mjs
import http from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const root = path.resolve(import.meta.dirname, '..'), dist = path.join(root, 'dist'), type = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const read = async f => JSON.parse(await readFile(path.join(root, 'data', f), 'utf8')), tap = (await read('tap.json')).gu, bottles = (await read('bottles.json')).bottles;
const KEYS = ['ca', 'mg', 'k', 'na'], pair = w => Object.fromEntries(KEYS.map(k => [k, Array.isArray(w[k]) ? w[k] : [w[k], w[k]]])), sum = w => [0, 1].map(i => Math.round(KEYS.reduce((s, k) => s + pair(w)[k][i], 0) * 10) / 10), span = ([a, b]) => a === b ? a.toFixed(1) : `${a.toFixed(1)}~${b.toFixed(1)}`;
const all = b => { const s = b.src.map(sum); return [Math.min(...s.map(x => x[0])), Math.max(...s.map(x => x[1]))]; };
const genrank = await read('genrank.json'), one = id => bottles.find(b => b.id === id), gangnam = tap.find(g => g.id === 'gangnam'), samdasoo = one('samdasoo'), claim = genrank.claims.find(c => one(c.bottle) && c.text.includes('풍부')), first = one(claim?.bottle) || samdasoo;
const cards = [
  { file: 'home', marks: [[first.src[0], first.id + ':0', first.name], [gangnam, 'gu:gangnam', '강남구 수돗물']], title: '생수 주문하기 전에, 눈 감고 한 번' },
  { file: 'blind', cups: true, title: '하나만 다른 물입니다. 폰이 심판을 봅니다' },
  ...tap.map(g => ({ file: 'gu-' + g.id, marks: [[g, 'gu:' + g.id, `${g.name} 수돗물`], [samdasoo.src[0], 'samdasoo:0', '삼다수']], title: `${g.name} 수돗물, 미네랄 네 가지 ${sum(g)[0]}mg` })),
  ...bottles.map(b => ({ file: 'water-' + b.id, marks: [[gangnam, 'gu:gangnam', '강남구 수돗물'], [b.src[0], b.id + ':0', b.name + (b.src.length > 1 ? ' ' + b.src[0].place.split(' ')[1] : '')]], title: `${b.name}, 미네랄 네 가지 ${span(all(b))}mg` })),
  ...genrank.questions.map(q => ({ file: 'ask-' + q.slug, marks: Object.entries(q.called).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([id, n]) => [one(id).src[0], id + ':0', one(id).name, `${n}번 부름`]), title: `“${q.text}”` })),
];
const html = '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/fonts/fonts.css"><style>body{margin:0;width:1200px;height:630px;background:url(/img/slate.webp);color:#f1ecdf;font:600 30px Hahmlet;overflow:hidden}h1{font-size:54px;letter-spacing:-.035em;margin:44px 60px 0;line-height:1.3}#m{display:flex;gap:70px;margin:26px 60px 0;align-items:center}figure{margin:0;width:330px;text-align:center}canvas{width:330px;height:330px;display:block}figcaption{font:500 25px Plex;color:#b6bcb5;margin-top:4px}figcaption b{font:600 34px Hahmlet;color:#f1ecdf;margin-left:10px}p{position:absolute;right:60px;bottom:40px;margin:0;font-size:36px}i{width:250px;height:250px;border-radius:50%;border:4px solid #f1ecdf;box-shadow:inset 0 0 0 12px #262c2e;background:#f1ecdf;margin-top:50px}i.a{background:#8fbbe0}</style><h1></h1><div id="m"></div><p>물 세 잔</p>';
const server = http.createServer(async (q, s) => { const f = q.url === '/card' ? null : path.join(dist, path.normalize(q.url)); try { s.setHeader('content-type', f ? type[path.extname(f)] || 'application/octet-stream' : 'text/html'); s.end(f ? await readFile(f) : html); } catch { s.statusCode = 404; s.end(); } }).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const browser = await chromium.launch({ channel: 'chrome' });
await Promise.all([0, 1, 2].map(async lane => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } }); await page.goto(`http://127.0.0.1:${server.address().port}/card`);
  for (const c of cards.filter((_, i) => i % 3 === lane)) {
    await page.evaluate(async c => {
      const { stain } = await import('/stain.js'), m = document.getElementById('m'); document.querySelector('h1').textContent = c.title; m.textContent = '';
      if (c.cups) m.innerHTML = '<i></i><i class="a"></i><i></i>';
      for (const [water, seed, name, mg] of c.marks || []) { const f = document.createElement('figure'), v = document.createElement('canvas'), t = document.createElement('figcaption'), b = document.createElement('b'); t.textContent = name; b.textContent = mg; t.append(b); f.append(v, t); m.append(f); stain(v, water, seed, 330)(1); }
      await document.fonts.ready; await Promise.all([document.fonts.load('600 54px Hahmlet', c.title), document.fonts.load('500 25px Plex', c.title)]);
    }, { ...c, marks: c.marks?.map(([w, seed, name, words]) => [pair(w), seed, name, words || span(sum(w))]) });
    await writeFile(path.join(root, 'site/og', c.file + '.jpg'), await page.screenshot({ type: 'jpeg', quality: 80 }));
  }
}));
await browser.close(); server.close(); console.log(cards.length, '장');
