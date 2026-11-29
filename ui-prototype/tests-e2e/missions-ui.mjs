// Misje w interfejsie: cztery karty na starcie, losowanie tylko z odblokowanych manewrów, przyjęcie misji, wypłata po zaliczeniu,
// brak wypłaty po cofnięciu czasu, trwałość po przeładowaniu, zerowanie, zasady statków śródlądowych. Zrzuty: m_*.png.
// Użycie: PHASER_JS=… node missions-ui.mjs   (z katalogiem roboczym tests-e2e, po `node wrap.mjs ../mostek.html wrapped.html`)
import { open } from './shot.mjs';

let fails = 0;
const ok = (c, msg) => { if (c) console.log('OK   ' + msg); else { fails++; console.log('BŁĄD ' + msg); } };

const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', world: true, unlock: false });
const K = (fn, arg) => page.evaluate(fn, arg);

// ---------- 1. start: zakładka Misje, cztery karty ----------
const st = await K(() => {
  const k = window.__kap, cards = [...document.querySelectorAll('#jobBoard .job')];
  return {
    tab: k.world.tab, jobsVisible: !document.querySelector('#jobBoard').hidden, cardHidden: document.querySelector('#worldCard').hidden, listHidden: document.querySelector('#worldList').hidden,
    pressed: [...document.querySelectorAll('#sideTabs .btn')].map((b) => b.dataset.t + ':' + b.getAttribute('aria-pressed')),
    n: cards.length, titles: cards.map((c) => c.querySelector('h4').textContent), goes: cards.filter((c) => /Przyjmij misję/.test(c.querySelector('.go').textContent)).length,
    money: document.querySelector('#careerBox .cr-money').textContent, board: k.Career.d.board.map((j) => j.id), saved: JSON.parse(localStorage.getItem('kap.career.v1')).board.length,
    valid: k.Career.d.board.every((j) => k.jobValid(j)), text: document.querySelector('#jobBoard').textContent.replace(/\s+/g, ' '),
  };
});
ok(st.tab === 'jobs' && st.jobsVisible && st.cardHidden && st.listHidden, 'na starcie widać zakładkę Misje, karta portu i lista są ukryte');
ok(st.pressed.join() === 'jobs:true,ports:false', 'zakładki: ' + st.pressed.join());
ok(st.n === 4 && st.goes === 4 && st.saved === 4, 'cztery karty misji z przyciskiem „Przyjmij misję”, zapisane w karierze');
ok(st.titles.every((t) => t.includes(' → ')), 'każda karta ma trasę z–do: ' + st.titles.join(' | '));
ok(/Ładunek:|Bez ładunku/.test(st.text) && /Zapłata:/.test(st.text) && /pkt/.test(st.text), 'karta pokazuje ładunek, zapłatę i punkty prestiżu');
ok(/kasa 0 \$/.test(st.money), 'kasa w pasku kariery: ' + st.money);
ok(st.valid, 'wszystkie misje z tablicy są odblokowane i dozwolone');
await page.screenshot({ path: 'm_jobs_start.png' });

// ---------- 2. trwałość i losowanie nowych ----------
await page.reload();
await page.waitForFunction(() => window.__kap && window.__kap.Career && window.__kap.Career.d, null, { timeout: 15000 });
const b2 = await K(() => window.__kap.Career.d.board.map((j) => j.id));
ok(JSON.stringify(b2) === JSON.stringify(st.board), 'po przeładowaniu te same cztery misje');
await K(() => document.querySelector('#jobReroll').click());
const b3 = await K(() => ({ ids: window.__kap.Career.d.board.map((j) => j.id), n: document.querySelectorAll('#jobBoard .job').length }));
ok(b3.n === 4 && b3.ids.every((id) => !b2.includes(id)), '„Losuj nowe” wymienia wszystkie cztery misje');

// ---------- 3. wybór karty, przełączanie zakładek ----------
await K(() => document.querySelectorAll('#jobBoard .job')[1].click());
const sel = await K(() => ({ pressed: [...document.querySelectorAll('#jobBoard .job')].map((c) => c.getAttribute('aria-pressed')), id: window.__kap.world.jobSel, board: window.__kap.Career.d.board.map((j) => j.id) }));
ok(sel.pressed.join() === 'false,true,false,false' && sel.id === sel.board[1], 'kliknięcie karty ją zaznacza (trasa i port na mapie)');
await page.waitForTimeout(900);
await page.screenshot({ path: 'm_jobs_selected.png' });
await K(() => window.__kap.selectPort('rtm', false));
const tabs = await K(() => ({ tab: window.__kap.world.tab, card: !document.querySelector('#worldCard').hidden, jobs: document.querySelector('#jobBoard').hidden, h3: document.querySelector('#worldCard h3').textContent }));
ok(tabs.tab === 'ports' && tabs.card && tabs.jobs && /Rotterdam/.test(tabs.h3), 'wybór portu na mapie przełącza na zakładkę Porty');
await K(() => document.querySelector('#sideTabs [data-t="jobs"]').click());
ok(await K(() => window.__kap.world.tab === 'jobs' && !document.querySelector('#jobBoard').hidden), 'powrót do zakładki Misje');

