// 规则。状态是一份 JSON，界面和测试共用。
// side 0 = 你们（红帆），1 = 对手（青锚）。座位：side*2+0/1。
(function (root) {
const D = typeof module !== 'undefined' ? require('./data.js') : root.Data;
const SIZE = 16, EMPTY = 7, HAND = 6, ROUNDS = 5, PRIOR = EMPTY / SIZE;
const other = s => 1 - s;
const pick = (a, r) => a[Math.floor(r() * a.length)];
const shuffle = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const level = (tag, w) => D.TAGS[tag][w] || 0;
const WEIGHT = [0.02, 0.5, 1];
// 一张吆喝和一个词有多贴
const fit = (clue, w) => WEIGHT[level(clue, w)];
// 喊一箱：开对 3 分。喊两箱：开对一箱收手 2 分，两箱全对 5 分，第二箱开错前功尽弃。截中 2 分
const PAY = { one: 3, half: 2, both: 5 }, CUT = 2;
const pay = (n, hits) => !hits ? 0 : n === 1 ? PAY.one : hits === 2 ? PAY.both : PAY.half;

function create(opt, r = Math.random) {
  const first = opt && opt.first != null ? opt.first : 0;
  const S = { v: 2, level: (opt && opt.level) || 'normal', first, board: [], empty: [[], []], belief: [{}, {}], turn: 0,
    score: [0, 0], recut: [false, false], seen: [], tags: [], log: [], phase: 'clue', targets: [], hand: [], clue: null, count: 0, foePick: null, opened: [], done: false, extra: false };
  // 挑一副“吆喝容易沾到好几箱”的词
  let best = null, bs = -1;
  for (let k = 0; k < 120; k++) {
    const b = shuffle(D.WORDS, r).slice(0, SIZE), s = richness(b);
    if (s > bs) { bs = s; best = b; }
  }
  S.board = best; S.seen = best.slice();
  for (const s of [0, 1]) {
    S.empty[s] = shuffle(best, r).slice(0, EMPTY);
    for (const w of best) S.belief[s][w] = PRIOR;
  }
  deal(S, r);
  return S;
}
function richness(b) {
  let s = 0;
  for (const t in D.TAGS) { const n = b.filter(w => level(t, w) === 2).length; if (n >= 3) s += n > 7 ? 2 : [1, 2.5, 4, 4, 3][n - 3]; }
  return s;
}
const side = S => (S.turn + S.first) % 2;
const round = S => Math.floor(S.turn / 2);
const total = S => (S.extra ? ROUNDS + 1 : ROUNDS) * 2;
// 第一回合由搭档吆喝、你来开箱，之后轮换
const giver = S => side(S) * 2 + (round(S) % 2 ? 0 : 1);

function deal(S, r) {
  const s = side(S);
  Object.assign(S, { phase: 'clue', clue: null, count: 0, foePick: null, opened: [], done: false, recutNow: false });
  let bs = -99;
  const cover = t => S.board.filter(w => level(t, w)).length;
  const usable = Object.keys(D.TAGS).filter(t => !S.tags.slice(-8).includes(t) && S.board.some(w => level(t, w) === 2));
  const cand = S.board.filter(w => !S.empty[s].includes(w)), out = w => S.empty[s].includes(w);
  // 发一手有取舍的牌：喊一箱较稳，喊两箱多半有别的箱子搅局；沾边的箱子多，对手才不好截
  const wide = shuffle(usable, r).sort((a, b) => cover(b) - cover(a)).slice(0, 26), aim = 0.35 + 0.6 * r(), safe = 0.75 + 0.25 * r();
  for (let k = 0; k < 60; k++) {
    const T = shuffle(cand, r).slice(0, 2);
    const both = wide.filter(t => T.every(w => level(t, w) > 0)), yes = wide.filter(t => T.some(w => level(t, w) === 2) && !both.includes(t));
    if (!both.length || !yes.length) continue;
    let h = shuffle(both, r).slice(0, 2); h = h.concat(shuffle(yes, r).slice(0, 4 - h.length));
    h = h.concat(shuffle(usable.filter(t => !h.includes(t)), r).slice(0, HAND - h.length));
    const best = n => h.map(t => odds(S.board, out, S.belief[s], t, T, n)).reduce((a, q) => value(n, q) > value(n, a) ? q : a);
    const a = best(1), b = best(2), v = -2 * Math.abs(b.p1 * b.p2 - aim) - Math.abs(a.p1 - safe) - 1.5 * (a.foe + b.foe) - 0.4 * Math.abs(value(1, a) - value(2, b));
    if (v > bs) { bs = v; S.targets = T; S.hand = shuffle(h, r); }
  }
}
// 这么喊，搭档开对第一箱、第二箱和对手截中的机会。对手一侧只用公开信息。
function odds(board, isEmpty, belief, clue, T, n) {
  const m = {}, f = {}; let ms = 0, fs = 0;
  for (const w of board) { const x = fit(clue, w); ms += m[w] = isEmpty(w) ? 0 : x * x; fs += f[w] = x * (1 - belief[w]); }
  const [a, b] = T.slice().sort((x, y) => m[y] - m[x]);
  return { p1: (m[a] + m[b]) / ms, p2: n === 2 ? m[b] / (ms - m[a]) : 0, foe: (f[a] + f[b]) / (fs || 1) };
}
// 大约能净赚几分
const value = (n, q) => (n === 1 ? PAY.one * q.p1 : q.p1 * Math.max(PAY.half, PAY.both * q.p2)) - CUT * q.foe;

function giveClue(S, clue, n) {
  if (S.phase !== 'clue' || !S.hand.includes(clue) || (n !== 1 && n !== 2) || (n === 2 && S.recutNow)) return false;
  S.clue = clue; S.count = n; S.tags.push(clue); S.phase = 'guess';
  return true;
}
// 改约定：每队每局一次，吆喝前把最露底的三只空箱换掉；这一回合只能喊一箱
function recut(S, r = Math.random) {
  const s = side(S);
  if (S.phase !== 'clue' || S.recut[s]) return null;
  const out = S.empty[s].slice().sort((a, b) => S.belief[s][b] - S.belief[s][a]).slice(0, 3);
  const inn = shuffle(S.board.filter(w => !S.empty[s].includes(w) && !S.targets.includes(w)), r).slice(0, 3);
  S.empty[s] = S.empty[s].filter(w => !out.includes(w)).concat(inn);
  S.recut[s] = true; S.recutNow = true;
  for (const w of S.board) S.belief[s][w] = 0.4 * S.belief[s][w] + 0.6 * PRIOR;
  return { out, inn };
}
// 对手先押一箱，押完自己人才开
function intercept(S, w) {
  if (S.phase !== 'guess' || S.foePick || !S.board.includes(w)) return false;
  S.foePick = w; return true;
}
function open(S, w) {
  if (S.phase !== 'guess' || !S.foePick || S.done || !S.board.includes(w) || S.opened.includes(w) || S.empty[side(S)].includes(w)) return null;
  const hit = S.targets.includes(w);
  S.opened.push(w); S.done = !hit || S.opened.length === S.count;
  return hit ? 'hit' : 'miss';
}
function stop(S) {
  if (S.phase !== 'guess' || S.done || !S.opened.length) return false;
  return S.done = true;
}
function resolve(S, r = Math.random) {
  if (S.phase !== 'guess' || !S.done) return null;
  const s = side(S), o = other(s), T = S.targets.slice(), hits = S.opened.filter(w => T.includes(w)), miss = S.opened.find(w => !T.includes(w)) || null;
  const foeHit = T.includes(S.foePick), gain = [0, 0];
  gain[s] = miss ? 0 : pay(S.count, hits.length);
  gain[o] = foeHit ? CUT : 0;
  S.score[0] += gain[0]; S.score[1] += gain[1];
  const near = S.board.filter(w => fit(S.clue, w) >= 0.3);
  const rec = { turn: S.turn, side: s, giver: giver(S), clue: S.clue, count: S.count, targets: T, opened: S.opened.slice(), hits, miss, foe: S.foePick, foeHit,
    gain, near, board: S.board.slice(), empties: S.empty[s].slice(), recut: S.recutNow, score: S.score.slice() };
  // 公开推理：沾边却没货的，多半是空箱；自己人开错的那只，一定不是空箱
  const B = S.belief[s];
  for (const w of S.board) if (!T.includes(w)) { const f = fit(S.clue, w), k = 1 + 3 * f, od = B[w] / (1 - B[w]) * k; B[w] = Math.min(0.95, od / (1 + od)); }
  if (miss) B[miss] = 0;
  // 两箱货都搬走，各补一只新的
  rec.fresh = []; rec.newEmpty = [[], []];
  for (const t of T) {
    const rest = S.board.filter(w => w !== t); let nw = null, bs = -1;
    for (const w of shuffle(D.WORDS.filter(w => !S.seen.includes(w)), r).slice(0, 8)) { const v = richness(rest.concat(w)); if (v > bs) { bs = v; nw = w; } }
    S.board[S.board.indexOf(t)] = nw; S.seen.push(nw); rec.fresh.push(nw);
    for (const q of [0, 1]) { delete S.belief[q][t]; S.belief[q][nw] = PRIOR; }
  }
  for (const q of [0, 1]) {
    const keep = S.empty[q].filter(w => !T.includes(w)), add = shuffle(S.board.filter(w => !keep.includes(w)), r).slice(0, EMPTY - keep.length);
    S.empty[q] = keep.concat(add); rec.newEmpty[q] = add;
  }
  // 对方搬走的箱子可能正好是另一队的空箱，另一队会悄悄补一只：谁都不再是“一定不空”。
  // 对所有箱子一视同仁，不看实际补了哪只，免得漏底
  for (const w of S.board) S.belief[o][w] = Math.max(S.belief[o][w], 0.1);
  S.log.push(rec); S.phase = 'reveal';
  return rec;
}
function next(S, r = Math.random) {
  if (S.phase !== 'reveal') return;
  S.turn++;
  const d = S.score[0] - S.score[1];
  if (S.turn >= total(S) && d === 0 && !S.extra) S.extra = true;
  // 剩下的全算上也追不回来就收工
  let up = [0, 0];
  for (let t = S.turn; t < total(S); t++) { const s = (t + S.first) % 2; up[s] += PAY.both; up[1 - s] += CUT; }
  if (S.turn >= total(S) || (d > 0 && d > up[1]) || (d < 0 && -d > up[0])) { S.phase = 'over'; return; }
  deal(S, r);
}
// 各角色能看到的东西。AI 只收 view，不收 S。
function view(S, seat) {
  const me = seat >> 1, s = side(S);
  const v = { me, seat, side: s, level: S.level, board: S.board.slice(), empty: S.empty[me].slice(), belief: JSON.parse(JSON.stringify(S.belief)),
    clue: S.clue, count: S.count, opened: S.opened.slice(), recutNow: S.recutNow, total: total(S), score: S.score.slice(), turn: S.turn, recut: S.recut.slice(),
    log: S.log.map(l => { const c = Object.assign({}, l); delete c.empties; delete c.newEmpty; return c; }) };
  if (seat === giver(S)) { v.targets = S.targets.slice(); v.hand = S.hand.slice(); }
  return v;
}
const E = { SIZE, EMPTY, HAND, ROUNDS, PRIOR, create, side, round, total, giver, odds, fit, level, giveClue, PAY, CUT, value, recut, intercept, open, stop, resolve, next, view, shuffle, pick };
if (typeof module !== 'undefined') module.exports = E; else root.Engine = E;
})(this);
