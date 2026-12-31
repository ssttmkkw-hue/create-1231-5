// 把三份盲评合成一张表：node test/blind/merge.js。三人各给 强2 弱1 无0，合计 0–6。
// 5 分以上算强（4 分时原表也说强就算强）；2–4 分，或 1 分而原表也认，算弱；其余不沾边。
const fs = require('fs'), path = require('path'), D = require('./原表.js');
const read = f => { const o = {}; for (const line of ['', '2'].flatMap(k => fs.readFileSync(path.join(__dirname, f + k + '.txt'), 'utf8').trim().split('\n'))) { const i = line.indexOf(':'), [a, b = ''] = line.slice(i + 1).split('|'), m = o[line.slice(0, i).trim()] = {}; for (const w of b.trim().split(/\s+/)) if (w) m[w] = 1; for (const w of a.trim().split(/\s+/)) if (w) m[w] = 2; } return o; };
const R = ['甲', '乙', '丙'].map(read);
// 三位评审都说含糊，或几乎没有词可配的，不收
const DROP = ['长着眼睛', '越用越旧', '晃来晃去', '送人有面子', '一吹就有动静', '李白也见过', '圣诞老人也需要', '会变样子', '小时候画过'];
module.exports = { R, sum: (t, w) => R.reduce((n, r) => n + (r[t][w] || 0), 0), grade: (t, w, old) => { const s = R.reduce((n, r) => n + (r[t][w] || 0), 0); return s >= 5 || (s === 4 && old === 2) ? 2 : s >= 2 || (s && old) ? 1 : 0; } };
if (require.main === module) {
  const M = module.exports, c = {}; let out = '';
  for (const t in R[0]) {
    if (DROP.includes(t)) continue;
    const g = [[], [], []], up = [], down = [];
    for (const w of D.WORDS) { const o = (D.TAGS[t] || {})[w] || 0, n = M.grade(t, w, o); g[n].push(w); c[o + '→' + n] = (c[o + '→' + n] || 0) + 1; if (n > o) up.push(w + o + n); if (n < o) down.push(w + o + n); }
    out += `${t}: ${g[2].join(' ')}${g[1].length ? ' | ' + g[1].join(' ') : ''}\n`;
    if (process.argv[2]) console.log(t, '升', up.join(' '), '降', down.join(' '));
  }
  console.log(process.argv[2] ? c : out);
}
