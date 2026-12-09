// Zderzenie z dużo mniejszą jednostką (2026-12-09): motorówka albo mały kuter nie niszczą dużego statku.
// Sprawdza: NPC znacznie mniejszy od statku gracza tonie (blednie), próba trwa dalej, pojawia się komunikat i licznik; NPC większy niż 30% długości statku (albo
// każdy NPC dla małego statku gracza) nadal kończy próbę twardą kolizją; mała jednostka stojąca (nabrzeże, marina) nie jest przeszkodą, znika z mapy, a cofnięcie czasu i nowe
// zadanie przywracają ją; reguła `crushes` (próg 35 m i 30% długości).
// Uruchomienie z tego katalogu: node wrap.mjs ../mostek.html wrapped.html && node crush-ui.mjs   (PHASER_JS=ścieżka do phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => /GL Driver|GPU stall|Failed to load resource|willReadFrequently|ERR_FAILED/.test(l);

const { browser, page, logs } = await open({ w: 1440, h: 900, world: true });
const prep = (shipKey) => page.evaluate((shipKey) => {
  const K = window.__kap; K.setPort('gdy'); K.app.scen = 0; K.app.shipKey = shipKey; K.app.loading = 'ballast'; K.loadScenario(); K.closeWorld();
  K.NPC.manual = true; for (const w of [...K.WAKE.all]) if (w !== K.app.wk) K.WAKE.all.delete(w); K.NPC.list.length = 0;
  K.app.paused = false; K.app.timeScale = 1; K.app.contact = null; K.app.s.u = 0; K.setNu(0); K.app.windSpd = 0;
  return { L: K.app.ship.L, key: K.app.shipKey };
}, shipKey);
const dropNpc = (cls, g, L, B) => page.evaluate(([cls, g, L, B]) => {
  const K = window.__kap, s = K.app.s, f = 0.15 * K.app.ship.L;
  K.npcSpawnAt({ cls, g, L, B, x: s.x + f * Math.cos(s.psi), y: s.y + f * Math.sin(s.psi), psi: s.psi + 1.1, vc: 0, u0: 0, variant: 1, route: [[s.x, s.y], [s.x + 300, s.y]] });
  K.advance(0.1);
  const q = K.NPC.list[K.NPC.list.length - 1], b = document.querySelector('#bump');
  return { ended: document.documentElement.dataset.ended, banner: document.querySelector('#banner').hidden ? '' : document.querySelector('#banner').textContent, sunk: !!q.sunk, fo: !!q.fo, bumpHidden: b.hidden, bumpText: b.textContent, bumps: K.app.bumps || 0, contact: !!K.app.contact };
}, [cls, g, L, B]);

// ---------- 0. reguła ----------
await prep('feeder');
const rule = await page.evaluate(() => { const K = window.__kap, sh = { L: 150 }; return { small: K.crushes(sh, 12), kutr: K.crushes(sh, 20), cap35: K.crushes(sh, 35), over35: K.crushes(sh, 36), pct: K.crushes({ L: 100 }, 30), overPct: K.crushes({ L: 100 }, 31), huge: K.crushes({ L: 400 }, 40), tiny: K.crushes({ L: 20 }, 8), self: K.crushes({ L: 100 }, 100) }; });
ok(rule.small && rule.kutr && rule.cap35 && rule.pct, 'crushes: motorówka (12 m) i kuter (20 m) są „dużo mniejsze” niż statek 150 m; 35 m (próg) i 30% długości (30 m dla 100 m) jeszcze tak');
ok(!rule.over35 && !rule.overPct && !rule.huge && !rule.tiny && !rule.self, 'crushes: 36 m to już za dużo (próg 35 m), 31 m przy statku 100 m też (30%), mały statek gracza nie zatapia niczego');

// ---------- 1. NPC dużo mniejszy: tonie, próba trwa ----------
{
  const info = await prep('feeder');
  ok(info.L >= 100, `statek gracza jest duży (${info.key}, ${Math.round(info.L)} m)`);
  const r = await dropNpc('motorowka', 'boat', 11, 3.2);
  ok(r.ended !== 'on' && !r.banner && !r.contact, 'motorówka w kadłubie dużego statku nie kończy próby (brak banera i kontaktu)', JSON.stringify(r));
  ok(r.sunk && r.fo, 'motorówka tonie: jest zatopiona i blednie');
  ok(!r.bumpHidden && /poszła na dno/.test(r.bumpText) && r.bumps === 1, `pojawia się komunikat o zderzeniu z małą jednostką (licznik ${r.bumps})`, r.bumpText);
  const after = await page.evaluate(() => {
    const K = window.__kap, q = K.NPC.list[0], a0 = q.a; for (let i = 0; i < 60; i++) { K.app.contact = null; K.advance(0.1); }
    return { a0, a1: q.a, ended: document.documentElement.dataset.ended, bumps: K.app.bumps, t: K.app.s.t };
  });
  ok(after.a1 < after.a0 && after.ended !== 'on', `zatopiona jednostka blednie (${after.a0.toFixed(2)} → ${after.a1.toFixed(2)}), a próba trwa dalej (t = ${after.t.toFixed(1)} s)`);
  ok(after.bumps === 1, 'ta sama jednostka nie liczy się drugi raz');
  const sun = await page.evaluate(() => { const K = window.__kap; for (let i = 0; i < 80; i++) K.advance(0.1); return { n: K.NPC.list.length, a: K.NPC.list.map((q) => q.a) }; });
  ok(sun.a.every((a) => a <= 0.01), 'po kilku sekundach zatopiona jednostka jest całkiem przezroczysta');
}

