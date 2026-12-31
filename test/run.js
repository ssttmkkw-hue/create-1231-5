const assert = require('assert'), D = require('../js/data.js'), E = require('../js/engine.js'), A = require('../js/ai.js');
let n = 0; const t = (name, f) => { f(); n++; console.log('✓ ' + name); };
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
function turn(S, r, chk) {
  const s = E.side(S), g = E.giver(S);
  if (A.wantRecut(E.view(S, g), true)) E.recut(S, r);
  const c = A.clue(E.view(S, g), true, r), o = (1 - s) * 2; assert(E.giveClue(S, c.clue, c.count));
  assert(E.intercept(S, A.guess(E.view(S, o), true, r).w));
  assert(E.open(S, A.guess(E.view(S, g ^ 1), true, r).w));
  if (!S.done) { const x = A.more(E.view(S, g ^ 1), true, r); assert(x.go ? E.open(S, x.w) : E.stop(S)); }
  const l = E.resolve(S, r); if (chk) chk(l, S); return l;
}
t('词库：无重复，吆喝里的词都在词库', () => {
  assert.equal(new Set(D.WORDS).size, D.WORDS.length);
  for (const line of D.RAW.trim().split('\n')) {
    const ws = line.slice(line.indexOf(':') + 1).replace('|', ' ').trim().split(/\s+/);
    for (const w of ws) assert(D.WORDS.includes(w), line.split(':')[0] + ' 里的 ' + w);
    assert.equal(new Set(ws).size, ws.length, line.split(':')[0] + ' 有重复');
  }
  for (const w of D.WORDS) assert(Object.values(D.TAGS).filter(m => m[w] === 2).length >= 1 && Object.values(D.TAGS).filter(m => m[w]).length >= 3, w + ' 的吆喝太少');
});
t('整局规则：300 局状态始终合法', () => {
  for (let i = 1; i <= 300; i++) {
    const r = rng(i * 7919), S = E.create({ first: i % 2 }, r); let k = 0;
    while (S.phase !== 'over') {
      assert.equal(new Set(S.board).size, 16);
      for (const s of [0, 1]) { assert.equal(new Set(S.empty[s]).size, 7); assert(S.empty[s].every(w => S.board.includes(w))); assert.deepEqual(Object.keys(S.belief[s]).sort(), S.board.slice().sort()); }
      assert.equal(new Set(S.targets).size, 2); assert(S.targets.every(w => S.board.includes(w) && !S.empty[E.side(S)].includes(w))); assert.equal(new Set(S.hand).size, 6); assert(S.hand.some(c => S.targets.some(w => E.level(c, w) === 2)));
      const before = S.score.slice();
      turn(S, r, l => { assert.equal(l.gain[l.side], l.miss ? 0 : l.count === 1 ? 3 : l.hits.length === 2 ? 5 : 2); assert.equal(l.gain[1 - l.side], l.foeHit ? 2 : 0); assert.deepEqual(S.score, before.map((x, j) => x + l.gain[j])); });
      E.next(S, r); assert(++k <= 12);
    }
  }
});
t('非法操作被拒绝', () => {
  const S = E.create({}, rng(5)), s = E.side(S), h = S.hand;
  assert(!E.giveClue(S, null, 1)); assert(!E.giveClue(S, h[0], 3)); assert(!E.giveClue(S, '没有的', 1)); assert(!E.intercept(S, S.board[0]));
  assert(E.recut(S)); assert.equal(E.recut(S), null); assert(S.targets.every(w => !S.empty[s].includes(w)));
  assert(E.giveClue(S, h[0], 1));
  const [a, b] = S.targets;
  assert.equal(E.open(S, a), null, '对手没押，不能开'); assert(E.intercept(S, b)); assert(!E.intercept(S, a)); assert(!E.stop(S), '一箱没开不能收手');
  assert.equal(E.open(S, S.empty[s][0]), null); assert.equal(E.open(S, '没有的'), null); assert.equal(E.resolve(S), null);
  assert.equal(E.open(S, a), 'hit'); assert.equal(E.open(S, b), null, '喊一箱只能开一箱'); assert.deepEqual(E.resolve(S).gain.slice().sort(), [2, 3]);
});
t('喊两箱：收手 2 分，全中 5 分，第二箱开错归零', () => {
  for (const [how, pts] of [['stop', 2], ['hit', 5], ['miss', 0]]) {
    const S = E.create({}, rng(11)), s = E.side(S), [a, b] = S.targets, bad = S.board.find(w => !S.targets.includes(w) && !S.empty[s].includes(w));
    E.giveClue(S, S.hand[0], 2); E.intercept(S, bad); E.open(S, a); how === 'stop' ? E.stop(S) : E.open(S, how === 'hit' ? b : bad);
    const l = E.resolve(S); assert.equal(l.gain[s], pts); assert.equal(l.gain[1 - s], 0); assert(!S.board.includes(a) && !S.board.includes(b));
  }
});
t('不漏底：换掉隐藏信息，别人看到的完全一样', () => {
  for (let i = 1; i <= 60; i++) {
    const r = rng(i * 104729), S = E.create({}, r);
    for (let k = 0; k < i % 8 && S.phase !== 'over'; k++) { turn(S, r); E.next(S, r); }
    if (S.phase === 'over') continue;
    E.giveClue(S, S.hand[0], 2);
    const s = E.side(S), foe = (1 - s) * 2, mate = E.giver(S) ^ 1, a = JSON.stringify(E.view(S, foe)), m = JSON.stringify(E.view(S, mate));
    const X = JSON.parse(JSON.stringify(S)); X.targets = ['换了']; X.hand = ['换了']; X.foePick = '换了'; assert.equal(JSON.stringify(E.view(X, mate)), m, '搭档看到了货');
    X.empty[s] = ['换了']; X.log.forEach(l => { l.empties = ['换了']; l.newEmpty = [['换了'], ['换了']]; }); assert.equal(JSON.stringify(E.view(X, foe)), a, '对手看到了空箱');
  }
});
t('不漏底：结算后的公开推理与真实空箱无关', () => {
  for (let i = 1; i <= 60; i++) {
    const S = E.create({}, rng(i * 31)); E.giveClue(S, S.hand[0], 2);
    const s = E.side(S), o = 1 - s, X = JSON.parse(JSON.stringify(S));
    X.empty[o] = S.board.filter(w => !S.empty[o].includes(w)).slice(0, 7);
    for (const Z of [S, X]) { E.intercept(Z, Z.board[0]); E.open(Z, Z.targets[0]); E.stop(Z); E.resolve(Z, rng(9)); }
    assert.deepEqual(X.belief, S.belief);
  }
});
t('AI 说两箱时，两箱都沾边', () => {
  let two = 0;
  for (let i = 1; i <= 80; i++) for (const level of ['easy', 'hard']) { const r = rng(i * 919), S = E.create({ level }, r); while (S.phase !== 'over') { const c = A.clue(E.view(S, E.giver(S)), false, r); if (c.count === 2) { two++; assert(S.targets.every(w => E.fit(c.clue, w) >= 0.3)); } turn(S, r); E.next(S, r); } }
  assert(two > 100);
});
t('每一手牌都有像样的喊法', () => {
  let bad = 0, all = 0;
  for (let i = 1; i <= 200; i++) { const r = rng(i * 733), S = E.create({}, r); while (S.phase !== 'over') { const c = A.clue(E.view(S, E.giver(S)), true, r); all++; if (c.p1 < 0.5) bad++; turn(S, r); E.next(S, r); } }
  assert(bad / all < 0.1, `没有好喊法的占 ${bad}/${all}`);
});
t('每处勉强算都有一句理由，也没有多余的', () => {
  const W = require('../js/why.js');
  for (const c in D.TAGS) for (const w in D.TAGS[c]) if (D.TAGS[c][w] === 1) assert(W[c] && W[c][w], c + ' × ' + w + ' 没理由'); 
  for (const c in W) for (const w in W[c]) { assert.equal(D.TAGS[c][w], 1, c + ' × ' + w + ' 多余'); assert(W[c][w].length <= 18, W[c][w] + ' 太长'); }
});
t('玩家把勉强的全否了，照样能打', () => {
  const keep = JSON.stringify(D.TAGS);
  for (const c in D.TAGS) for (const w in D.TAGS[c]) if (D.TAGS[c][w] === 1) delete D.TAGS[c][w];
  for (let i = 1; i <= 60; i++) { const r = rng(i * 577), S = E.create({}, r); while (S.phase !== 'over') { assert(S.targets.length === 2 && S.targets.every(w => S.board.includes(w)) && S.hand.length === 6); turn(S, r); E.next(S, r); } }
  Object.assign(D.TAGS, JSON.parse(keep));
});
console.log(n + ' 组通过');
