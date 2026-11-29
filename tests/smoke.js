// Rooktest: doorloopt alle schermen en meet fouten, overloop, snelheid en contrast.
// Gebruik: start in de repo-map `python3 -m http.server 8765` en dan: node tests/smoke.js [uitvoermap]
const { chromium, devices } = require('playwright');
const OUT = process.argv[2] || '.';
const URL = 'http://localhost:8765/';

(async () => {
  const b = await chromium.launch();
  const report = { errors: [], overflow: [], timings: {}, contrast: [] };

  const fresh = async (opts = {}) => {
    const ctx = await b.newContext({ serviceWorkers: 'block', ...opts }); ctx.setDefaultTimeout(8000);
    const p = await ctx.newPage();
    p.on('pageerror', e => report.errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) report.errors.push(m.text()); });
    await p.goto(URL);
    await p.waitForTimeout(700);
    return { ctx, p };
  };
  const overflow = async (p, label) => {
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    if (w[0] > w[1] + 1) report.overflow.push(label + ': ' + w[0] + '>' + w[1]);
  };

  // 1. Volledige rondgang op telefoonformaat
  const { ctx, p } = await fresh({ ...devices['iPhone 13'] });
  const step = async (label, fn) => {
    try { await fn(); await p.waitForTimeout(120); await overflow(p, label); }
    catch (e) { report.errors.push(label + ': ' + e.message.split('\n')[0]); }
  };
  await step('home', async () => {});
  await step('carrousel', async () => { const r = await p.$eval('.qcar', e => { const a = e.scrollLeft; e.scrollLeft = 400; return [e.scrollWidth > e.clientWidth, e.scrollLeft > a]; }); if (!r[0] || !r[1]) throw new Error('carrousel scrolt niet ' + r); await p.$eval('.qcar', e => { e.scrollLeft = 0; }); });
  await step('snel antwoord', async () => { await p.click('.qbtn >> nth=0'); await p.click('.show >> text=Sluiten'); });
  await step('train 2 min', async () => {
    await p.click('.train .chip >> text="2 min"');
    await p.click('.train .go');
    for (let i = 0; i < 40; i++) {
      if (await p.$('text=Goed gedaan')) break;
      const o = await p.$('.opt:not([disabled])'); if (o) await o.click();
      const r = await p.$('.rate .btn'); if (r && await r.isVisible()) { await r.click(); continue; }
      const n = await p.$('#next'); if (n && await n.isVisible()) await n.click();
    }
    if (!await p.$('text=Goed gedaan')) throw new Error('sessie niet afgerond');
  });
  await step('naar home', async () => { await p.click('text=Naar home'); });
  await step('gebruikt-stempel', async () => { await p.click('.used-b >> nth=0'); await p.click('text=Ze begrepen me'); });
  await step('leren', async () => { await p.click('nav >> text=Leren'); if (!await p.$('.train')) throw new Error('geen trainkaart'); });
  await step('situatie zinnen', async () => { await p.click('.cat >> nth=0 >> text=Zinnen'); await p.click('[aria-label="Terug naar situaties"]'); });
  await step('zinnenboek', async () => {
    await p.click('nav >> text=Zinnenboek');
    const t0 = Date.now(); await p.waitForSelector('#sec-begrip'); report.timings.zinnenboekRender = Date.now() - t0;
  });
  await step('zoeken', async () => {
    await p.fill('#bsearch', 'koorts'); await p.waitForTimeout(300);
    if (!(await p.$$('#bres .nlb')).length) throw new Error('geen resultaat');
    await p.click('.bookhead .sclear');
  });
  await step('groot tonen', async () => { await p.click('#sec-eten .tap >> nth=0'); await p.click('.show >> text=Draai om'); await p.click('.show >> text=Sluiten'); });
  await step('bestelkaart', async () => {
    await p.click('.chip.ord');
    await p.click('.builder >> text="Gebakken rijst"'); await p.click('.builder >> text="Kip"'); await p.click('.builder >> text="Niet pittig"');
    const z = await p.$eval('.ozh', e => e.textContent);
    if (!z.includes('鸡肉炒饭')) throw new Error('zin: ' + z);
    await p.click('[aria-label="Bestelkaart sluiten"]');
  });
  await step('typ en vertaal (offline)', async () => {
    await p.click('text=Typ & vertaal'); await p.fill('#tin-nl', 'water'); await p.click('.translator > .btn');
    await p.waitForSelector('.builder .fb, .builder .panel', { timeout: 12000 });
    await p.click('[aria-label="Sluiten"]');
  });
  await step('chinese modus', async () => { await p.click('.bookhead .lang'); await p.click('.ztile >> nth=2'); await p.click('.zhrow .tap >> nth=0'); await p.click('.show >> text=关闭'); });
  await step('getallen', async () => {
    await p.click('nav >> text=数字价格');
    for (const k of ['4', '8']) await p.click('.kp-b >> text="' + k + '"');
    if (!(await p.textContent('.numout')).includes('48')) throw new Error('getal');
  });
  await step('terug NL', async () => { await p.click('nav >> text=Nederlands'); if (!await p.$('#bsearch')) throw new Error('niet terug'); });
  await ctx.close();

  // 2. Breedtes
  for (const [name, vp] of [['w320', { width: 320, height: 640 }], ['w768', { width: 768, height: 1024 }], ['w1280', { width: 1280, height: 800 }]]) {
    const f = await fresh({ viewport: vp });
    await overflow(f.p, name + ' home');
    await f.p.screenshot({ path: OUT + '/' + name + '-home.png' });
    await f.p.click('nav >> text=Zinnenboek'); await f.p.waitForTimeout(300);
    await overflow(f.p, name + ' zinnenboek');
    await f.ctx.close();
  }

  // 3. Snelheid met 4x vertraagde CPU, zoals een gewone telefoon
  {
    const f = await fresh({ viewport: { width: 390, height: 844 } });
    const cdp = await f.ctx.newCDPSession(f.p);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    let t0 = Date.now(); await f.p.click('nav >> text=Zinnenboek'); await f.p.waitForSelector('#sec-kort .list'); report.timings.zinnenboekEersteBeeld4x = Date.now() - t0;
    await f.p.waitForSelector('#sec-begrip .list'); report.timings.zinnenboekCompleet4x = Date.now() - t0;
    t0 = Date.now(); await f.p.type('#bsearch', 'rekening', { delay: 60 }); await f.p.waitForTimeout(350); report.timings.typen8letters4x = Date.now() - t0;
    t0 = Date.now(); await f.p.click('nav >> text=Home'); await f.p.waitForSelector('.train'); report.timings.home4x = Date.now() - t0;
    await f.ctx.close();
  }

  // 4. Tekstcontrast volgens WCAG AA (licht en donker)
  for (const scheme of ['light', 'dark']) {
    const f = await fresh({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    const bad = await f.p.evaluate(() => {
      const parse = c => { const m = c.match(/[\d.]+/g); if (!m) return null; const v = m.map(Number); if (c.startsWith('color(')) { const [r, g, bl, a] = v; return [r * 255, g * 255, bl * 255, a ?? 1]; } return v; };
      const lum = ([r, g, b]) => { const t = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * t(r) + .7152 * t(g) + .0722 * t(b); };
      const bgOf = el => { while (el) { const cs = getComputedStyle(el); if (cs.backgroundImage.includes('gradient')) return null; const v = parse(cs.backgroundColor); if (v && (v.length < 4 || v[3] > .5)) return v; el = el.parentElement; } return [255, 255, 255]; };
      const out = new Set();
      document.querySelectorAll('body *').forEach(el => {
        if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return;
        const cs = getComputedStyle(el); if (el.offsetParent === null && cs.position !== 'fixed') return;
        const fg = parse(cs.color); if (!fg) return;
        const bg = bgOf(el); if (!bg || /\p{Extended_Pictographic}/u.test(el.textContent)) return; const a = fg[3] ?? 1;
        const mix = fg.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a));
        const L1 = lum(mix), L2 = lum(bg.slice(0, 3));
        const ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
        const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700;
        const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5;
        if (ratio < need) out.add((el.className || el.tagName) + ' "' + el.textContent.trim().slice(0, 18) + '" ' + ratio.toFixed(2));
      });
      return [...out].slice(0, 30);
    });
    report.contrast.push({ scheme, bad });
    await f.ctx.close();
  }

  console.log(JSON.stringify(report, null, 1));
  await b.close();
})();
