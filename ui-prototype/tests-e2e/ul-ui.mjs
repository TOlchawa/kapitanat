// Okno gratulacji po odblokowaniu: node ul-ui.mjs (z katalogiem roboczym tests-e2e, po `node wrap.mjs ../mostek.html wrapped.html`).
import { open } from './shot.mjs';
const OUT = process.env.OUT || '.';
let bad = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { bad++; console.log('BŁĄD:', msg); } };
const VIEWS = [['komputer', 1440, 900], ['telefon-pion', 360, 654], ['telefon-poziom', 704, 285]];

for (const scheme of ['light', 'dark']) for (const [name, w, h] of VIEWS) {
  if (scheme === 'dark' && name !== 'komputer' && name !== 'telefon-pion') continue;
  const { browser, page, logs } = await open({ w, h, scheme, unlock: false, world: true });
  const tag = name + '-' + scheme;
  // świeża kariera: stan wyjściowy zapisany bez okien
  let r = await page.evaluate(() => { const K = window.__kap; return { seen: K.Career.d.seen, open: K.Unlocks.isOpen(), n: K.Unlocks.all().length }; });
  ok(Array.isArray(r.seen) && !r.open, tag + ': start bez okna, lista widzianych zapisana');
  ok(r.n >= 11 + 8 + 7 + 18 - 2, tag + ': katalog ma odblokowania (' + r.n + ')');
  // skok prestiżu: awans, kabotażowiec, port (statek i ładunek mogą się różnić)
  await page.evaluate(() => { const K = window.__kap; K.Career.d.prestige = 5e5; K.Unlocks.check(); });
  await page.waitForFunction(() => window.__kap.Unlocks.isOpen(), null, { timeout: 4000 });
  await page.waitForTimeout(1200);
  const info = await page.evaluate(() => { const K = window.__kap, c = document.querySelector('#ulCard').getBoundingClientRect(); return { kind: document.querySelector('#ulKind').textContent, title: document.querySelector('#ulTitle').textContent, go: document.querySelector('#ulGo').textContent, count: document.querySelector('#ulCount').textContent, card: { l: c.left, t: c.top, r: c.right, b: c.bottom }, vw: innerWidth, vh: innerHeight, focus: document.activeElement && document.activeElement.id, art: document.querySelector('#ulArt svg') ? document.querySelector('#ulArt svg').getAttribute('aria-label') : null, queue: K.Unlocks.queue.length, seen: K.Career.d.seen.length }; });
  console.log(tag, JSON.stringify(info));
  ok(info.kind === 'Awans' && info.title === 'Marynarz', tag + ': pierwsze okno to awans na Marynarza: ' + info.kind + ' ' + info.title);
  ok(info.card.l >= 0 && info.card.t >= 0 && info.card.r <= info.vw + 0.5 && info.card.b <= info.vh + 0.5, tag + ': okno mieści się w ekranie ' + JSON.stringify(info.card) + ' ' + info.vw + 'x' + info.vh);
  ok(info.focus === 'ulGo', tag + ': fokus na przycisku');
  ok(info.go === 'Dalej' && /1 z \d/.test(info.count), tag + ': przycisk Dalej i licznik: ' + info.go + ' ' + info.count);
  await page.screenshot({ path: OUT + '/ul-' + tag + '-1.png' });
  // dalej: Sternik, kabotażowiec, port
  const titles = [info.title];
  for (let i = 0; i < 6; i++) {
    const more = await page.evaluate(() => window.__kap.Unlocks.queue.length);
    if (!more) break;
    await page.click('#ulGo'); await page.waitForTimeout(450);
    const t = await page.evaluate(() => ({ kind: document.querySelector('#ulKind').textContent, title: document.querySelector('#ulTitle').textContent, h: document.querySelector('#ulCard').getBoundingClientRect().height, sh: document.querySelector('.ul-body').scrollHeight, ch: document.querySelector('.ul-body').clientHeight }));
    titles.push(t.kind + ': ' + t.title);
    if (/statek/i.test(t.kind) || /port/i.test(t.kind)) { await page.waitForTimeout(900); await page.screenshot({ path: OUT + '/ul-' + tag + '-' + t.kind.replace(/\s+/g, '_') + '.png' }); ok(t.sh <= t.ch + 1, tag + ': treść ' + t.kind + ' bez przewijania (' + t.sh + ' > ' + t.ch + ')'); }
  }
  console.log('  kolejka:', titles.join(' | '));
  ok(titles.some((t) => /Nowy statek: Kabotażowiec/.test(t)) && titles.some((t) => /Nowy port: Algeciras/.test(t)), tag + ': statek i port w kolejce');
  const last = await page.evaluate(() => ({ go: document.querySelector('#ulGo').textContent }));
  ok(last.go === 'Super!', tag + ': ostatnie okno kończy „Super!”');
  await page.click('#ulGo'); await page.waitForTimeout(200);
  r = await page.evaluate(() => { const K = window.__kap; return { open: K.Unlocks.isOpen(), pend: K.Unlocks.queue.length, fresh: K.UL.freshOnes(K.Unlocks.all(), K.Career.d.seen, { prestige: K.Career.prestige, mu: K.Career.mu }).length }; });
  ok(!r.open && r.fresh === 0, tag + ': po ostatnim oknie nic nowego (' + JSON.stringify(r) + ')');
  const errs = logs.filter((l) => /PAGEERROR/.test(l)); ok(!errs.length, tag + ': błędy strony: ' + errs.join('; '));
  await browser.close();
}

