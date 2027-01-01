// Rules of the three cups. No screen here, so tests can run it in Node.
export const SETS = ['AAB', 'ABA', 'BAA', 'BBA', 'BAB', 'ABB']; // A tap water, B bottled
export const ROUNDS = 3;

const dice = n => { const top = 256 - 256 % n, one = new Uint8Array(1); do crypto.getRandomValues(one); while (one[0] >= top); return one[0] % n; };
/** Every round is drawn on its own, so a guess is right one time in three whatever came before. */
export const deal = (rounds = ROUNDS, roll = dice) => Array.from({ length: rounds }, () => SETS[roll(SETS.length)]);
export const odd = set => [0, 1, 2].find(i => set.indexOf(set[i]) === set.lastIndexOf(set[i]));
export const hits = rounds => rounds.filter(r => r.pick === odd(r.set)).length;

const choose = (n, k) => k ? choose(n - 1, k - 1) * n / k : 1;
/** How often pure guessing gets this many right, or more. */
export const luck = (right, rounds = ROUNDS) => { let p = 0; for (let k = right; k <= rounds; k++) p += choose(rounds, k) * (1 / 3) ** k * (2 / 3) ** (rounds - k); return p; };

/** Which water they liked, or null. Liking says nothing unless every round was right. */
export function liked(rounds, taste) {
  const last = rounds.at(-1); if (hits(rounds) < rounds.length || !taste) return null;
  const picked = last.set[last.pick]; return taste === 'odd' ? picked : picked === 'A' ? 'B' : 'A';
}

/** tap is one measured sum; water is what the label allows, [least, most]. */
export const versus = (tap, [lo, hi]) => hi < tap ? 'less' : lo > tap ? 'more' : 'even';

export function year(perWeek, price, tariff) {
  const bottles = Math.round(perWeek * 52), litres = bottles * 2; return { bottles, paid: Math.round(bottles * price), tap: Math.round(litres / 1000 * tariff) };
}

const at = day => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d); };
const iso = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
export const today = () => iso(new Date());
export const later = (day, n) => { const d = at(day); d.setDate(d.getDate() + n); return iso(d); };
export const korean = (day, years = true) => { const [y, m, d] = day.split('-').map(Number); return `${years ? y + '년 ' : ''}${m}월 ${d}일`; };
/** What an order put off since plan.from has saved: whole bottles that would be empty by now. */
export function rested(plan, now) { const days = Math.max(0, Math.round((at(now) - at(plan.from)) / 864e5)), bottles = Math.floor(days * (plan.per || 0) / 7); return { days, bottles, won: bottles * (plan.price || 0) }; }
/** The day the last bottle is empty. */
export const runsOut = (left, perWeek, now) => later(now, Math.floor(left / perWeek * 7));

const closed = word => { const c = word.codePointAt(word.length - 1); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 > 0 : /[013678]$/.test(word); };
export const josa = (word, pair) => word + pair.split('/')[closed(word) ? 0 : 1];
export const span = ([lo, hi]) => lo === hi ? lo.toFixed(1) : `${lo.toFixed(1)}~${hi.toFixed(1)}`;
