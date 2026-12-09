// Skan resztek polskiego w grze po angielsku, francusku i niemiecku: node i18n-scan.mjs en-GB   (z katalogu tests-e2e, po `node wrap.mjs ../mostek.html wrapped.html`; QUICK=1 robi skrót)
// Przechodzi przez mapę świata (zakładki, porty), ranking, okna gratulacji, pomoc, każdy statek, każdy port i scenariusz, losowe misje, wynik, powtórkę 3D i okno eksportu, a w drzewie DOM (tekst, title, aria-label, alt, meta)
// szuka polskich liter i polskich słów (poza nazwami własnymi). Kończy się listą „[etap] tekst”; pusta lista = brak resztek.
import { open } from './shot.mjs';
const lang = process.argv[2] || 'en-GB';
const quick = process.env.QUICK === '1';
const PLCH = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
const PLWORDS = /\b(jest|nie|się|dla|przez|oraz|przy|który|statek|statku|statki|nabrzeż\w*|manewr\w*|zadani\w*|misj\w*|ster|wiatr\w*|holownik\w*|kapitan\w*|pokaż|ukryj|zamknij|wróć|port\w*? zosta|rufa|dziób|kotwic\w*|ładunek|ładun\w*|kadłub\w*)\b/i;
const ALLOW = /Kapitanat|Język \/ Language|Port Północny|Gdańsk|Cristóbal|Colón|Limón|Bahía|Władysław|Łódź|Świnouj|Kołobrzeg|Szczecin|Gdynia|Świnoujście|Dąbrowa|Wałbrzych/;   // nazwy własne
import fs from 'fs';
// Drugi, ostrzejszy test: tekst widoczny w DOM równy kluczowi słownika, który w tym języku ma inne tłumaczenie, to nieprzetłumaczone miejsce (także bez polskich liter)
const L2 = lang.slice(0, 2), master = JSON.parse(fs.readFileSync(new URL('../i18n/strings.json', import.meta.url), 'utf8'));
const POLKEYS = new Set(Object.entries(master).filter(([k, v]) => v[L2] && v[L2] !== '=' && v[L2] !== k && !/[{<]/.test(k) && k.length > 3 && /\p{L}/u.test(k)).map(([k]) => k));
const found = new Map();
const note = (stage, s) => { s = s.replace(/\s+/g, ' ').trim(); if (!s) return; const t = s.replace(new RegExp(ALLOW.source, 'g'), ''); if ((PLCH.test(t) || PLWORDS.test(t)) && !found.has(s)) found.set(s, stage); if (POLKEYS.has(s) && !found.has(s)) found.set(s, stage + ' (klucz słownika bez tłumaczenia)'); };
const scan = async (page, stage) => {
  const arr = await page.evaluate(() => {
    const out = [];
    const walk = (root) => {
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n; (n = tw.nextNode());) { const p = n.parentElement; if (p && /^(SCRIPT|STYLE)$/.test(p.tagName)) continue; out.push(n.nodeValue); }
      for (const el of root.querySelectorAll('*')) for (const a of ['title', 'aria-label', 'alt', 'placeholder', 'aria-description', 'aria-valuetext']) { const v = el.getAttribute(a); if (v) out.push(v); }
    };
    walk(document.body);
    out.push(document.title);
    const m = document.querySelector('meta[name=description]'); if (m) out.push(m.content);
    return out;
  });
  for (const s of arr) note(stage, s);
};
const { browser, page, logs } = await open({ w: 1440, h: 900, world: true, unlock: false, ctxOptions: { locale: lang } });
await page.waitForTimeout(800);
console.log('lang', await page.evaluate(() => document.documentElement.lang));
await scan(page, 'start');
// mapa świata: zakładki, porty
for (const t of await page.$$eval('#sideTabs button', (b) => b.map((x) => x.dataset.t))) { await page.click(`#sideTabs button[data-t="${t}"]`); await page.waitForTimeout(200); await scan(page, 'zakładka ' + t); }
await page.evaluate(() => { const K = window.__kap; K.Career.cheat = true; K.openWorld('ports'); });
const ids = await page.evaluate(() => window.__kap.PORTS.map((p) => p.id));
for (const id of ids) { await page.evaluate((id) => window.__kap.selectPort(id), id); await page.waitForTimeout(60); await scan(page, 'port ' + id); if (quick) break; }
// ranking i okna gratulacji
await page.click('#btnRank'); await page.waitForTimeout(300); await scan(page, 'ranking');
await page.click('#rkTabTrack'); await page.waitForTimeout(200); await scan(page, 'rekordy');
await page.click('#rkPreview'); await page.waitForTimeout(500);
for (let i = 0; i < 12; i++) { await scan(page, 'okno gratulacji ' + i); const go = await page.$('#ulGo'); if (!go || !(await go.isVisible())) break; await go.click(); await page.waitForTimeout(350); }
await page.evaluate(() => { const K = window.__kap; if (K.Unlocks.isOpen && K.Unlocks.isOpen()) document.querySelector('#ulGo') && document.querySelector('#ulGo').click(); });
await page.evaluate(() => { document.querySelector('#btnRankClose').click(); });
// pomoc
await page.evaluate(() => window.__kap.closeWorld());
await page.waitForTimeout(300);
await scan(page, 'mostek');
await page.click('#btnHelp'); await page.waitForTimeout(250); await scan(page, 'pomoc'); await page.click('#btnHelpClose'); await page.waitForTimeout(150);
// statki × załadowanie × scenariusze
const ships = await page.$$eval('#selShip option', (o) => o.map((x) => x.value));
for (const sk of ships) {
  for (const ld of ['laden', 'ballast']) {
    await page.evaluate(([sk, ld]) => { const K = window.__kap; K.app.shipKey = sk; K.app.loading = ld; document.querySelector('#selShip').value = sk; document.querySelector('#selLoad').value = ld; K.loadScenario(); K.renderCard && K.renderCard(); }, [sk, ld]);
    await page.waitForTimeout(40);
    await scan(page, 'statek ' + sk + ' ' + ld);
    if (quick) break;
  }
}
// misje: wszystkie porty i scenariusze (karta, pasek, ikony)
for (const id of ids) {
  const n = await page.evaluate((id) => window.__kap.PORTS.find((p) => p.id === id).scen.length, id);
  for (let si = 0; si < n; si++) {
    await page.evaluate(([id, si]) => { const K = window.__kap; K.Career.cheat = true; K.NPC.density = 0; K.startPort(id, si); K.advance(5); }, [id, si]).catch(() => {});
    await page.waitForTimeout(30);
    await scan(page, 'port ' + id + ' scen ' + si);
    if (quick) break;
  }
  if (quick) break;
}
// losowe misje na planszy
await page.evaluate(() => { window.__kap.openWorld('jobs'); });
for (let i = 0; i < 6; i++) { const b = await page.$('#jobBoard button.linkbtn, #jobBoard #btnReroll'); await scan(page, 'misje ' + i); const rr = await page.$('#jobBoard [id*=eroll], #jobBoard button:has-text("Draw"), #jobBoard button:has-text("Tirer"), #jobBoard button:has-text("Neu losen")'); if (rr) { await rr.click().catch(() => {}); await page.waitForTimeout(100); } }
// statek wygrany, powtórka 3D i okno eksportu (tylko pełny skan)
if (!quick) {
  const SETUP = ([PORT, SHIP, LD]) => {
    const K = window.__kap, A = K.app;
    K.Career.cheat = true; K.NPC.density = 0;
    A.shipKey = SHIP; A.loading = LD; document.querySelector('#selShip').value = SHIP; document.querySelector('#selLoad').value = LD;
    const P = K.PORTS.find((p) => p.id === PORT), si = P.scen.findIndex((s) => s.id === 'entry');
    K.startPort(PORT, si); A.shipKey = SHIP; A.loading = LD; K.loadScenario();
    const b = K.port.berths[A.mission.berth], h = A.ship.B / 2 + 45;
    A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h;
    A.s.psi = Math.atan2(-b.w[0], b.w[1]); A.s.u = 0; A.s.v = -0.2; A.s.r = 0; A.s.nu = 0.2; K.setTel(5);
    K.setTug('bow', -0.25); K.setTug('stern', -0.25);
    A.paused = false; A.timeScale = 1; A.windSpd = 0;
  };
  const DOCK = () => {
    const K = window.__kap, A = K.app;
    for (let i = 0; i < 9000 && !A.contact && !A.missionDone; i++) { if (A.s.t > 12 && A.s.t < 12.2) { K.setTug('bow', 0); K.setTug('stern', 0); } A.windSpd = 0; if (A.s.t < 400) { A.s.v = -0.17; A.s.u = Math.min(A.s.u, 0); A.s.r = 0; } K.advance(0.1); }
    return { contact: A.contact && (A.contact.kind + ' ok=' + A.contact.ok), done: A.rec.done, ready: K.rpReady() };
  };
  await page.evaluate(SETUP, ['rtm', 'feeder', 'laden']);
  const d = await page.evaluate(DOCK);
  console.log('dokowanie', JSON.stringify(d));
  await page.waitForTimeout(300);
  await scan(page, 'wynik');
  if (d.ready) {
    await page.click('#bnReplay');
    await page.waitForFunction(() => window.__kap.RPL.ctl, null, { timeout: 60000 });
    await page.waitForTimeout(600);
    await scan(page, 'powtórka');
    await page.click('#rpExp'); await page.waitForTimeout(700);
    await scan(page, 'eksport');
    for (const v of ['rpExRange', 'rpExPreset']) { /* wybory są w DOM, skan wyżej je obejmuje */ }
  }
}
console.log('KONSOLA:', logs.filter((l) => /^(error|PAGEERROR)/.test(l) && !/GL Driver|GPU stall|Failed to load resource|ReadPixels|swiftshader/i.test(l)).slice(0, 5).join('\n') || 'bez błędów');
console.log('=== ' + lang + ': ' + found.size + ' podejrzanych tekstów ===');
for (const [s, st] of found) console.log('[' + st + '] ' + s.slice(0, 220));
await browser.close();
