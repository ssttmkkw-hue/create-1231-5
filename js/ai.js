// 内置 AI。只吃 Engine.view 给的东西。
(function (root) {
const E = typeof module !== 'undefined' ? require('./engine.js') : root.Engine;
// slip: 看走眼的程度；trust: 用多少历史推理；greed: 多在意别被截
const LV = { easy: { slip: 0.6, trust: 0.2, greed: 0.15 }, normal: { slip: 0.36, trust: 0.75, greed: 0.6 }, hard: { slip: 0.12, trust: 1, greed: 0.9 } };
// 性格：老锚求稳，海带爱赌，阿桨稍微敢一点
const BOLD = [0, 0.2, -0.3, 0.5];
const mood = v => { const d = v.score[1 - v.me] - v.score[v.me]; return (BOLD[v.seat] + (d >= 3 ? 0.6 : d <= -4 ? -0.3 : 0)) * (v.seat > 1 && v.level === 'hard' ? 0.4 : 1); };
const lv = (v, ally) => ally ? LV.normal : LV[v.level] || LV.normal;

// 每只箱子像货的程度；自己人排除空箱和已经开过的
function weights(v, k) {
  const own = v.me === v.side, B = v.belief[v.side], o = {};
  for (const w of v.board) o[w] = own ? (v.empty.includes(w) || v.opened.includes(w) ? 0 : E.fit(v.clue, w)) : E.fit(v.clue, w) * (1 - (k.trust * B[w] + (1 - k.trust) * E.PRIOR));
  return o;
}
function guess(v, ally, r = Math.random) {
  const k = lv(v, ally), o = weights(v, k);
  let best = null, bs = -1e9;
  // 只在差不多贴切的箱子之间犹豫，不会乱开
  for (const w of v.board) if (o[w] > 0) { const s = Math.log(o[w]) + (r() * 2 - 1) * k.slip * 1.6 + r() * 0.05; if (s > bs) { bs = s; best = w; } }
  // 越贴的越可能是，所以按平方算把握
  const sum = v.board.reduce((n, w) => n + o[w] * o[w], 0), rivals = v.board.filter(w => w !== best && o[w] >= o[best] * 0.9 && o[w] > 0.1);
  return { w: best, sure: o[best] * o[best] / sum, rivals };
}
// 开对第一箱之后：再赌一箱，还是收手
function more(v, ally, r = Math.random) {
  const g = guess(v, ally, r), my = v.score[v.me] + E.PAY.half, foe = v.score[1 - v.me];
  let go = g.sure + (r() - 0.5) * lv(v, ally).slip * 0.4 > E.PAY.half / E.PAY.both - mood(v) * 0.15;
  if (v.turn === v.total - 1) go = my <= foe ? true : my > foe + E.CUT ? false : go;
  return Object.assign(g, { go });
}
function clue(v, ally, r = Math.random) {
  const k = lv(v, ally);
  let best = null, bs = -9;
  for (const t of v.hand) for (const n of v.recutNow ? [1] : [1, 2]) {
    // 说两箱，就得两箱都沾边
    if (n === 2 && v.targets.some(w => E.fit(t, w) < 0.3)) continue;
    const q = E.odds(v.board, w => v.empty.includes(w), v.belief[v.side], t, v.targets, n);
    const s = E.value(n, Object.assign({}, q, { foe: q.foe * k.greed })) + (n === 2 ? mood(v) : 0) + r() * k.slip * 0.8;
    if (s > bs) { bs = s; best = Object.assign({ clue: t, count: n }, q); }
  }
  return best;
}
// 空箱露底太多就改约定
const wantRecut = (v, ally) => !v.recut[v.side] && v.turn >= 4 && v.turn < v.total - 2 && v.empty.filter(w => v.belief[v.side][w] > 0.62).length >= (lv(v, ally).trust < 0.5 ? 4 : 3);
const A = { guess, more, clue, wantRecut, weights, LV };
if (typeof module !== 'undefined') module.exports = A; else root.AI = A;
})(this);
