import assert from 'node:assert/strict';
import test from 'node:test';
import { SETS, deal, hits, josa, korean, later, liked, luck, odd, rested, runsOut, span, versus, year } from '../site/judge.js';

test('여섯 가지 배치 모두 한 잔만 다르고, 다른 잔은 세 자리에 고르게 온다', () => {
  assert.equal(new Set(SETS).size, 6); const seats = [0, 0, 0];
  for (const s of SETS) { const i = odd(s); seats[i]++; assert.equal([...s].filter(c => c === s[i]).length, 1); }
  assert.deepEqual(seats, [2, 2, 2]);
});
test('섞기는 치우치지 않는다', () => {
  const seen = {}; for (const s of deal(60000)) seen[s] = (seen[s] || 0) + 1;
  for (const s of SETS) assert.ok(Math.abs(seen[s] - 10000) < 500, `${s} ${seen[s]}`);
});
test('찍어서 맞힐 확률: 27가지를 모두 세어 본 값과 같다', () => {
  const all = []; for (let i = 0; i < 27; i++) all.push([i % 3, Math.floor(i / 3) % 3, Math.floor(i / 9)].filter(x => x === 0).length);
  for (const k of [0, 1, 2, 3]) assert.ok(Math.abs(luck(k) - all.filter(n => n >= k).length / 27) < 1e-12);
});
test('맞힌 수와 좋아한 물', () => {
  const r = [{ set: 'AAB', pick: 2 }, { set: 'BAB', pick: 1 }, { set: 'ABB', pick: 0 }];
  assert.equal(hits(r), 3); assert.equal(liked(r, 'odd'), 'A'); assert.equal(liked(r, 'same'), 'B'); assert.equal(liked(r, null), null);
  r[0].pick = 0; assert.equal(hits(r), 2); assert.equal(liked(r, 'odd'), null, '다 맞히지 못했으면 취향을 말하지 않는다');
});
test('견주기와 계산', () => {
  assert.equal(versus(32, [9.7, 18.1]), 'less'); assert.equal(versus(32, [79.7, 130.3]), 'more'); assert.equal(versus(32, [32, 40]), 'even'); assert.equal(versus(32, [20, 32]), 'even');
  assert.deepEqual(year(6, 1000, 1310), { bottles: 312, paid: 312000, tap: 817 });
  assert.equal(josa('삼다수', '은/는'), '삼다수는'); assert.equal(josa('강남구 수돗물', '과/와'), '강남구 수돗물과'); assert.equal(josa('아이시스 8.0', '을/를'), '아이시스 8.0을'); assert.equal(span([38, 38]), '38.0');
});
test('주문을 쉰 날과 생수가 떨어지는 날', () => {
  const plan = { from: '2026-12-29', per: 6, price: 1000 };
  assert.deepEqual(rested(plan, '2026-12-29'), { days: 0, bottles: 0, won: 0 }); assert.deepEqual(rested(plan, '2027-01-05'), { days: 7, bottles: 6, won: 6000 });
  assert.deepEqual(rested(plan, '2026-12-31'), { days: 2, bottles: 1, won: 1000 }, '다 마시지 않은 병은 세지 않는다'); assert.deepEqual(rested({ from: '2026-12-29' }, '2027-01-20'), { days: 22, bottles: 0, won: 0 }, '병 수를 적지 않아도 날은 센다');
  assert.equal(rested(plan, '2026-12-01').days, 0, '시계를 되돌려도 음수가 되지 않는다');
  assert.equal(runsOut(12, 6, '2026-12-25'), '2027-01-08'); assert.equal(later('2028-02-28', 2), '2028-03-01'); assert.equal(korean('2027-01-08'), '2027년 1월 8일'); assert.equal(korean('2027-01-08', false), '1월 8일');
});
