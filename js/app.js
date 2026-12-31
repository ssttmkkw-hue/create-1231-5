(function () {
const E = Engine, A = AI, $ = s => document.querySelector(s), app = $('#app'), sheet = $('#sheet');
const KEY = 'kongxiang.save', PREF = 'kongxiang.pref';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
// 座位 0 你，1 阿桨，2 老锚，3 海带
const NAME = ['你', '阿桨', '老锚', '海带'], TEAM = ['黄旗', '蓝锚'];
const LOOK = [['#f3c99b', '#f2b63c', 'M4 15Q20 2 36 15Z'], ['#d99a68', '#e9e1cf', 'M9 14Q20 3 31 14L37 17H3Z'], ['#e8b48a', '#2f5f8a', 'M8 15V7H32V15Z'], ['#f0c6a4', '#4f8f6a', 'M6 20Q4 4 20 5T34 20L30 13H10Z']];
const face = i => { const [skin, hat, d] = LOOK[i]; return `<svg class="face" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="${i < 2 ? '#7a5a1e' : '#1b4c7a'}"/><circle cx="20" cy="22" r="13" fill="${skin}"/><circle cx="15" cy="21" r="1.9" fill="#2a1a0c"/><circle cx="25" cy="21" r="1.9" fill="#2a1a0c"/><path d="${i === 2 ? 'M14 27Q17 24 20 27Q23 24 26 27Q20 31 14 27' : 'M15 27Q20 31 25 27'}" fill="${i === 2 ? '#5b3a22' : 'none'}" stroke="#5b3a22" stroke-width="1.6" stroke-linecap="round"/><path d="${d}" fill="${hat}"/></svg>`; };
let pref = Object.assign({ level: 'easy', hint: true, sound: true, seen: false, no: [], win: 0, lose: 0, tie: 0 }, store.get(PREF));
let S = null, U = null, tok = 0;
const fresh = () => ({ sel: null, card: null, why: null, last: null, thought: null, dare: null, sus: [], talk: [], asked: false, note: '', isNew: [] });
const save = () => store.set(KEY, S && S.phase !== 'over' ? { S, U } : null);
const later = (f, ms) => { const t = tok; setTimeout(() => t === tok && f(), window.FAST ? 5 : ms); };
const say = (i, t) => U.talk.push([i, t]);
const one = a => a[Math.floor(Math.random() * a.length)];
const q = w => `「${w}」`, list = a => a.map(q).join('');
const lineHTML = ([i, t]) => `<div class="line">${face(i)}<p>${t}</p></div>`;
const shout = (c, n) => `<div class="shout ${c.length > 6 ? "long" : ""}">${c}<i>${n === 2 ? '两箱' : '一箱'}</i></div>`;

// 旧版规则的存档接不上，直接作废
const saved = () => { const s = store.get(KEY); return s && s.S && s.S.v === 3 ? s : null; };
// 凭什么算沾边；不服的记在 pref.no，从下一局起双方都不再这么用
const why = (c, w) => { const n = E.level(c, w); return n === 2 ? '一听就是它，没得争。' : n ? Why[c][w] + '。' : '这个不沾边。'; };
const veto = no => { for (const c in Why) for (const w in Why[c]) if (no.includes(c + '|' + w)) delete Data.TAGS[c][w]; else Data.TAGS[c][w] = 1; };

/* ---------- 首页 ---------- */
function home() {
  tok++;
  const sv = saved();
  app.innerHTML = `<div class="home"><div><h1>空箱计</h1><p class="sub">一嗓子全码头都听见<br>只有自己人知道哪几箱是空的</p></div>
  <div class="pier">${[['蜜蜂', 1], ['风筝', 1], ['火箭', 0], ['蝙蝠', 1]].map(([w, e]) => `<div class="crate ${e ? 'empty' : 'goods'}"><span>${w}</span><i class="tag g">${e ? '空' : '货'}</i></div>`).join('')}</div>
  <div class="stack"><div class="seg" role="group" aria-label="对手难度">${[['easy', '对手新手'], ['normal', '对手老练'], ['hard', '对手精明']].map(([k, n]) => `<button data-a="lv" data-v="${k}" class="${pref.level === k ? 'on' : ''}">${n}</button>`).join('')}</div>
  ${sv ? '<button class="btn main" data-a="resume">接着上一局</button><button class="btn" data-a="start">重新开一局</button>' : '<button class="btn main" data-a="start">开局</button>'}
  <button class="btn" data-a="learn">一分钟学会</button></div>
  <p style="font-size:13px;opacity:.8">你和阿桨 对 老锚和海带${pref.win + pref.lose + pref.tie ? `　战绩 ${pref.win} 胜 ${pref.lose} 负${pref.tie ? ` ${pref.tie} 平` : ''}` : ''}</p></div>`;
}
function start() {
  veto(pref.no);
  S = E.create({ level: pref.level, first: pref.nextFirst || 0 });
  S.no = pref.no.slice(); U = fresh(); pref.nextFirst = 1 - (pref.nextFirst || 0); store.set(PREF, pref);
  go();
}

/* ---------- 流程：每一步都只看 S，刷新后能接着走 ---------- */
const isMine = () => E.side(S) === 0, iGive = () => E.giver(S) === 0, iOpen = () => E.giver(S) === 1;
const opener = () => E.giver(S) ^ 1;
function go() {
  tok++; save(); render();
  if (S.phase === 'over') return over();
  if (S.phase === 'clue' && !iGive()) return later(aiClue, 1500);
  if (S.phase !== 'guess') return;
  if (S.done) return later(finish, 1200);
  if (isMine() && !S.foePick) return iOpen() ? foeLock() : later(foeLock, 900);
  if (S.foePick && !iOpen()) return later(aiOpen, S.opened.length ? 1500 : 1100);
}
function aiClue() {
  const g = E.giver(S), ally = g < 2;
  if (A.wantRecut(E.view(S, g), ally)) doRecut(g);
  const c = A.clue(E.view(S, g), ally); E.giveClue(S, c.clue, c.count);
  U.sel = null; U.card = null; sfx('shout');
  if (ally) say(1, S.count === 2 ? one(['两箱都在这句里，信得过我就开。', '两箱一起走！拿不准第二箱就收手。']) : one(['就一箱，看准了再开。', '想想咱们的空箱。', '不多说，多说对面就懂了。']));
  else say(g ^ 1, S.count === 2 ? one(['两箱？胆子不小。', '好家伙，一口气两箱。']) : one(['我听懂了，你们慢慢猜。', '嘿，这句妙。']));
  go();
}
function doRecut(g) {
  const o = E.recut(S); if (!o) return;
  if (g < 2) { U.note = `${list(o.out)}不再空，换成${list(o.inn)}`; U.isNew = o.inn; if (g) say(g, `空箱换成${list(o.inn)}，别记混。`); }
  else { U.note = '蓝锚改了约定，有三只空箱换了'; say(g, '他们摸到咱们的底了，换三只空箱。'); }
}
// 我们的货：对手先押一箱，押的是哪箱到揭晓才亮
function foeLock() {
  const f = A.guess(E.view(S, 2), false); E.intercept(S, f.w);
  if (iGive()) say(2, f.sure > 0.5 ? one(['喊这么直，谢了。', '我押好了，稳得很。']) : one(['好几箱都像，押一箱碰碰运气。', '有空箱在里头，我闻得出来。']));
  go();
}
// 阿桨或对手逐箱开
function aiOpen() {
  const g = opener(), ally = g < 2, v = E.view(S, g);
  if (!S.opened.length) {
    const m = A.guess(v, ally);
    if (!U.thought) {
      U.thought = m.w; const r = m.rivals.filter(w => E.fit(S.clue, w) > 0.3);
      if (ally) say(1, m.sure > 0.75 ? one(['懂了，撬棍给我。', '就这一箱，不用想。']) : r.length ? `${q(m.w)}和${q(r[0])}都像……先开${q(m.w)}。` : one(['嗯……我再想想。', '大概是这个吧。']));
      else say(g, m.sure > 0.6 ? one(['知道了，开！', '自己人，不用多说。']) : one(['让我数数空箱……', '是这箱吧？']));
      save(); render(); return later(aiOpen, 1300);
    }
    openBox(U.thought); return go();
  }
  const x = A.more(v, ally);
  if (!x.go) { E.stop(S); say(g, ally ? `第二箱拿不准，${x.rivals.length ? `${q(x.w)}和${q(x.rivals[0])}都像，` : ''}收手。` : one(['见好就收。', '不赌了，走。'])); return go(); }
  if (!U.dare) { U.dare = x.w; say(g, ally ? one(['还有一箱……赌了！', '我接着开。']) : one(['再来一箱！', '怕什么，接着开。'])); save(); render(); return later(aiOpen, 1300); }
  openBox(U.dare); go();
}
function openBox(w) { sfx(E.open(S, w) === 'hit' ? 'hit' : 'miss'); U.last = w; }
function confirmPick() {
  if (!U.sel || S.phase !== 'guess' || S.done) return;
  if (iOpen()) { if (S.foePick) openBox(U.sel); } else if (!isMine() && !S.foePick) { E.intercept(S, U.sel); sfx('tick'); U.talk = []; say(1, one(['押好了，看他们开哪箱。', '盯紧了。'])); } else return;
  U.sel = null; go();
}
function finish() {
  const l = E.resolve(S); if (!l) return;
  U.talk = []; U.sel = null; U.card = null; U.last = null;
  U.sus = U.sus.filter(w => !l.targets.includes(w));
  if (l.foeHit) later(() => sfx(l.side ? 'cut' : 'miss'), 450);
  const rest = l.near.filter(w => !l.targets.includes(w)), left = l.targets.filter(w => !l.hits.includes(w));
  const odd = l.targets.find(w => E.level(l.clue, w) === 1), told = odd && `${q(odd)}嘛，${why(l.clue, odd)}`;
  if (l.side === 0) {
    const em = rest.filter(w => l.empties.includes(w)), amb = rest.filter(w => !l.empties.includes(w));
    if (l.miss) say(1, l.giver === 0 ? (l.near.includes(l.miss) ? `${q(l.miss)}也说得通啊，它又不是空箱。` : `我以为你说的是${q(l.miss)}。`) : E.fit(l.clue, l.miss) < 0.3 ? `我想的是${q(left[0])}，${q(l.miss)}离得有点远。` : `${q(l.miss)}也算沾边，怪我没喊准。`);
    else if (l.count === 2 && l.hits.length === 1) say(1, `另一箱是${q(left[0])}。${amb.length ? '不好认，收手不亏。' : '其实可以再赌一把。'}`);
    else say(1, told && l.giver ? told : em.length ? `${list(em.slice(0, 3))}也沾边，可都是咱们的空箱。` : `${list(l.hits)}最贴，没别的可选。`);
    say(2, l.foeHit ? (rest.length > 1 ? `沾边的有 ${l.near.length} 箱，让我蒙对了。` : '这句太直，想装听不懂都难。') : `我押的是${q(l.foe)}，扑空了。`);
  } else {
    if (l.miss) { U.sus = U.sus.filter(w => w !== l.miss); say(1, `他们自己开了${q(l.miss)}，说明它肯定不是空箱。`); }
    else say(1, l.foeHit ? one(['漂亮，从他们嘴里抢下来了！', '截得好，看他们那脸色。']) : rest.length ? `${list(rest.slice(0, 3))}也沾边却没货，多半是他们的空箱。` : '这回他们喊得够直，下次别放过。');
    say(l.giver, l.miss && l.hits.length ? '叫你收手你不收！' : l.miss ? '你开的什么呀……' : l.foeHit ? one(['谁走漏的风声？', '喊得太大声了……']) : told ? told : one(['承让承让。', '听见了也没用吧？']));
  }
  go();
}
function nextTurn() {
  if (S.phase !== 'reveal') return;
  const l = S.log[S.log.length - 1], t = U.sus, mineNew = l.newEmpty[0];
  E.next(S);
  U = fresh(); U.sus = t.filter(w => S.board.includes(w)); U.isNew = l.fresh.concat(mineNew);
  U.note = `新到${list(l.fresh)}` + (mineNew.length ? `；咱们的空箱补${list(mineNew)}` : '');
  if (S.phase !== 'over' && S.extra && S.turn === E.ROUNDS * 2) U.note = '打平了，加赛一轮！';
  go();
}
// 阿桨帮你想对手的空箱：只说依据，不报答案
function ask() {
  if (U.asked) return; U.asked = true;
  const v = E.view(S, 1), near = v.board.filter(w => E.fit(v.clue, w) >= 0.3), B = v.belief[1];
  const c = near.filter(w => B[w] > 0.5).sort((a, b) => B[b] - B[a])[0];
  const old = c && v.log.filter(l => l.side === 1 && l.near.includes(c)).pop();
  say(1, old ? `${q(c)}八成是空箱：他们喊${q(old.clue)}那回，它也沾边，却没货。` : near.length > 1 ? `沾边的有${list(near.slice(0, 4))}${near.length > 4 ? '……' : ''}，还摸不准。` : `我只想到${list(near)}。`);
  render();
}

/* ---------- 音效：现场合成，不用素材 ---------- */
let ac = null;
const NOTE = { tick: [[620, 0, .04, 'square']], shout: [[330, 0, .12, 'triangle'], [440, .1, .16, 'triangle']], hit: [[120, 0, .08, 'square'], [523, .1, .12, 'triangle'], [784, .2, .22, 'triangle']], miss: [[120, 0, .08, 'square'], [196, .1, .16, 'sawtooth'], [147, .24, .28, 'sawtooth']], cut: [[880, 0, .08, 'square'], [1175, .09, .2, 'square']], win: [[523, 0, .14, 'triangle'], [659, .14, .14, 'triangle'], [784, .28, .14, 'triangle'], [1047, .42, .4, 'triangle']] };
function sfx(k) {
  if (!pref.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    for (const [f, at, len, type] of NOTE[k]) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(type === 'triangle' ? .16 : .05, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); }
  } catch (e) {}
}

/* ---------- 对局画面 ---------- */
const N2 = n => n === 2 ? '两箱' : '一箱';
function headline(l) {
  if (l.side) return l.foeHit ? '截到了！' : l.miss ? (l.hits.length ? '他们贪心，赔光了' : '他们自己也开错了') : `他们运走${N2(l.hits.length)}`;
  const h = l.miss ? (l.hits.length ? '贪了一箱，前功尽弃' : '开错了') : l.hits.length === 2 ? l.foeHit ? '两箱全运走' : '两箱全运走！' : l.count === 2 ? '见好就收' : '运走一箱';
  return h + (l.foeHit ? '，被截' : '');
}
function render() {
  if (!S || S.phase === 'over') return;
  const rv = S.phase === 'reveal', l = rv ? S.log[S.log.length - 1] : null, s = rv ? l.side : E.side(S), g = rv ? l.giver : E.giver(S);
  const mine = s === 0, me = g === 0, board = rv ? l.board : S.board, empty = rv && mine ? l.empties : S.empty[0];
  const lit = pref.hint && me && S.phase === 'clue' && U.card, goods = rv ? l.targets : me ? S.targets : [], opened = rv ? l.opened : S.opened;
  const foePick = rv ? l.foe : mine ? null : S.foePick;
  const crate = w => {
    const c = ['crate'], t = [], hit = opened.includes(w) && (rv ? l.targets : S.targets).includes(w), isGoods = goods.includes(w) || hit; let who = '';
    if (mine && empty.includes(w)) { c.push('empty'); t.push('<i class="tag">空</i>'); if (!rv && S.belief[0][w] > 0.55) t.push('<i class="tag eye">露</i>'); }
    if (!mine && U.sus.includes(w)) { c.push('sus'); t.push('<i class="tag s">疑空</i>'); }
    if (isGoods) { c.push('goods'); t.push('<i class="tag g">货</i>'); }
    if (!rv && U.isNew.includes(w)) { c.push('new'); if (t.length < 1) t.push('<i class="tag n">新</i>'); }
    if (lit) { const f = E.fit(U.card, w); if (f >= 0.9) c.push('near'); else if (f >= 0.2) c.push('half'); }
    if (opened.includes(w) && !hit) { c.push('wrong'); t.push('<i class="tag w">没货</i>'); }
    if (w === U.last) c.push(hit ? 'pop' : 'no');
    if (rv) { if (isGoods) { if (!opened.includes(w)) c.push('pop'); } else if (l.near.includes(w)) c.push('near'); else if (!opened.includes(w) && w !== foePick) c.push('dim'); }
    const o = opened.includes(w), f = w === foePick;
    if (o || f) { c.push('hit'); const us = mine ? o : f, them = mine ? f : o; who = `<i class="who">${us ? '<em>我们</em>' : ''}${them ? `<em class="f${rv && mine ? ' late' : ''}">对手</em>` : ''}</i>`; }
    if (U.sel === w || U.why === w) c.push('sel');
    return `<button class="${c.join(' ')}" data-a="box" data-v="${w}"><span>${w}</span>${t.join('')}${who}</button>`;
  };
  const talk = `<div class="talk">${U.talk.map(lineHTML).join('')}</div>`;
  let call, dock;
  if (S.phase === 'clue') {
    call = me ? `<p>货在<b class="x">${list(S.targets)}</b><small>${lit && U.why ? q(U.why) + why(U.card, U.why) : lit ? '虚框＝沾边，点框＝勉强，点箱子问凭什么' : '挑一张喊。第二箱开错就全没'}</small></p>` : `<p>${NAME[g]}正在琢磨怎么喊……<small>${mine ? '这回是我们的货，斜纹的是空箱' : '他们的空箱和我们的不一样'}</small></p>`;
    dock = me ? `<div class="cards">${S.hand.map(t => `<button class="card ${U.card === t ? 'sel' : ''}" aria-pressed="${U.card === t}" data-a="card" data-v="${t}">${t}</button>`).join('')}</div>
      <div class="row calls">${S.recut[0] ? '' : '<button class="btn two" data-a="recut">改约定<small>换 3 只空箱</small></button>'}<button class="btn main two" data-a="call" data-v="1" ${U.card ? '' : 'disabled'}>喊一箱<small>3 分</small></button><button class="btn main two" data-a="call" data-v="2" ${U.card ? '' : 'disabled'}>喊两箱<small>最多 5 分</small></button></div>` : talk;
  } else if (S.phase === 'guess') {
    const mid = S.opened.length === 1 && !S.done, worth = S.count === 2 ? '两箱全中 5 分' : '开对 3 分';
    const tip = mid && iOpen() ? '再开一箱，对了 5 分，错了全没' : S.done ? '看看对手押了哪箱……' : me ? `${worth}。看阿桨的了` : mine ? `我们的货，${worth}。${S.count === 2 ? '先开哪箱？' : '开哪箱？'}` : S.foePick ? `我们押了${q(S.foePick)}，看他们开` : `他们的货。押中${S.count === 2 ? '任意' : ''}一箱得 2 分`;
    call = `<div>${shout(S.clue, S.count)}<p><small>${S.done && !mine ? '揭晓……' : tip}</small></p></div>`;
    const act = iOpen() && !S.done, cut = !mine && !S.foePick;
    dock = talk + (act || cut ? `<div class="row">${cut ? `<button class="btn" data-a="ask" ${U.asked ? 'disabled' : ''}>问阿桨</button><button class="btn" data-a="mark" ${U.sel ? '' : 'disabled'}>${U.sel && U.sus.includes(U.sel) ? '不疑了' : '标疑空'}</button>` : mid ? '<button class="btn" data-a="stop">收手，拿 2 分</button>' : ''}<button class="btn main" data-a="open" ${U.sel ? '' : 'disabled'}>${U.sel ? `${cut ? '押' : mid ? '赌' : '开'}${q(U.sel)}` : mid ? '再赌一箱' : '先选一箱'}</button></div>` : '');
  } else {
    const good = mine ? !l.miss : l.foeHit || l.miss;
    call = `<div>${shout(l.clue, l.count)}<p class="res"><b class="${good ? 'good' : 'badt'}">${headline(l)}</b><small>黄旗 +${l.gain[0]}　蓝锚 +${l.gain[1]}</small><small>虚线＝沾边。点箱子，问凭什么</small></p></div>`;
    const m = mine ? [] : l.near.filter(w => !l.targets.includes(w) && w !== l.miss && !U.sus.includes(w) && S.board.includes(w));
    const vk = U.why && E.level(l.clue, U.why) === 1 && l.clue + '|' + U.why;
    dock = `${talk}${vk ? `<button class="chip" data-a="veto" data-v="${vk}">${pref.no.includes(vk) ? '下局起不算了。点这里反悔' : '不服，下局起不算'}</button>` : m.length ? `<button class="chip" data-a="markall" data-v="${m.join(',')}">把${m.length > 3 ? `这 ${m.length} 箱` : list(m)}标成疑空</button>` : ''}<div class="row"><button class="btn main" data-a="next">继续</button></div>`;
  }
  const rd = Math.min(Math.floor((rv ? l.turn : S.turn) / 2) + 1, 6);
  const note = U.note && !U.why && !rv && S.phase === 'clue' ? `<small class="x">${U.note}</small>` : '';
  app.innerHTML = `<header class="top"><div class="sc ${mine ? 'on' : ''}"><b>${S.score[0]}</b>黄旗</div><div class="rd">${rd > 5 ? '加赛' : `第 ${rd} / 5 轮`}</div><div class="sc f ${mine ? '' : 'on'}">蓝锚<b>${S.score[1]}</b></div><button class="ico" data-a="menu">菜单</button></header>
  <section class="call ${mine ? '' : 'f'}" aria-live="polite">${face(g)}<div style="flex:1;min-width:0">${call}${note}</div><button class="ico" data-a="book">账本</button></section>
  <section class="board">${board.map(crate).join('')}</section><section class="dock">${dock}</section>`;
  U.last = null;
  const tk = $('.talk'); if (tk && !rv) tk.scrollTop = 1e4;
}
function tapBox(w, el) {
  if (S.phase === 'reveal') {
    const l = S.log[S.log.length - 1];
    U.old = U.old || U.talk; U.why = U.why === w ? null : w; sfx('tick');
    U.talk = U.why ? [[E.level(l.clue, w) && l.side ? l.giver : 1, `${q(w)}？${why(l.clue, w)}`]] : U.old; return render();
  }
  if (S.phase === 'clue' && iGive() && U.card && pref.hint) { U.why = U.why === w ? null : w; sfx('tick'); return render(); }
  if (S.phase !== 'guess' || S.done || !(iOpen() || (!isMine() && !S.foePick)) || S.opened.includes(w)) return;
  if (isMine() && S.empty[0].includes(w)) { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); return; }
  U.sel = U.sel === w ? null : w; sfx('tick'); render();
}

