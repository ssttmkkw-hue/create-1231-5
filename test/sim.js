// 自对弈：node test/sim.js [局数]。黄旗固定 normal。
const E = require('../js/engine.js'), A = require('../js/ai.js');
const N = +process.argv[2] || 2000, p = (a, b) => (100 * a / (b || 1)).toFixed(0) + '%';
for (const level of ['easy', 'normal', 'hard']) {
  const c = {}, add = (k, v = 1) => c[k] = (c[k] || 0) + +v, R = Array.from({ length: 6 }, () => [0, 0]);
  for (let i = 0; i < N; i++) {
    const S = E.create({ level, first: i % 2 });
    let lead = 0, flips = 0;
    while (S.phase !== 'over') {
      const s = E.side(S), g = E.giver(S), al = s === 0, m = g ^ 1;
      if (A.wantRecut(E.view(S, g), al)) { E.recut(S); add('recut'); }
      const q = A.clue(E.view(S, g), al); E.giveClue(S, q.clue, q.count);
      E.intercept(S, A.guess(E.view(S, (1 - s) * 2), !al).w);
      const a = A.guess(E.view(S, m), al); E.open(S, a.w); add('amb', a.rivals.length > 0);
      if (!S.done) { const x = A.more(E.view(S, m), al); if (x.go) E.open(S, x.w); else { E.stop(S); add('stop'); } }
      const rd = E.round(S), l = E.resolve(S);
      add('all'); add('n' + l.count); add('hit1_' + l.count, l.hits.length > 0); add('full', l.count === 2 && l.hits.length === 2); add('bust', l.hits.length > 0 && !!l.miss);
      add('pts' + l.count, l.gain[s] - l.gain[1 - s]); add('cut' + l.count, l.foeHit); add('near', l.near.length); add('side' + s); add('cs' + s, l.foeHit); add('own' + s, l.gain[s]);
      R[rd][0]++; R[rd][1] += l.foeHit;
      const d = Math.sign(S.score[0] - S.score[1]); if (d && lead && d !== lead) flips++; if (d) lead = d;
      E.next(S);
    }
    const d = S.score[0] - S.score[1];
    add('win', d > 0); add('tie', d === 0); add('first', (S.first ? -d : d) > 0); add('turns', S.turn); add('pts', S.score[0] + S.score[1]); add('flips', flips); add('close', Math.abs(d) <= 3);
  }
  console.log(`对手 ${level}: 黄旗胜 ${p(c.win, N)} 平 ${p(c.tie, N)} 先手胜 ${p(c.first, N)} 每局 ${(c.turns / N).toFixed(1)} 回合 总分 ${(c.pts / N).toFixed(1)} 差三分内 ${p(c.close, N)} 反超 ${(c.flips / N).toFixed(1)} 次 改约定 ${(c.recut / N).toFixed(1)}`);
  console.log(`  喊两箱 ${p(c.n2, c.all)}；第一箱开对 喊一箱时 ${p(c.hit1_1, c.n1)} 喊两箱时 ${p(c.hit1_2, c.n2)}；喊两箱里 全中 ${p(c.full, c.n2)} 收手 ${p(c.stop, c.n2)} 赔光 ${p(c.bust, c.n2)}；净得分 ${(c.pts1 / c.n1).toFixed(2)} / ${(c.pts2 / c.n2).toFixed(2)}`);
  console.log(`  开箱时有同样贴的箱子 ${p(c.amb, c.all)}；沾边 ${(c.near / c.all).toFixed(1)}；被截 一箱 ${p(c.cut1, c.n1)} 两箱 ${p(c.cut2, c.n2)} 黄 ${p(c.cs0, c.side0)} 蓝 ${p(c.cs1, c.side1)}；逐轮被截 ${R.filter(q => q[0]).map(q => p(q[1], q[0])).join(' ')}`);
}