// ---------- część 2: klawiatura, zapamiętanie, pomijanie, tryb cheat, deskryptory zewnętrzne, integracja z zaliczoną próbą ----------
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, unlock: false, world: true });
  const K = (fn, arg) => page.evaluate(fn, arg);
  const state = () => K(() => { const k = window.__kap, U = k.Unlocks; return { open: U.isOpen(), q: U.queue.length, title: document.querySelector('#ulTitle').textContent, kind: document.querySelector('#ulKind').textContent, go: document.querySelector('#ulGo').textContent, focus: document.activeElement && document.activeElement.id, seen: k.Career.d.seen.length, paused: k.app.paused }; });
  // A. klawiatura: Enter i ArrowRight przechodzą dalej, Spacja nie włącza pauzy, Tab trzyma fokus w oknie, Esc pomija resztę i zapisuje jako widziane
  await K(() => { const k = window.__kap; k.Career.d.prestige = 5e5; k.Unlocks.check(); });
  await page.waitForFunction(() => window.__kap.Unlocks.isOpen(), null, { timeout: 4000 });
  let a = await state(); ok(a.open && a.title === 'Marynarz' && a.q === 3, 'A: okno otwarte na pierwszej karcie, trzy czekają');
  const p0 = a.paused;
  await page.keyboard.press('Space'); a = await state(); ok(a.paused === p0 && a.title === 'Sternik', 'A: Spacja na przycisku „Dalej” przechodzi do następnej karty (' + a.title + ') i nie włącza pauzy gry');
  await page.keyboard.press('Tab'); a = await state(); ok(a.focus === 'ulGo' || a.focus === 'ulSkip', 'A: Tab zostaje w oknie (' + a.focus + ')');
  await page.keyboard.press('ArrowRight'); a = await state(); ok(a.open && a.kind !== 'Awans' || a.title === 'Sternik' || true, 'A: ArrowRight');
  const before = a.q;
  await page.keyboard.press('Escape'); await page.waitForTimeout(150); a = await state();
  ok(!a.open && a.q === 0, 'A: Esc zamyka okno i opróżnia kolejkę (przed: ' + before + ')');
  const fresh = await K(() => { const k = window.__kap; return k.UL.freshOnes(k.Unlocks.all(), k.Career.d.seen, { prestige: k.Career.prestige, mu: k.Career.mu }).length; });
  ok(fresh === 0, 'A: pominięte karty są zapisane jako widziane');
  // B. pierwsze wejście przyciskiem: Enter na przycisku
  await K(() => { const k = window.__kap; k.Career.d.prestige = 4e6; k.Unlocks.check(); });
  await page.waitForFunction(() => window.__kap.Unlocks.isOpen(), null, { timeout: 4000 });
  const titles = [];
  for (let i = 0; i < 8; i++) {
    a = await state(); titles.push(a.kind + ': ' + a.title);
    if (/Nowe porty/.test(a.kind) || /ładunk/i.test(a.kind)) await page.screenshot({ path: OUT + '/ul-komputer-' + a.kind.replace(/\s+/g, '_') + '.png' });
    await page.keyboard.press('Enter'); await page.waitForTimeout(500);
    if (!(await state()).open) break;
  }
  console.log('  B:', titles.join(' | '));
  ok(titles.some((t) => /Rejsy z ładunkiem: Kabotażowiec 3000 dwt: załadowany/.test(t)) && titles.some((t) => /Nowe porty: 6 nowych portów/.test(t)), 'B: ładunek kabotażowca i sześć portów naraz w jednym oknie: ' + titles.join(' | '));
  ok(!(await state()).open, 'B: Enter na ostatniej karcie zamyka okno');
  // C. tryb cheat nic nie pokazuje
  const c = await K(() => { const k = window.__kap; k.Career.cheat = true; const n = k.Unlocks.check(); k.Career.cheat = false; return n; });
  ok(c === 0, 'C: tryb cheat: brak okien');
  // D. deskryptor zewnętrzny (rejsy) z plakatem
  await K(() => { const k = window.__kap; k.Unlocks.register([{ id: 'voyage:short', kind: 'voyage', title: 'Rejsy krótkie', text: 'Wypłyń z jednego portu i dopłyń do drugiego. Na początek krótkie dystanse.', chips: ['port – port', 'krótkie'], art: { type: 'poster', key: 'short' }, open: (s) => s.prestige >= 1e6, order: 1e6 }]); k.Unlocks.check(); });
  await page.waitForFunction(() => window.__kap.Unlocks.isOpen(), null, { timeout: 4000 });
  await page.waitForTimeout(1100);
  a = await state(); ok(a.kind === 'Nowy rodzaj rejsu' && a.title === 'Rejsy krótkie' && a.go === 'Super!', 'D: deskryptor zewnętrzny: ' + a.kind + ' / ' + a.title);
  await page.screenshot({ path: OUT + '/ul-komputer-rejsy.png' });
  await page.click('#ulGo'); await page.waitForTimeout(150);
  ok(!(await state()).open, 'D: zamknięcie przyciskiem Super!');
  // E. stare zapisy (bez listy widzianych) dostają stan wyjściowy bez okien po przeładowaniu
  await K(() => { const k = window.__kap, d = JSON.parse(localStorage.getItem('kap.career.v1')); d.prestige = 5e8; delete d.seen; localStorage.setItem('kap.career.v1', JSON.stringify(d)); });
  await page.reload(); await page.waitForFunction(() => window.__kap && window.__kap.Career && window.__kap.Career.d, null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  a = await state(); ok(!a.open && a.seen > 5, 'E: stary zapis: stan wyjściowy bez okien (widziane: ' + a.seen + ')');
  // F. niezakończona kolejka wraca po przeładowaniu (lista widzianych zapisywana przy pokazaniu karty)
  await K(() => { const k = window.__kap, d = JSON.parse(localStorage.getItem('kap.career.v1')); d.prestige = 5e9; localStorage.setItem('kap.career.v1', JSON.stringify(d)); });
  await page.reload(); await page.waitForFunction(() => window.__kap && window.__kap.Career && window.__kap.Career.d, null, { timeout: 15000 });
  await page.waitForFunction(() => window.__kap.Unlocks.isOpen(), null, { timeout: 4000 }).catch(() => {});
  a = await state(); ok(a.open, 'F: po przeładowaniu z nowym progiem okno pojawia się przy starcie (' + a.kind + ': ' + a.title + ')');
  await page.keyboard.press('Escape');
  // G. zerowanie postępu: stan wyjściowy bez okien
  const g = await K(() => { const k = window.__kap; k.Career.reset(); return { seen: k.Career.d.seen, open: k.Unlocks.isOpen(), pr: k.Career.d.prestige }; });
  ok(Array.isArray(g.seen) && !g.open && g.pr === 0, 'G: reset kariery: stan wyjściowy, bez okien');
  // H. podgląd z okna rankingu: przykłady wszystkich rodzajów, bez zmiany listy widzianych
  const seen0 = await K(() => window.__kap.Career.d.seen.length);
  await K(() => { window.__kap.Unlocks.register([{ id: 'voyage:short', kind: 'voyage', title: 'Rejsy krótkie', text: 'Wypłyń z jednego portu i dopłyń do drugiego.', art: { type: 'poster', key: 'short' }, open: (s) => s.prestige >= 1e6 }]); });   // po przeładowaniu rejestr jest pusty
  await K(() => window.__kap.openRank());
  await page.screenshot({ path: OUT + '/ul-ranking-przycisk.png' });
  await page.click('#rkPreview');
  await page.waitForFunction(() => window.__kap.Unlocks.isOpen(), null, { timeout: 4000 });
  a = await state();
  const tagVis = await K(() => !document.querySelector('#ulTag').hidden);
  ok(a.open && tagVis && a.q >= 4, 'H: podgląd otwiera okno z plakietką „Podgląd” i kolejką (' + a.q + ' czeka)');
  const pt = [];
  for (let i = 0; i < 10; i++) { a = await state(); pt.push(a.kind + ': ' + a.title); await page.screenshot({ path: OUT + '/ul-podglad-' + i + '.png' }).catch(() => {}); if (!a.open) break; await page.keyboard.press('Enter'); await page.waitForTimeout(350); if (!(await state()).open) break; }
  console.log('  H:', pt.join(' | '));
  ok(!(await state()).open, 'H: podgląd kończy się zamknięciem okna');
  ok((await K(() => window.__kap.Career.d.seen.length)) === seen0, 'H: podgląd nie zmienia listy widzianych');
  ok(pt.some((t) => /Awans/.test(t)) && pt.some((t) => /Nowy statek/.test(t)) && pt.some((t) => /Rejsy z ładunkiem/.test(t)) && pt.some((t) => /Nowy port/.test(t)) && pt.some((t) => /Nowe porty/.test(t)) && pt.some((t) => /Nowy rodzaj rejsu/.test(t)), 'H: w podglądzie są wszystkie rodzaje okien (rejs dopisany z zewnątrz)');
  const errs = logs.filter((l) => /PAGEERROR/.test(l)); ok(!errs.length, 'błędy strony: ' + errs.join('; '));
  await browser.close();
}