/* ---------- 账本、结算 ---------- */
const recHTML = (l, full) => {
  const near = l.near.filter(w => !l.targets.includes(w)), here = w => !full && S.board.includes(w) ? `<b>${w}</b>` : w;
  const mark = w => `<span class="${l.targets.includes(w) ? 'g' : 'r'}">${w}</span>`, own = l.opened.map(mark).join('、') + (l.count === 2 && l.opened.length === 1 && !l.miss ? '，收手' : ''), foe = `押 ${mark(l.foe)}`;
  return `<div class="rec"><span class="pill ${l.side ? 'f' : ''}">${NAME[l.giver]}喊</span><b>${l.clue}</b> ${N2(l.count)} → 货在<b>${l.targets.join('、')}</b>${l.recut ? '（刚改过约定）' : ''}<br>${l.side ? `他们开 ${own}；我们${foe}` : `我们开 ${own}；对手${foe}`}${near.length ? `<br>也沾边：${near.map(here).join('、')}` : ''}${full ? `<br>当时的空箱：${l.empties.join('、')}` : ''}</div>`;
};
const open = h => { sheet.innerHTML = `<div class="panel" role="dialog" aria-modal="true">${h}</div>`; sheet.hidden = false; };
const close = () => { sheet.hidden = true; sheet.innerHTML = ''; };
function book() {
  const f = S.log.filter(l => l.side === 1).reverse(), m = S.log.filter(l => l.side === 0).reverse();
  open(`<h2>账本</h2><p>沾边却没货的，多半是空箱。粗体的箱子还在场上。</p>${S.log.length ? `<div>${f.map(l => recHTML(l)).join('')}${m.map(l => recHTML(l)).join('')}</div>` : '<p>还没人喊过。</p>'}<button class="btn main" data-a="close">回去</button>`);
}
function over() {
  const d = S.score[0] - S.score[1];
  if (!S.counted) { S.counted = true; pref[d > 0 ? 'win' : d < 0 ? 'lose' : 'tie']++; store.set(PREF, pref); if (d > 0) sfx('win'); }
  const best = S.log.filter(l => !l.miss && !l.foeHit).sort((a, b) => b.gain[b.side] + b.near.length * 0.4 - a.gain[a.side] - a.near.length * 0.4)[0];
  const sum = f => S.log.reduce((n, l) => n + f(l), 0), dare = S.log.filter(l => l.side === 0 && l.opened.length === 2);
  app.innerHTML = `<div class="over"><h1 class="${d > 0 ? 'good' : d < 0 ? 'badt' : ''}">${d > 0 ? '满载而归' : d < 0 ? '被搬空了' : '平分码头'}</h1><p class="big"><span style="color:var(--us)">${S.score[0]}</span> : <span style="color:var(--foe)">${S.score[1]}</span></p>
  <div class="box">${lineHTML(d >= 0 ? [1, one(['今晚加菜！', '听见没，空箱也能立功。'])] : [2, one(['空箱多，漏洞也多。', '下回喊小点声。'])])}</div>
  ${best ? `<div class="box"><span class="pill ${best.side ? 'f' : ''}">最妙一嗓</span>${NAME[best.giver]}喊${q(best.clue)}，${best.near.length > 1 ? `${best.near.length} 箱都沾边，` : ''}只有自己人开对${list(best.hits)}</div>` : ''}
  <div class="box">我们运走 ${sum(l => l.side === 0 && !l.miss ? l.hits.length : 0)} 箱，截到对手 ${sum(l => l.side === 1 && l.foeHit)} 次，被截 ${sum(l => l.side === 0 && l.foeHit)} 次${dare.length ? `；赌第二箱 ${dare.length} 回，成了 ${dare.filter(l => !l.miss).length} 回` : ''}</div>
  <div class="box"><b>逐句复盘</b>${S.log.map(l => recHTML(l, true)).join('')}</div></div><div class="row"><button class="btn" data-a="home">首页</button><button class="btn main" data-a="start">再来一局</button></div>`;
}
const RULES = `<h2>怎么玩</h2><p><b>1.</b> 16 只箱子。每队私下约好 7 只空箱，绝不藏货，只有自己人知道。两队的约定不同。</p><p><b>2.</b> 每回合有两箱货。轮到的一队，一人知道货在哪，挑一张吆喝喊出来，再说清是一箱还是两箱。全场都听见。</p><p><b>3.</b> 对手先偷偷押一箱，搭档再一箱一箱地开。</p><p><b>4.</b> 喊一箱，开对得 3 分。喊两箱，开对第一箱可以收手拿 2 分；再开，对了共 5 分，错了一分没有。</p><p><b>5.</b> 对手押中任意一箱货，得 2 分。</p><p><b>6.</b> 每队喊 5 次，分高的赢。平分加赛一轮。</p><p><b>改约定</b>：每队每局一次，轮到自己喊之前，换掉最露底的 3 只空箱。只有一次，别用早了。标着“露”的，是对手多半已经猜到的空箱。</p>`;
function menu() {
  open(`<h2>菜单</h2><button class="btn" data-a="hint">挑吆喝时圈出沾边的箱子：${pref.hint ? '开' : '关'}</button><button class="btn" data-a="sound">声音：${pref.sound ? '开' : '关'}</button><button class="btn" data-a="rules">规则</button><button class="btn" data-a="home">回首页（进度会留着）</button>${pref.no.length ? `<button class="btn" data-a="unveto">不服过 ${pref.no.length} 处，全部恢复</button>` : ''}<button class="btn main" data-a="close">接着玩</button>`);
}