// ---------- 4. przyjęcie misji: wyjście kutra z Singapuru z ładunkiem ----------
const inject = (key) => K((key) => {
  const k = window.__kap, e = k.CAT.get(key), j = k.J.makeJob(e, k.JOB_CTX, Math.random);
  k.Career.d.board[0] = j; k.Career.save(); k.renderJobs(); return { id: j.id, pay: j.pay, from: j.from.name, to: j.to.name, cargo: j.cargo, ld: j.ld, key: j.key };
}, key);
const job1 = await inject('sin|exit|kuter|laden');
ok(job1.from === 'Singapur (Pasir Panjang)' && job1.cargo && job1.cargo.qty > 0 && job1.pay > 0, 'misja testowa: ' + job1.from + ' → ' + job1.to + ', ' + job1.cargo.qty + ' ' + job1.cargo.unit + ' ' + job1.cargo.name + ', ' + job1.pay + ' $');
await K(() => document.querySelector('#jobBoard .job .go').click());
const run1 = await K(() => { const k = window.__kap, A = k.app; return { world: A.worldOpen, port: k.port.id, scen: k.port.scen[A.scen].id, ship: A.shipKey, ld: A.loading, job: A.job && A.job.id, line: document.querySelector('#jobLine').textContent, vis: !document.querySelector('#jobLine').hidden }; });
ok(!run1.world && run1.port === 'sin' && run1.scen === 'exit' && run1.ship === 'kuter' && run1.ld === 'laden', 'przyjęcie misji ustawia port, scenariusz, statek i załadowanie: ' + JSON.stringify(run1));
ok(run1.job === job1.id && run1.vis && /Misja: Singapur/.test(run1.line), 'na mostku widać wiersz misji: ' + run1.line);

// na misji statek, załadowanie, scenariusz i wiatr są zablokowane
const lk = await K(() => { const q = (x) => document.querySelector(x); return { ds: document.documentElement.dataset.mission, dis: ['#selShip', '#selLoad', '#selScen', '#windSpd', '#windDir'].map((x) => q(x).disabled), note: !q('#windLock').hidden, btn: !!q('#btnAbandon') }; });
ok(lk.ds === 'on' && lk.dis.every(Boolean) && lk.note && lk.btn, 'na misji listy statku, załadowania i scenariusza oraz suwaki wiatru są wyłączone: ' + JSON.stringify(lk));
const tryChange = await K(() => {
  const k = window.__kap, A = k.app, q = (x) => document.querySelector(x), before = { ship: A.shipKey, ld: A.loading, scen: A.scen, wS: A.windSpd, wF: A.windFrom };
  const s1 = q('#selLoad'); s1.disabled = false; s1.value = 'ballast'; s1.dispatchEvent(new Event('change')); s1.disabled = true;        // „obejście” przez skrypt też nic nie zmienia
  const s2 = q('#selShip'); s2.disabled = false; s2.value = 'motorowka'; s2.dispatchEvent(new Event('change')); s2.disabled = true;
  const w = q('#windSpd'); w.disabled = false; w.value = '20'; w.dispatchEvent(new Event('input')); w.disabled = true;
  const d = q('#windDir'); d.disabled = false; d.value = '90'; d.dispatchEvent(new Event('input')); d.disabled = true;
  return { before, after: { ship: A.shipKey, ld: A.loading, scen: A.scen, wS: A.windSpd, wF: A.windFrom }, vals: [q('#selShip').value, q('#selLoad').value, q('#windSpd').value, q('#windDir').value], job: !!A.job, windChanged: !!(A.run && A.run.windChanged) };
});
ok(JSON.stringify(tryChange.before) === JSON.stringify(tryChange.after) && tryChange.job && !tryChange.windChanged && tryChange.vals[0] === tryChange.before.ship && tryChange.vals[1] === tryChange.before.ld, 'próba zmiany statku, załadowania i wiatru na misji nic nie zmienia, misja trwa: ' + JSON.stringify(tryChange));
await page.screenshot({ path: 'm_locked.png' });
// rezygnacja z misji odblokowuje; zmiana załadowania kończy się już bez misji
const jid = await K(() => window.__kap.app.job.id);
await K(() => document.querySelector('#btnAbandon').click());
const un = await K(() => { const q = (x) => document.querySelector(x); return { job: window.__kap.app.job, line: q('#jobLine').hidden, dis: ['#selShip', '#selLoad', '#selScen', '#windSpd', '#windDir'].map((x) => q(x).disabled), note: q('#windLock').hidden }; });
ok(un.job === null && un.line && un.dis.every((d) => !d) && un.note, 'rezygnacja zdejmuje blokadę i chowa wiersz misji: ' + JSON.stringify(un));
await K(() => { const s = document.querySelector('#selLoad'); s.value = 'ballast'; s.dispatchEvent(new Event('change')); });
ok(await K(() => window.__kap.app.loading === 'ballast' && window.__kap.app.job === null), 'po rezygnacji załadowanie można zmienić');
ok(await K((id) => window.__kap.Career.d.board.some((j) => j.id === id), jid), 'misja zostaje na tablicy po rezygnacji');
await K(() => document.querySelector('#btnWorld').click());
await K(() => document.querySelector('#jobBoard .job .go').click());
ok(await K(() => window.__kap.app.job && window.__kap.app.job.id) === job1.id, 'ponowne przyjęcie tej samej karty przywraca misję');
ok(await K(() => document.querySelector('#selShip').disabled && document.querySelector('#windSpd').disabled && window.__kap.app.loading === 'laden'), 'po ponownym przyjęciu blokada wraca, a załadowanie jest z misji');