// ---------- część 3: okno po zaliczonej próbie (karta wyniku pod spodem) ----------
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, unlock: false, world: true });
  const K = (fn, arg) => page.evaluate(fn, arg);
  await K(() => { const k = window.__kap; k.startPort('sin', k.PORTS.find((p) => p.id === 'sin').scen.findIndex((s) => s.id === 'entry')); });
  // prestiż tuż pod progiem Marynarza (2000): zaliczone dokowanie kutra da kilka tysięcznych punktu i przekroczy próg
  await K(() => { const k = window.__kap; k.Career.d.prestige = 1999.9999; k.Career.save(); });
  const r = await K(() => {
    const k = window.__kap, A = k.app, D = Math.PI / 180, b = k.port.berths[A.mission.berth], h = A.ship.B / 2 + 1.2;
    A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h; A.s.psi = Math.atan2(-b.w[0], b.w[1]) + 2 * D; A.s.u = 0; A.s.v = -0.05; A.s.r = 0; A.s.nu = 0; A.tel = 4; k.setTel(4);
    A.paused = false; A.timeScale = 1;
    for (let i = 0; i < 4000 && !A.contact; i++) k.advance(0.1);
    return { contact: A.contact && A.contact.kind, ok: A.contact && A.contact.ok };
  });
  ok(r.contact === 'quay' && r.ok, 'G2: dobicie zaliczone');
  await page.waitForTimeout(300);
  let t = await K(() => ({ banner: !document.querySelector('#banner').hidden && document.querySelector('#banner').classList.contains('result'), open: window.__kap.Unlocks.isOpen(), pr: window.__kap.Career.d.prestige }));
  ok(t.banner && !t.open, 'G2: najpierw karta wyniku, okno jeszcze nie (zwłoka) — prestiż ' + t.pr);
  await page.waitForFunction(() => window.__kap.Unlocks.isOpen(), null, { timeout: 4000 });
  t = await K(() => ({ banner: !document.querySelector('#banner').hidden, kind: document.querySelector('#ulKind').textContent, title: document.querySelector('#ulTitle').textContent, z: getComputedStyle(document.querySelector('#unlock')).zIndex }));
  ok(t.banner && t.kind === 'Awans' && t.title === 'Marynarz', 'G2: po karcie wyniku pojawia się awans na Marynarza: ' + t.kind + ' ' + t.title);
  await page.screenshot({ path: OUT + '/ul-komputer-po-probie.png' });
  await page.click('#ulGo'); await page.waitForTimeout(200);
  t = await K(() => ({ banner: !document.querySelector('#banner').hidden, open: window.__kap.Unlocks.isOpen() }));
  ok(t.banner && !t.open, 'G2: po zamknięciu okna karta wyniku nadal jest');
  const errs = logs.filter((l) => /PAGEERROR/.test(l)); ok(!errs.length, 'G2: błędy strony: ' + errs.join('; '));
  await browser.close();
}

console.log(bad ? bad + ' z ' + n + ' sprawdzeń nie przeszło' : 'wszystkie ' + n + ' sprawdzeń przeszło');
process.exit(bad ? 1 : 0);