/* ---------- 一分钟学会 ---------- */
let T = 0, got = [];
const TB = [['蜜蜂', 1], ['火箭', 0], ['西瓜', 0], ['风筝', 1], ['钢琴', 0], ['飞机', 0], ['闹钟', 1], ['蝙蝠', 1]], FLY = ['蜜蜂', '火箭', '风筝', '飞机', '蝙蝠'];
function learn(msg) {
  tok++;
  const crates = f => `<div class="pier" style="height:190px">${TB.map(f).join('')}</div>`;
  const page = [
    () => `<p class="sub">阿桨喊了一嗓子，有两箱货</p><div class="call">${face(1)}${shout('会飞的', 2)}</div>${crates(([w, e]) => `<button class="crate ${e ? 'empty' : got.includes(w) ? 'goods' : ''}" data-a="tb" data-v="${w}"><span>${w}</span>${e ? '<i class="tag">空</i>' : got.includes(w) ? '<i class="tag g">货</i>' : ''}</button>`)}<p class="sub">${msg || '斜纹的是空箱，只有你俩知道。<br>货在哪箱？点一下'}</p>`,
    () => `<p class="sub good"><b>两箱全中，5 分！</b></p>${crates(([w]) => `<div class="crate ${FLY.includes(w) ? 'near' : 'dim'}"><span>${w}</span></div>`)}<div class="call f">${face(2)}<p>会飞的有五箱……到底押哪箱？</p></div><p class="sub">对手也听见了，可他们不知道空箱。<br>押中一箱，他们得 2 分</p><button class="btn main" data-a="tn">轮到对手喊呢？</button>`,
    () => `<div class="call f">${face(3)}${shout('圆的', 1)}</div>${crates(([w]) => `<div class="crate ${w === '西瓜' ? 'goods' : w === '闹钟' ? 'sus' : 'dim'}"><span>${w}</span>${w === '闹钟' ? '<i class="tag s">疑空</i>' : ''}</div>`)}<p class="sub">反过来，你去押他们的货。<br>闹钟也沾边却没货，记成“疑空”，下回排除它</p><p class="sub">轮到你喊：喊一箱稳拿 3 分，<br>还是喊两箱赌 5 分？</p><button class="btn main" data-a="start">开局</button>`];
  app.innerHTML = `<div class="home learn">${page[T]()}<button class="btn" data-a="home">${T < 2 ? '跳过' : '回首页'}</button></div>`;
}

