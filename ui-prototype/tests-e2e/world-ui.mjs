import { open } from './shot.mjs';
const log = [];
const ok = (c, m) => log.push((c ? 'OK    ' : 'BŁĄD ') + m);
{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', world: true });
  await page.waitForTimeout(1500);
  const st = () => page.evaluate(() => {
    const K = window.__kap, A = K.app;
    return { open: A.worldOpen, port: K.port.id, ship: A.shipKey, load: A.loading, scen: K.port.scen[A.scen].id, contact: A.contact ? A.contact.kind : null, hidden: document.querySelector('#world').hidden, sel: K.world.sel, t: A.s.t };
  });
  let s = await st();
  ok(s.open && !s.hidden, 'na starcie otwarta mapa świata ' + JSON.stringify(s));
  await page.click('#sideTabs [data-t="ports"]');                       // na starcie panel pokazuje zakładkę Misje, lista portów jest w zakładce Porty
  const names = await page.$$eval('.wl-item', (els) => els.map((e) => e.dataset.id));
  ok(names.length === 19, 'lista portów: ' + names.length + ' → ' + names.join(','));
  await page.click('.wl-item[data-id="rtm"]');
  await page.waitForTimeout(900);
  s = await st();
  ok(s.sel === 'rtm', 'wybrano rtm z listy');
  const card = await page.$eval('#worldCard', (e) => e.innerText);
  ok(/Rotterdam/.test(card), 'karta pokazuje Rotterdam');
  await page.selectOption('#wShip', 'vlcc');
  await page.selectOption('#wLoad', 'ballast');
  const nScen = await page.$$eval('#worldCard .wscen .btn', (b) => b.length);
  log.push('przyciski scenariuszy rtm: ' + nScen);
  await page.screenshot({ path: 'c_world_card.png' });
  await page.click('#worldCard .wscen .btn[data-i="1"]');
  await page.waitForTimeout(800);
  s = await st();
  ok(!s.open && s.hidden && s.port === 'rtm' && s.ship === 'vlcc' && s.load === 'ballast' && !s.contact, 'start scenariusza 1: ' + JSON.stringify(s));
  await page.screenshot({ path: 'c_port_rtm.png' });
  await page.keyboard.press('w');
  await page.waitForTimeout(400);
  s = await st();
  ok(s.open, 'klawisz W otwiera mapę');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  s = await st();
  ok(!s.open, 'Esc zamyka mapę');
  await page.click('#btnWorld');
  await page.waitForTimeout(500);
  const pos = await page.evaluate(() => {
    const K = window.__kap;
    const q = K.world.screen.find((o) => o.o.p.id === 'sin') || K.world.screen[0];
    const r = document.querySelector('#worldCanvas').getBoundingClientRect();
    return { id: q.o.p.id, x: r.left + q.x, y: r.top + q.y };
  });
  await page.mouse.click(pos.x, pos.y);
  await page.waitForTimeout(900);
  s = await st();
  ok(s.sel === pos.id, 'klik w znacznik na mapie wybiera ' + pos.id + ' (sel=' + s.sel + ')');
  await page.screenshot({ path: 'c_world_marker.png' });
  await page.click('#btnWorldBack');
  await page.waitForTimeout(300);
  s = await st();
  ok(!s.open, 'przycisk Wróć do mostka');
  const errs = logs.filter((l) => !l.includes('GL Driver') && !l.includes('Failed to load'));
  ok(errs.length === 0, 'brak błędów konsoli ' + errs.join(' / '));
  await browser.close();
}
for (const [name, w, h, scheme] of [['dark', 1440, 900, 'dark'], ['phone', 390, 844, 'light'], ['phonedark', 390, 844, 'dark']]) {
  const { browser, page } = await open({ w, h, dsf: 1, scheme, world: true });
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__kap.selectPort('sin', true));
  await page.waitForTimeout(1300);
  await page.screenshot({ path: 'c_world_' + name + '.png' });
  const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  ok(ov.sw <= ov.cw + 1, name + ': brak poziomego przewijania (' + ov.sw + '/' + ov.cw + ')');
  await browser.close();
}
console.log(log.join('\n'));