// ---------- 5. zaliczenie wyjścia: wypłata, wymiana karty ----------
// Statek 60 m przed linią celu, dziobem na jej środek (jak w prestige-ui.mjs); odległość od startu większa niż długość kadłuba.
const exitRun = (pre) => K((pre) => {
  const k = window.__kap, A = k.app; if (pre) { k.advance(5); k.rewind(1); }
  const g = A.mission.gate, mid = [(g[0][0] + g[1][0]) / 2, (g[0][1] + g[1][1]) / 2], L = A.ship.L;
  const brg = Math.atan2(g[1][1] - g[0][1], g[1][0] - g[0][0]), nrm = [Math.sin(brg), -Math.cos(brg)];
  const side = Math.sign((A.s.x - mid[0]) * nrm[0] + (A.s.y - mid[1]) * nrm[1]) || 1;
  A.s.x = mid[0] + nrm[0] * side * 60; A.s.y = mid[1] + nrm[1] * side * 60;
  A.s.psi = Math.atan2(mid[1] - A.s.y, mid[0] - A.s.x); A.s.u = 2; A.s.v = 0; A.s.r = 0; A.s.nu = 0.5; A.tel = 6; k.setTel(6);
  A.run.farthest = 10 * L; A.paused = false; A.timeScale = 1;
  for (let i = 0; i < 4000 && !A.missionDone && !A.contact; i++) k.advance(0.1);
  const d = k.Career.d;
  return { done: A.missionDone, text: document.querySelector('#banner').textContent.replace(/\s+/g, ' '), money: d.money, jobs: d.done, prestige: d.prestige, board: d.board.map((j) => j.id), n: d.board.length, job: A.job && A.job.id, careerTxt: document.querySelector('#careerBox').textContent };
}, pre);
const r1 = await exitRun(false);
ok(r1.done && /Misja wykonana: Singapur/.test(r1.text), 'karta wyniku mówi o wykonanej misji: ' + r1.text.slice(0, 160));
ok(r1.money >= Math.round(job1.pay / 2) && r1.money <= job1.pay && r1.jobs === 1, 'wypłata mieści się między połową a całością stawki: ' + r1.money + ' z ' + job1.pay);
ok(r1.n === 4 && !r1.board.includes(job1.id) && r1.job === null, 'zaliczona karta wymieniona na nową, w tablicy nadal cztery misje');
ok(await K(() => !document.querySelector('#selShip').disabled && !document.querySelector('#windSpd').disabled && document.documentElement.dataset.mission === 'off'), 'po zaliczeniu misji blokada jest zdjęta');
ok(/kasa/.test(r1.careerTxt) && r1.careerTxt.replace(/ /g, ' ').includes(String(r1.money).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')), 'kasa w pasku kariery: ' + r1.careerTxt.slice(-30));
ok(/Wybierz misję/.test(r1.text), 'karta wyniku ma przycisk „Wybierz misję”');
await page.screenshot({ path: 'm_result_job.png' });
await K(() => document.querySelector('#bnJobs').click());
ok(await K(() => window.__kap.app.worldOpen && window.__kap.world.tab === 'jobs' && document.querySelectorAll('#jobBoard .job').length === 4), '„Wybierz misję” otwiera zakładkę Misje z czterema kartami');
await page.screenshot({ path: 'm_jobs_after.png' });

// ---------- 6. cofnięcie czasu: bez wypłaty, misja zostaje ----------
const job2 = await inject('sin|exit|kuter|laden');
await K(() => document.querySelector('#jobBoard .job .go').click());
const moneyBefore = await K(() => window.__kap.Career.d.money);
const r2 = await exitRun(true);
ok(r2.done && r2.money === moneyBefore && r2.jobs === 1, 'po cofnięciu czasu brak wypłaty (kasa ' + r2.money + ')');
ok(/Misja nie jest zaliczona/.test(r2.text) && r2.board.includes(job2.id) && r2.job === job2.id, 'komunikat o niezaliczonej misji, karta zostaje na liście, misja trwa');

// ---------- 7. zasady statków śródlądowych i ważność misji (próbkowanie w trybie bez blokad) ----------
const sweep = await K(() => {
  const k = window.__kap, r = { n: 0, inland: 0, bad: [], kinds: {}, ships: new Set() };
  k.Career.cheat = true;
  for (let i = 0; i < 150; i++) {
    k.rerollBoard();
    for (const j of k.Career.d.board) {
      r.n++; r.kinds[j.kind] = (r.kinds[j.kind] || 0) + 1; r.ships.add(j.k);
      if (!k.jobValid(j)) r.bad.push('niedozwolona ' + j.key);
      if (j.from.name === j.to.name) r.bad.push('pusta trasa ' + j.key);
      if (['motorowka', 'barka'].includes(j.k)) { r.inland++; if (j.kind !== 'river' || !k.J.RIVERS[j.port]) r.bad.push('śródlądowy poza rzeką ' + j.key); }
      if (j.ld === 'laden' && !j.cargo) r.bad.push('bez ładunku ' + j.key);
      if (!(j.pay > 0)) r.bad.push('bez zapłaty ' + j.key);
    }
    if (k.Career.d.board.length !== 4) r.bad.push('liczba misji ' + k.Career.d.board.length);
  }
  k.Career.cheat = false;
  return { n: r.n, inland: r.inland, bad: r.bad.slice(0, 5), kinds: r.kinds, ships: [...r.ships].sort() };
});
ok(sweep.bad.length === 0, 'próbkowanie ' + sweep.n + ' misji bez blokad: same dozwolone (' + (sweep.bad.join('; ') || 'brak błędów') + ')');
ok(sweep.inland > 10 && ['river', 'sea', 'local'].every((k) => sweep.kinds[k] > 0), 'trafiają się misje rzeczne (' + sweep.inland + '), morskie i lokalne: ' + JSON.stringify(sweep.kinds));
ok(sweep.ships.length >= 12, 'z całym prestiżem w puli są wszystkie statki: ' + sweep.ships.join(', '));

// ---------- 8. zerowanie postępu: kasa 0, cztery nowe misje, tylko łatwe ----------
await K(() => { window.__kap.Career.cheat = false; window.__kap.openRank(); });
await K(() => document.querySelector('#rkReset').click());
await K(() => document.querySelector('#rkReset').click());
await page.waitForTimeout(150);
const rs = await K(() => { const k = window.__kap, d = k.Career.d; return { money: d.money, done: d.done, n: d.board.length, valid: d.board.every((j) => k.jobValid(j)), maxM: Math.max(...d.board.map((j) => j.m)) }; });
ok(rs.money === 0 && rs.done === 0 && rs.n === 4 && rs.valid && rs.maxM <= 1.0 + 1e-9, 'po zerowaniu: kasa 0, cztery misje, wszystkie z puli startowej (m ≤ 1,0): ' + JSON.stringify(rs));

// ---------- 9. telefon i ciemny motyw ----------
await K(() => { document.querySelector('#btnRankClose').click(); window.__kap.openWorld('jobs'); });
await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(400);
const ph = await K(() => ({ w: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, jobs: document.querySelectorAll('#jobBoard .job').length }));
ok(ph.w <= ph.cw + 1 && ph.jobs === 4, 'telefon 390 px: bez poziomego przewijania strony, cztery karty (' + ph.w + ' / ' + ph.cw + ')');
await page.screenshot({ path: 'm_jobs_phone.png' });

const errs = logs.filter((l) => /^(error|PAGEERROR)/.test(l) && !/Failed to load resource/.test(l));   // zablokowane żądania sieciowe (czcionki) to nie błąd gry
ok(errs.length === 0, 'brak błędów w konsoli' + (errs.length ? ': ' + errs.join(' | ') : ''));
await browser.close();
console.log(fails ? '\nBŁĘDÓW: ' + fails : '\nWszystko zaliczone');
process.exit(fails ? 1 : 0);
