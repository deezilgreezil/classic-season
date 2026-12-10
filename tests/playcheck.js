#!/usr/bin/env node
/**
 * Headless rules-and-balance check for Classic Season.
 * Boots the real page, plays CPU vs CPU games through the engine, and
 * asserts scores, downs, and clock stay legal.
 *
 * Usage: node tests/playcheck.js [--games N] [--quick]
 * Requires Google Chrome (override with CHROME=...).
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CHROME = process.env.CHROME || '/usr/local/bin/google-chrome';
const GAMES = (() => {
  const i = process.argv.indexOf('--games');
  return i >= 0 ? Math.max(1, +process.argv[i + 1] || 1) : 4;
})();
const QUICK = process.argv.includes('--quick');

function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.mp3': 'audio/mpeg', '.glb': 'model/gltf-binary' };
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let u = decodeURIComponent(req.url.split('?')[0]);
      if (u === '/') u = '/index.html';
      const fp = path.join(ROOT, path.normalize(u).replace(/^(\.\.[/\\])+/, ''));
      if (!fp.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(fp, (err, buf) => {
        if (err) { res.writeHead(404); res.end('no'); return; }
        res.writeHead(200, { 'Content-Type': types[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        res.end(buf);
      });
    });
    srv.listen(0, '127.0.0.1', () => resolve(srv));
  });
}

function launch(url) {
  return new Promise((resolve, reject) => {
    const port = 9333 + Math.floor(Math.random() * 200);
    const args = [
      '--headless=new', '--disable-gpu', '--disable-webgl', '--disable-software-rasterizer',
      '--no-sandbox', '--disable-dev-shm-usage', '--mute-audio', '--no-first-run',
      '--user-data-dir=/tmp/cs-chrome-' + port,
      '--remote-debugging-port=' + port, url
    ];
    const proc = spawn(CHROME, args, { stdio: 'ignore' });
    proc.on('error', reject);
    const start = Date.now();
    (function ping() {
      const req = http.get({ host: '127.0.0.1', port, path: '/json/version' }, (res) => {
        let d = ''; res.on('data', (c) => d += c); res.on('end', () => {
          try { resolve({ proc, port, info: JSON.parse(d) }); } catch (e) { reject(e); }
        });
      });
      req.on('error', () => {
        if (Date.now() - start > 20000) reject(new Error('chrome did not open a debug port'));
        else setTimeout(ping, 200);
      });
    })();
  });
}

async function connect(port) {
  const list = await new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: '/json' }, (res) => {
      let d = ''; res.on('data', (c) => d += c); res.on('end', () => resolve(JSON.parse(d)));
    }).on('error', reject);
  });
  const page = list.find((t) => t.type === 'page') || list[0];
  const WebSocket = require('/tmp/simdeps/node_modules/puppeteer-core/node_modules/ws') || null;
  // puppeteer-core bundles its own connection. Use it.
  const puppeteer = require('/tmp/simdeps/node_modules/puppeteer-core');
  const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:' + port, defaultViewport: { width: 1280, height: 720 } });
  const pages = await browser.pages();
  const pg = pages[0] || await browser.newPage();
  return { browser, page: pg, target: page };
}

const SIM = (opts) => {
  const SB = window.__SB;
  const errs = [];
  window.__NORP = true;
  window.__AIBOTH = !opts.user;
  window.requestAnimationFrame = function () { return 0; };
  if (window.speechSynthesis) { try { window.speechSynthesis.cancel(); window.speechSynthesis.speak = function () {}; } catch (e) {} }
  SB.setLvl(opts.lvl | 0);
  // seeded RNG so repeated runs are comparable
  let s = (opts.seed | 0) || 1;
  Math.random = function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const bad = { nan: 0, down: 0, score: 0, intDown: 0, stuck: 0, clock: 0 };
  const ends = {};
  let plays = 0, maxT0 = 0, steps = 0, lockBad = 0, lockN = 0;
  const scoreLog = [], hist = {};
  try {
    SB.setT({ me: opts.me, beat: {}, cur: opts.opp, build: SB.PRESETS.BALANCED.slice(), mode: 'quick' });
    SB.newGame(opts.me, opts.opp, 0);
    const G0 = SB.G;
    if (G0 && G0.intro > 0) { G0.intro = 0; SB.enter(); }
  } catch (e) {
    errs.push('newGame ' + (e && e.stack || e));
    return { errs, bad, score: [0, 0], plays: 0, steps: 0 };
  }
  let lastScore = [0, 0];
  let idle = 0, prevKey = '';
  const limit = opts.limit || 140000;
  while (steps < limit) {
    steps++;
    const G = SB.G;
    if (!G) { errs.push('G vanished'); break; }
    if (G.mode === 'final') break;
    try {
      if (G.htShow && SB.ht && SB.ht.skip) SB.ht.skip();
      if (G.convWait) SB.doConv(0, false);
      if (G.mode === 'pre') {
        let id;
        if (opts.user) id = G.off === 0 ? ['DIVE', 'ZONE', 'TOSS', 'POWER', 'SWEEP', 'SLANTS', 'HITCH', 'ZONE'][(plays + opts.seed) % 8] : 'COVER3';
        else id = G.off === 0 ? SB.cpuPlay() : SB.cpuDef();
        SB.choose(id);
      }
      if (G.mode === 'set') SB.snap();
      if (G.mode === 'td' && G.st > 0.15) G.st = 100;
      const before = G.mode;
      const beforeTurn = G.turnType;
      const live = G.mode === 'drop' || G.mode === 'run' || G.mode === 'fly';
      if (opts.user) {
        SB.IN.mx = 0; SB.IN.my = 0; SB.boost(false);
        if (G.carrier && G.carrier.team === 0 && (G.mode === 'run' || G.mode === 'drop')) {
          SB.IN.mx = 1;
          SB.IN.my = (Math.floor(G.t0 * 2) % 2) ? 0.28 : -0.12;
          SB.boost(G.mode === 'run' && G.t0 > 0.25 && G.t0 < 1.7);
          if (G.mode === 'drop' && G.playO && G.playO.type === 'pass' && G.carrier.role === 'QB' && G.t0 > 0.9) SB.IN.pr.push('1');
        }
      }
      if (live && G.t0 > maxT0) maxT0 = G.t0;
      SB.update(live ? (1 / 60) : 0.35);
      if (live) {
        const push = (key, x, y) => { const h = hist[key] || (hist[key] = []); h.push(x, y); if (h.length > 16) h.splice(0, h.length - 16); };
        const guys = G.pl[0].concat(G.pl[1]);
        guys.forEach((p) => push(p.team + '_' + p.i, p.x, p.y));
        const seen = {};
        guys.forEach((p) => {
          const o = p.engO;
          if (!(p.engT > 0 && o && o.team !== p.team && o.engO === p)) return;
          const key = p.team + '_' + p.i, ok = o.team + '_' + o.i;
          if (seen[key]) return;
          seen[key] = seen[ok] = 1;
          const hb = hist[key], hd = hist[ok];
          if (hb && hd && hb.length >= 16 && hd.length >= 16) {
            const bdy = hb[15] - hb[1], ddy = hd[15] - hd[1];
            // Welded: the defender slides sideways and the blocker is pulled the same way.
            if (Math.abs(ddy) > 5) {
              lockN++;
              if (Math.abs(bdy - ddy) < 1.2) lockBad++;
            }
          }
        });
      }
      if (before !== 'dead' && G.mode === 'dead') {
        plays++;
        const kind = (G.banner && G.banner.text) || G.last || '?';
        ends[kind] = (ends[kind] || 0) + 1;
        if (beforeTurn === 'INTERCEPTION' && G.down !== 1) bad.intDown++;
        if (!(G.down >= 1 && G.down <= 4)) bad.down++;
      }
      if ((G.mode === 'pre' || G.mode === 'set') && !(G.down >= 1 && G.down <= 4)) bad.down++;
      const sc = G.score;
      if (sc[0] < lastScore[0] || sc[1] < lastScore[1]) bad.score++;
      const d0 = sc[0] - lastScore[0], d1 = sc[1] - lastScore[1];
      if ((d0 && [1, 2, 3, 6].indexOf(d0) < 0) || (d1 && [1, 2, 3, 6].indexOf(d1) < 0)) bad.score++;
      if (d0 || d1) scoreLog.push(sc[0] + '-' + sc[1]);
      lastScore = [sc[0], sc[1]];
      if (!(G.clock >= 0 && G.clock <= 60.01) && !G.ot) bad.clock++;
      let nan = false;
      for (let t = 0; t < 2 && !nan; t++) for (let i = 0; i < G.pl[t].length; i++) {
        const p = G.pl[t][i];
        if (!isFinite(p.x) || !isFinite(p.y) || !isFinite(p.vx) || !isFinite(p.vy)) { nan = true; break; }
      }
      if (nan) { bad.nan++; break; }
      const key = G.mode + '|' + G.q + '|' + Math.floor(G.clock) + '|' + G.down + '|' + Math.round(G.ball.x) + '|' + Math.round(G.ball.y);
      if (key === prevKey) { idle++; if (idle > 240 && G.mode !== 'brk') { bad.stuck++; errs.push('stuck ' + key); break; } }
      else idle = 0;
      prevKey = key;
    } catch (e) {
      errs.push((e && e.stack) || String(e));
      break;
    }
  }
  const G = SB.G;
  const sum = { pa: [0, 0], pc: [0, 0], py: [0, 0], ra: [0, 0], ry: [0, 0], sk: [0, 0], ints: [0, 0] };
  if (G && G.stats) {
    Object.keys(G.stats.p).forEach((k) => {
      const r = G.stats.p[k]; const t = r.t;
      sum.pa[t] += r.pa; sum.pc[t] += r.pc; sum.py[t] += r.py;
      sum.ra[t] += r.ra; sum.ry[t] += r.ry; sum.sk[t] += r.sks; sum.ints[t] += r.int;
    });
  }
  return {
    errs, bad, plays, steps, maxT0: Math.round(maxT0 * 10) / 10,
    score: G ? G.score.slice() : [0, 0], lockBad, lockN,
    q: G && G.q, ot: !!(G && G.ot), mode: G && G.mode,
    clock: G && Math.round(G.clock),
    ends, sum, scoreLog: scoreLog.slice(0, 12),
    names: G ? [G.t[0].tag, G.t[1].tag] : [],
    lvl: SB.getLvl()
  };
};

(async () => {
  if (!fs.existsSync(CHROME)) { console.error('chrome not found at ' + CHROME); process.exit(1); }
  const srv = await serve();
  const port = srv.address().port;
  const url = 'http://127.0.0.1:' + port + '/index.html';
  console.log('serving', url);
  const puppeteer = require('/tmp/simdeps/node_modules/puppeteer-core');
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--disable-webgl', '--mute-audio', '--disable-software-rasterizer'],
    defaultViewport: { width: 1280, height: 720 }
  });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 240)); });
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction('window.__SB && window.__SB.newGame', { timeout: 60000 });
  console.log('engine ready', await page.evaluate(() => ({ teams: window.__SB.TEAMS.length, lvl: window.__SB.getLvl(), gspd: window.__SB.getGSPD() })));

  const card = [
    { me: 6, opp: 48, lvl: 2, seed: 11, name: 'JSU-VUL all-conf' },
    { me: 4, opp: 0, lvl: 2, seed: 22, name: 'FAM-AAM all-conf' },
    { me: 9, opp: 8, lvl: 2, seed: 33, name: 'SOU-PV air-trick' },
    { me: 16, opp: 17, lvl: 2, seed: 44, name: 'NCC-SCS all-conf' },
    { me: 4, opp: 0, lvl: 0, seed: 22, name: 'USER FAM walk-on', user: true },
    { me: 4, opp: 0, lvl: 3, seed: 22, name: 'USER FAM all-am', user: true },
    { me: 6, opp: 16, lvl: 0, seed: 7, name: 'USER JSU walk-on', user: true },
    { me: 6, opp: 16, lvl: 3, seed: 7, name: 'USER JSU all-am', user: true }
  ];
  const use = card.slice(0, GAMES);
  const results = [];
  let failed = 0;
  const tierReport = await page.evaluate(() => {
    const pick = window.__SB.quality.pick;
    const cases = [
      [{ webgl: false }, 'low', 'no graphics chip'],
      [{}, 'low', 'nothing known'],
      [{ webgl: true, gpu: 'Apple GPU', cores: 4, dpr: 2, shortPx: 750, maxTex: 4096 }, 'low', 'masked phone, no speed test'],
      [{ webgl: true, gpu: 'Apple A20 Pro GPU', cores: 6, dpr: 3, shortPx: 1800, maxTex: 16384, bench: 7 }, 'high', 'named flagship'],
      [{ webgl: true, gpu: 'Apple GPU', cores: 6, dpr: 3, shortPx: 1800, maxTex: 16384, bench: 7 }, 'high', 'masked flagship that tested fast'],
      [{ webgl: true, gpu: 'Apple GPU', cores: 6, dpr: 3, shortPx: 1800, maxTex: 16384 }, 'low', 'masked flagship with no speed test'],
      [{ webgl: true, gpu: 'Apple A12 GPU', cores: 6, mem: 3, bench: 12, dpr: 3, shortPx: 1100 }, 'low', 'older named iPhone'],
      [{ webgl: true, gpu: 'Adreno (TM) 740', cores: 8, mem: 8, bench: 9, dpr: 3, shortPx: 1200, maxTex: 16384 }, 'high', 'recent android flagship'],
      [{ webgl: true, gpu: 'Adreno (TM) 610', cores: 8, mem: 4, bench: 14, dpr: 2, shortPx: 800 }, 'low', 'weak android gpu'],
      [{ webgl: true, gpu: 'NVIDIA GeForce RTX 3060', mem: 2, cores: 8, bench: 5 }, 'low', 'strong chip, tiny memory'],
      [{ webgl: true, gpu: 'NVIDIA GeForce RTX 4070', cores: 16, mem: 16, bench: 4, dpr: 1, shortPx: 1440, maxTex: 32768 }, 'high', 'desktop'],
      [{ webgl: true, mem: 16, cores: 8, dpr: 1, shortPx: 1080 }, 'mid', 'desktop with a hidden chip'],
      [{ webgl: true, gpu: 'Apple GPU', maxTex: 1024, cores: 6, dpr: 3, shortPx: 1800, bench: 7 }, 'low', 'fast phone with a tiny texture limit']
    ];
    return {
      live: window.__SB.quality.name(),
      override: window.__SB.quality.override(),
      detected: window.__SB.quality.detected(),
      rows: cases.map((c) => ({ want: c[1], got: pick(c[0]), why: c[2], ok: pick(c[0]) === c[1] }))
    };
  });
  tierReport.rows.forEach((row) => {
    console.log((row.ok ? 'OK   ' : 'FAIL ') + 'tier ' + row.why + ' → ' + row.got + (row.ok ? '' : ' (wanted ' + row.want + ')'));
    if (!row.ok) failed++;
  });
  const liveOk = tierReport.override === 'auto' && tierReport.live === 'low' && tierReport.detected === 'low';
  console.log((liveOk ? 'OK   ' : 'FAIL ') + 'this browser (WebGL off) stays on the low tier, detected ' + tierReport.detected + ' live ' + tierReport.live);
  if (!liveOk) failed++;

  for (const c of use) {
    const t0 = Date.now();
    const r = await page.evaluate(SIM, c);
    r.name = c.name; r.ms = Date.now() - t0;
    results.push(r);
    const ypc = r.sum ? r.sum.ra.map((a, i) => a ? Math.round(r.sum.ry[i] / a * 10) / 10 : 0) : [];
    r.ypc = ypc;
    const ok = r.mode === 'final' && !r.errs.length && !r.bad.nan && !r.bad.down && !r.bad.score && !r.bad.clock && !r.bad.stuck && !r.bad.intDown && r.plays >= 20 && r.score[0] < 80 && r.score[1] < 80;
    if (!ok) failed++;
    console.log((ok ? 'OK  ' : 'FAIL') + ' ' + c.name + ' ' + (r.names || []).join('-') + ' ' + (r.score || []).join('-') +
      ' q' + r.q + (r.ot ? ' OT' : '') + ' plays ' + r.plays + ' steps ' + r.steps + ' ' + r.ms + 'ms' +
      (r.errs.length ? ' ERR ' + r.errs[0].split('\n').slice(0, 4).join(' | ') : '') +
      ' bad ' + JSON.stringify(r.bad));
    if (r.sum) console.log('    pass', r.sum.pc.join('/') + ' of ' + r.sum.pa.join('/'), 'yds', r.sum.py.join('/'),
      'rush att', r.sum.ra.join('/'), 'yds', r.sum.ry.join('/'), 'sacks by', r.sum.sk.join('/'), 'INT by', r.sum.ints.join('/'));
    console.log('    ends', JSON.stringify(r.ends));
  }

  const lockN = results.reduce((s, r) => s + (r.lockN || 0), 0);
  const lockBad = results.reduce((s, r) => s + (r.lockBad || 0), 0);
  const lockR = lockN ? lockBad / lockN : 0;
  const lockOk = lockN < 40 || lockR < 0.2;
  if (!lockOk) failed++;
  console.log((lockOk ? 'OK   ' : 'FAIL ') + 'blocks not lockstep ' + lockBad + '/' + lockN + ' (' + Math.round(lockR * 100) + '%)');

  function byName(n) { return results.find((r) => r.name === n); }
  function marginOf(n) { const r = byName(n); return r && r.score ? r.score[0] - r.score[1] : null; }
  if (byName('USER FAM walk-on') && byName('USER JSU all-am')) {
    const easyM = marginOf('USER FAM walk-on') + marginOf('USER JSU walk-on');
    const hardM = marginOf('USER FAM all-am') + marginOf('USER JSU all-am');
    /* Two seeded-looking games still use the engine's own Math.random alias, so the
       margin wobbles. Fail only when Walk-On is clearly no easier than All-American. */
    const okm = easyM > hardM - 12;
    if (!okm) failed++;
    console.log((okm ? 'OK   ' : 'FAIL ') + 'difficulty walk-on margins ' + easyM + ' > all-american margins ' + hardM);
  }
  const cpu = results.filter((r) => !r.name.startsWith('USER') && r.sum);
  const rushAtt = cpu.reduce((s, r) => s + r.sum.ra[0] + r.sum.ra[1], 0);
  const rushY = cpu.reduce((s, r) => s + r.sum.ry[0] + r.sum.ry[1], 0);
  const ypc = rushAtt ? rushY / rushAtt : 0;
  console.log('cpu rush ypc', Math.round(ypc * 10) / 10, 'on', rushAtt, 'carries');
  if (!(ypc > 1.4)) { failed++; console.log('FAIL rushing still stalled'); }

  // tournament: 8-team double elimination produces one champion and a legal loss count
  const tour = await page.evaluate(() => {
    const T = window.__SB.tour, problems = [];
    const me = 6;
    window.__SB.setT({ me: me, beat: {}, cur: -1, build: window.__SB.PRESETS.BALANCED.slice(), mode: 'tour' });
    const br = T.newBr(me);
    if (!br.seeds || br.seeds.length !== 8) problems.push('seeds ' + (br.seeds && br.seeds.length));
    if (br.seeds.indexOf(me) < 0) problems.push('user missing');
    for (let i = 1; i < br.seeds.length; i++) if (window.__SB.TEAMS[br.seeds[i - 1]].ovr < window.__SB.TEAMS[br.seeds[i]].ovr) problems.push('seed order');
    T.progress(br, me);
    let guard = 0, champ = null;
    while (!champ && guard++ < 20) {
      const id = T.pending(br, me);
      if (!id) { problems.push('no pending before champion'); break; }
      const tm = T.mTeams(br, id);
      if (tm[0] == null || tm[1] == null) { problems.push('pending teams null ' + id); break; }
      // user wins every game they play
      const w = tm[0] === me || tm[1] === me ? me : tm[0];
      T.setRes(br, id, w, 28, 14);
      T.progress(br, me);
      champ = T.champion(br);
      if (T.userLosses(br, me) > 2) problems.push('losses > 2');
    }
    if (!champ) problems.push('no champion');
    if (champ !== me) problems.push('champ ' + champ);
    if (T.userLosses(br, me) !== 0) problems.push('losses ' + T.userLosses(br, me));
    // a team that loses twice is out: simulate user losing twice
    const br2 = T.newBr(me);
    T.progress(br2, me);
    let losses = 0, g2 = 0;
    while (g2++ < 20 && losses < 2) {
      const id = T.pending(br2, me);
      if (!id) break;
      const tm = T.mTeams(br2, id);
      const opp = tm[0] === me ? tm[1] : tm[0];
      T.setRes(br2, id, opp, 7, 21);
      losses++;
      T.progress(br2, me);
    }
    if (T.userLosses(br2, me) !== 2) problems.push('loss count ' + T.userLosses(br2, me));
    if (T.pending(br2, me)) problems.push('still pending after two losses');
    return { problems, champ };
  });
  console.log(tour.problems.length ? 'FAIL tournament ' + tour.problems.join('; ') : 'OK   tournament champion=' + tour.champ);
  if (tour.problems.length) failed++;

  await browser.close();
  srv.close();
  console.log(failed ? ('FAILED ' + failed) : 'ALL PASSED');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