const ACT = {
  lv: v => { pref.level = v; store.set(PREF, pref); home(); },
  start: () => { if (!pref.seen) { pref.seen = true; store.set(PREF, pref); T = 0; got = []; return learn(); } start(); },
  resume: () => { const s = saved(); if (!s) return home(); S = s.S; U = s.U; veto(S.no); go(); },
  learn: () => { pref.seen = true; store.set(PREF, pref); T = 0; got = []; learn(); }, tn: () => { T++; learn(); },
  tb: v => {
    if (got.includes(v)) return;
    if (v === '火箭' || v === '飞机') { got.push(v); sfx('hit'); if (got.length === 2) { T = 1; return learn(); } return learn('开对一箱！这时可以收手拿 2 分。<br>再开一箱，对了共 5 分，错了全没。赌吧'); }
    learn(TB.find(x => x[0] === v)[1] ? `${q(v)}是空箱，约好了不藏货。再看看` : `${q(v)}不会飞。再看看`);
  },
  home: () => { close(); home(); }, menu, book, close, rules: () => open(RULES + '<button class="btn main" data-a="close">知道了</button>'),
  hint: () => { pref.hint = !pref.hint; store.set(PREF, pref); render(); menu(); },
  box: tapBox, ask,
  card: v => { if (S.phase !== 'clue') return; U.card = U.card === v ? null : v; U.why = null; sfx('tick'); render(); },
  call: n => { if (U.card && E.giveClue(S, U.card, +n)) { U.card = null; U.why = null; U.isNew = []; U.talk = []; sfx('shout'); go(); } },
  stop: () => { if (iOpen() && E.stop(S)) { U.sel = null; go(); } },
  sound: () => { pref.sound = !pref.sound; store.set(PREF, pref); sfx('tick'); menu(); },
  recut: () => { doRecut(0); save(); render(); },
  veto: v => { pref.no = pref.no.includes(v) ? pref.no.filter(x => x !== v) : pref.no.concat(v); store.set(PREF, pref); render(); },
  unveto: () => { pref.no = []; store.set(PREF, pref); menu(); },
  open: confirmPick, next: nextTurn,
  mark: () => { const w = U.sel; if (!w) return; U.sus = U.sus.includes(w) ? U.sus.filter(x => x !== w) : U.sus.concat(w); U.sel = null; save(); render(); },
  markall: v => { U.sus = U.sus.concat(v.split(',')); save(); render(); }
};
document.addEventListener('click', e => {
  if (e.target === sheet) return close();
  const b = e.target.closest('[data-a]'); if (b && !b.disabled) ACT[b.dataset.a](b.dataset.v, b);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
home();
})();