// ---------- 2. NPC większy niż 30% statku: nadal twarda kolizja ----------
{
  await prep('feeder');
  const r = await dropNpc('coaster', 'ship', 80, 13);
  ok(r.ended === 'on' && /Kolizja z inną jednostką/.test(r.banner) && !r.sunk, 'jednostka 80 m (> 30% z 150 m) kończy próbę twardą kolizją', JSON.stringify(r));
}

// ---------- 3. mały statek gracza: bez zmian ----------
{
  await prep('kuter');
  const r = await dropNpc('motorowka', 'boat', 11, 3.2);
  ok(r.ended === 'on' && /Kolizja z inną jednostką/.test(r.banner) && !r.sunk, 'mały statek gracza (kuter) uderzony przez motorówkę: nadal twarda kolizja', JSON.stringify(r));
}

// ---------- 4. mała jednostka stojąca ----------
{
  await prep('feeder');
  const res = await page.evaluate(() => {
    const K = window.__kap, P = K.port, A = K.app, ship = A.ship, s = A.s;
    // szukamy położenia, w którym kadłub dużego statku nachodzi TYLKO na małe statki stojące (bez brzegu i dużych jednostek)
    const smalls = P.V.filter((v) => v.L <= 35 && K.crushes(ship, v.L));
    const probe = { x: s.x, y: s.y, psi: s.psi, u: 0, v: 0, r: 0, t: s.t };
    for (const v of smalls) {
      const cx = v.n, cy = v.e;
      for (let dn = -40; dn <= 40; dn += 10) for (let de = -40; de <= 40; de += 10) for (let k = 0; k < 8; k++) {
        const st = { ...s, x: cx + dn, y: cy + de, psi: k * Math.PI / 4, u: 0, v: 0, r: 0 };
        const crush = new Set(), hit = K.detectContact(ship, st, crush);
        if (!hit && crush.size > 0) return { found: true, i: v.i, L: v.L, place: v.place, st: { x: st.x, y: st.y, psi: st.psi }, n: crush.size, ids: [...crush], total: smalls.length };
      }
    }
    return { found: false, total: smalls.length };
  });
  console.log('statek stojący:', JSON.stringify(res));
  ok(res.found, `w porcie gdy jest mała jednostka stojąca, przez którą duży statek może przepłynąć (znaleziono ${res.total} małych)`);
  if (res.found) {
    const r = await page.evaluate((res) => {
      const K = window.__kap, A = K.app, s = A.s, P = K.port;
      A.paused = false; A.timeScale = 1; A.windSpd = 0;
      for (let i = 0; i < 200; i++) { A.contact = null; K.advance(0.1); }             // 20 s spokojnie, zapis migawek do cofania
      const sunk0 = A.sunk.size, t0 = A.s.t;
      Object.assign(s, res.st, { u: 0, v: 0, r: 0 });
      const hit0 = K.detectContact(A.ship, s, new Set());
      A.contact = null; K.advance(0.1);
      const b = document.querySelector('#bump');
      const out = { sunk0, hit0: !!hit0, sunk1: A.sunk.size, has: res.ids.every((i) => A.sunk.has(i)), ended: document.documentElement.dataset.ended, contact: !!A.contact, bumps: A.bumps || 0, bumpHidden: b.hidden, t0 };
      for (let i = 0; i < 30; i++) { A.contact = null; K.advance(0.1); }
      out.still = A.sunk.size; out.ended2 = document.documentElement.dataset.ended;
      K.rewind(15);
      out.afterRewind = A.sunk.size; out.tRew = A.s.t;
      K.loadScenario();
      out.afterReload = A.sunk.size;
      return out;
    }, res);
    ok(r.sunk0 === 0 && r.sunk1 === res.n && r.has, `po wpłynięciu na małą jednostkę stojącą ląduje ona na liście zatopionych (${r.sunk1} z ${res.n})`, JSON.stringify(r));
    ok(r.ended !== 'on' && !r.contact && r.ended2 !== 'on', 'przepłynięcie przez małą jednostkę stojącą nie kończy próby', JSON.stringify(r));
    ok(!r.bumpHidden && r.bumps >= 1, 'jest komunikat o zderzeniu z małą jednostką');
    ok(r.afterRewind === 0 && r.tRew < r.t0 + 0.2, `cofnięcie czasu o 15 s przywraca zatopioną jednostkę stojącą (${r.afterRewind} zatopionych, t = ${r.tRew.toFixed(1)} s)`, JSON.stringify(r));
    ok(r.afterReload === 0, 'nowe zadanie czyści listę zatopionych');
  }
}

ok(!logs.filter((l) => !noise(l)).length, 'zderzenie z małą jednostką: brak błędów w konsoli', logs.filter((l) => !noise(l)).join(' | '));
await browser.close();
console.log(bad ? `\n${bad} niepowodzeń` : '\nWszystko OK');
process.exit(bad ? 1 : 0);
