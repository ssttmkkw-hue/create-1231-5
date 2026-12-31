// 在真浏览器里点着玩：node test/play.js。只看页面上看得到的东西来做决定。
const { chromium } = require('playwright-core'), path = require('path'), fs = require('fs'), D = require('../js/data.js');
const out = path.join(__dirname, 'shots'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const url = 'file://' + path.join(__dirname, '..', 'index.html');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
  let fail = 0; const bad = m => { fail++; console.log('✗ ' + m); };
  for (const [w, h] of [[390, 844], [360, 640], [320, 568], [412, 915]]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true });
    p.on('pageerror', e => bad('页面报错 ' + e.message)); p.on('console', m => m.type() === 'error' && bad('console ' + m.text()));
    p.on('request', r => /^https?:/.test(r.url()) && bad('外部请求 ' + r.url()));
    const shot = n => p.screenshot({ path: `${out}/${w}-${n}.png` });
    const fit = async n => {
      const r = await p.evaluate(() => {
        const a = [], H = innerHeight, W = innerWidth;
        document.querySelectorAll('#app button,#app .call,#app .crate').forEach(e => { if (e.closest('.over,.talk')) return; const r = e.getBoundingClientRect(); if (r.right > W + 1 || r.left < -1 || r.bottom > H + 1 || r.top < -1) a.push('出屏 ' + e.textContent.slice(0, 8)); if (e.tagName === 'BUTTON' && !e.matches('.chip') && r.height < 43) a.push(`太矮 ${e.textContent.slice(0, 6)} ${r.height | 0}`); if (e.scrollWidth > e.clientWidth + 1) a.push('字溢出 ' + e.textContent.slice(0, 10)); });
        const cl = document.querySelector('.call'); if (cl && cl.scrollHeight > cl.clientHeight + 1) a.push(`吆喝牌超出 ${cl.scrollHeight - cl.clientHeight}px`); const t = document.querySelector('.talk'); if (t && t.scrollHeight > t.clientHeight + 2) a.push(`聊天超出 ${t.scrollHeight - t.clientHeight}px`);
        return a; });
      if (r.length) bad(`${w}x${h} ${n}: ${[...new Set(r)].join('；')}`);
    };
    await p.goto(url); await p.evaluate(() => { localStorage.setItem('kongxiang.save', '{"S":{"v":1,"phase":"clue"},"U":{}}'); }); await p.reload(); if (await p.$('[data-a=resume]')) bad('旧版存档没作废');
    await p.evaluate(() => { window.FAST = 1; }); await fit('首页'); await shot('home');
    await p.click('[data-a=start]'); await fit('教程1'); await shot('learn1');
    await p.click('[data-v=风筝]'); await p.click('[data-v=火箭]'); await fit('教程1b'); await shot('learn1b'); await p.click('[data-v=飞机]'); await fit('教程2'); await shot('learn2'); await p.click('[data-a=tn]'); await fit('教程3'); await shot('learn3');
    await p.click('[data-a=start]');
    const games = w === 390 ? 3 : 1; let vetoed = 0;
    for (let g = 0; g < games; g++) {
      const hs = [];
      for (let k = 0; k < 120; k++) {
        await p.waitForSelector('[data-a=next],[data-a=open],[data-a=call],.over');
        const st = await p.evaluate(() => ({ over: !!document.querySelector('.over'), act: ['next', 'open', 'call'].find(a => document.querySelector(`[data-a=${a}]`)), foe: document.querySelector('.call')?.classList.contains('f'), h: document.querySelector('.board')?.clientHeight,
          clue: document.querySelector('.shout')?.firstChild.textContent, two: document.querySelector('.shout i')?.textContent, mid: !!document.querySelector('[data-a=stop]'), x: document.querySelector('.call .x')?.textContent, hand: [...document.querySelectorAll('.card')].map(e => e.dataset.v), box: [...document.querySelectorAll('.board .crate')].map(e => ({ w: e.dataset.v, c: e.className })) }));
        if (st.over) break; hs.push(st.h);
        const F = (t, x) => [0.02, 0.4, 1][D.TAGS[t][x] || 0], tag = `g${g}-${String(k).padStart(2, '0')}-${st.act}${st.foe ? '-foe' : ''}`;
        if (st.act === 'call') {
          const me = st.box.filter(b => /goods/.test(b.c)).map(b => b.w), alive = st.box.filter(b => !/empty/.test(b.c)).map(b => b.w);
          if (me.length !== 2) bad('自己喊时没看到两箱货');
          const all = t => alive.reduce((n, x) => n + F(t, x), 0), v = [t => (F(t, me[0]) + F(t, me[1])) / all(t) * 3, t => Math.min(F(t, me[0]), F(t, me[1])) * 2 / all(t) * 4.5];
          let [c, n] = st.hand.flatMap(t => [[t, 1, v[0](t)], [t, 2, v[1](t)]]).sort((a, b) => b[2] - a[2])[0];
          await p.click(`.card[data-v="${c}"]`); await fit(tag); if (g === 0) await shot(tag);
          if (k > 2 && await p.$('[data-a=recut]')) { await p.click('[data-a=recut]'); await fit('改约定'); await shot('recut'); await p.reload(); await p.evaluate(() => { window.FAST = 1; }); await p.click('[data-a=resume]'); if (!await p.$('.card.sel')) bad('续局丢了选好的牌'); }
          await p.click('.board .crate.near,.board .crate.half'); await fit('喊前问凭什么'); if (!/「/.test(await p.textContent('.call small'))) bad('喊前问凭什么没反应'); if (g === 0) await shot('why-call');
          await p.click(`[data-a=call][data-v="${n}"]`);
        } else if (st.act === 'open') {
          const v = b => F(st.clue, b.w) * (/empty|goods/.test(b.c) ? 0 : /sus/.test(b.c) ? 0.2 : 1), o = st.box.slice().sort((a, b) => v(b) - v(a)), t = o[0].w;
          if (st.mid) { await fit(tag + '-mid'); await shot('mid'); if (v(o[1]) >= v(o[0]) && k % 2) { await p.click('[data-a=stop]'); await p.waitForSelector('[data-a=next]'); continue; }
            await p.reload(); await p.evaluate(() => { window.FAST = 1; }); await p.click('[data-a=resume]'); if (!await p.$('[data-a=stop]')) bad('开到一半刷新接不上'); }
          if (st.foe) await p.click('[data-a=ask]');
          await p.click(`.crate[data-v="${t}"]`); await fit(tag); if (g === 0) await shot(tag);
          await p.click('[data-a=open]'); await p.waitForFunction(() => !document.querySelector('.crate.sel'));
        } else {
          await fit(tag); if (g === 0) await shot(tag);
          if (k === 5) { await p.click('[data-a=book]'); await shot('book'); await p.click('[data-a=close]'); }
          const ws = await p.$$eval('.board .crate.near,.board .crate.goods', a => a.map(e => e.dataset.v));
          for (const w of ws) { await p.click(`.crate[data-v="${w}"]`); await fit('凭什么 ' + w); if (!(await p.textContent('.talk')).includes(w)) bad('点了没理由 ' + w); if (await p.$('[data-a=veto]')) { if (!vetoed) { vetoed = 1; await p.click('[data-a=veto]'); await fit('不服'); await shot('veto'); if (!await p.evaluate(() => JSON.parse(localStorage.getItem('kongxiang.pref')).no.length)) bad('不服没记住'); } else await shot('why'); } await p.click(`.crate[data-v="${w}"]`); }
          if (await p.$('[data-a=markall]')) await p.click('[data-a=markall]');
          await p.click('[data-a=next]');
        }
      }
      if (new Set(hs).size > 1) bad(`${w} 棋盘高度在跳 ${[...new Set(hs)]}`);
      console.log(`${w}x${h} 第 ${g + 1} 局 ${await p.textContent('.over h1')} ${(await p.textContent('.big')).trim()}`);
      if (g === 0) { await fit('结算'); await shot('over'); }
      await p.click('[data-a=start]');
    }
    await p.close();
  }
  await b.close(); console.log(fail ? `${fail} 处问题` : '全部通过'); process.exit(fail ? 1 : 0);
})();
