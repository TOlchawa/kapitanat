// The result window (mission done or failed) hides the ship and tug controls.
// Desktop: the panel sections Machine, Rudder and Side help disappear. Touch mode: the rudder and engine buttons and the bow thruster / tug rows disappear.
// After "Od nowa" or a time rewind everything comes back and the touch button height (--touch-b) is measured again.
// Run from this directory: node wrap.mjs ../mostek.html wrapped.html && node ended-ui.mjs   (PHASER_JS=path to phaser.min.js)
import { open } from './shot.mjs';

let bad = 0;
const ok = (c, m, extra = '') => { console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra ? '  ' + extra : '')); if (!c) bad++; };
const noise = (l) => l.includes('GL Driver') || l.includes('Failed to load resource');
const K = (page, fn, arg) => page.evaluate(fn, arg);

// Puts the ship beside the target berth: gap [m], closing speed v [m/s], angle to the quay dAng [deg]; engine stop. Returns true when contact happened.
const dock = (page, gap, v, dAng) => K(page, ([gap, v, dAng]) => {
  const k = window.__kap, A = k.app, D = Math.PI / 180, b = k.port.berths[A.mission.berth], h = A.ship.B / 2 + gap;
  A.s.x = b.mid[0] + b.w[0] * h; A.s.y = b.mid[1] + b.w[1] * h;
  A.s.psi = Math.atan2(-b.w[0], b.w[1]) + dAng * D; A.s.u = 0; A.s.v = -v; A.s.r = 0; A.s.nu = 0; A.tel = 4; k.setTel(4);
  A.paused = false; A.timeScale = 1;
  for (let i = 0; i < 4000 && !A.contact; i++) k.advance(0.1);
  return !!A.contact;
}, [gap, v, dAng]);
const state = (page) => K(page, () => {
  const R = document.documentElement, on = (s) => { const e = document.querySelector(s); return !!e && e.offsetParent !== null && e.getBoundingClientRect().width > 0; };
  const sec = (name) => [...document.querySelectorAll('.panel .sec')].filter((s) => s.querySelector('h2') && s.querySelector('h2').textContent.trim().startsWith(name)).map((s) => s.offsetParent !== null)[0];
  return {
    ended: R.dataset.ended, banner: on('#banner'), tone: document.querySelector('#banner').dataset.tone, result: document.querySelector('#banner').classList.contains('result'),
    machine: sec('Maszyna'), steer: sec('Ster'), assist: sec('Pomoc boczna'), wind: sec('Wiatr'),
    pads: on('#touch'), tLeft: on('#tLeft'), tStop: on('#tStop'), tugs: on('#tugs'), rows: ['#tgThr', '#tgBow', '#tgStern'].map((s) => on(s)),
    touchB: R.style.getPropertyValue('--touch-b'),
  };
});

{
  const { browser, page, logs } = await open({ w: 1440, h: 900, dsf: 1, scheme: 'light', ship: 'pctc', load: 'laden' });
  await K(page, () => { const k = window.__kap; k.startPort('sin', k.PORTS.find((p) => p.id === 'sin').scen.findIndex((s) => s.id === 'entry')); });
  await page.waitForTimeout(500);

  // ---------- desktop: panel ----------
  let s = await state(page);
  ok(!s.banner && s.machine && s.steer && s.assist, 'desktop, start: Machine, Rudder and Side help are visible', JSON.stringify(s));
  ok(await dock(page, 1.2, 1.6, 20), 'hard docking: contact');
  await page.waitForTimeout(400);
  s = await state(page);
  ok(s.banner && s.tone === 'bad' && s.ended === 'on', 'desktop: failure window and data-ended=on', JSON.stringify(s));
  ok(!s.machine && !s.steer && !s.assist, 'desktop: after a failed maneuver Machine, Rudder and Side help are hidden', JSON.stringify(s));
  ok(s.wind, 'desktop: the Wind section stays (it does not steer the ship)');
  await K(page, () => window.__kap.rewind(15)); await page.waitForTimeout(300);
  s = await state(page);
  ok(!s.banner && s.ended === 'off' && s.machine && s.steer && s.assist, 'desktop: time rewind hides the window and brings the controls back', JSON.stringify(s));
  ok(await dock(page, 1.2, 1.6, 20), 'second contact');
  await page.waitForTimeout(300);
  await page.click('#bnReset'); await page.waitForTimeout(400);
  s = await state(page);
  ok(!s.banner && s.ended === 'off' && s.machine && s.steer && s.assist, 'desktop: "Od nowa" brings the controls back', JSON.stringify(s));
  ok(await dock(page, 1.2, 0.05, 2), 'docking within limits: contact');
  await page.waitForTimeout(500);
  s = await state(page);
  ok(s.banner && s.result && s.tone === 'ok' && s.ended === 'on' && !s.machine && !s.steer && !s.assist, 'desktop: the result card (mission done) also hides the controls', JSON.stringify(s));
  await page.click('#bnReset'); await page.waitForTimeout(400);

  // ---------- touch mode: buttons and side help rows ----------
  await page.click('#btnTouch'); await page.waitForTimeout(800);
  s = await state(page);
  ok(s.pads && s.tLeft && s.tStop && s.tugs && s.rows.every(Boolean) && parseInt(s.touchB, 10) > 40, 'touch, start: rudder and engine buttons and three side help rows are visible (--touch-b ' + s.touchB + ')', JSON.stringify(s));
  ok(await dock(page, 1.2, 1.6, 20), 'touch: hard docking');
  await page.waitForTimeout(500);
  s = await state(page);
  ok(s.banner && s.tone === 'bad' && !s.pads && !s.tLeft && !s.tStop && !s.tugs && s.rows.every((v) => !v), 'touch: after a failed maneuver the rudder and engine buttons and the side help rows are hidden', JSON.stringify(s));
  ok(parseInt(s.touchB, 10) === 0, 'touch: button height is not measured while hidden (--touch-b = ' + s.touchB + ')');
  await K(page, () => window.__kap.rewind(15)); await page.waitForTimeout(400);
  s = await state(page);
  ok(!s.banner && s.pads && s.tLeft && s.tugs && s.rows.every(Boolean) && parseInt(s.touchB, 10) > 40, 'touch: time rewind brings the buttons and rows back', JSON.stringify(s));
  ok(await dock(page, 1.2, 0.05, 2), 'touch: docking within limits');
  await page.waitForTimeout(500);
  s = await state(page);
  ok(s.banner && s.result && !s.pads && !s.tugs, 'touch: the result card (mission done) hides the buttons and rows', JSON.stringify(s));
  await page.click('#bnReset'); await page.waitForTimeout(500);
  s = await state(page);
  ok(!s.banner && s.pads && s.tugs && s.rows.every(Boolean), 'touch: "Od nowa" brings the buttons and rows back', JSON.stringify(s));

  const errs = logs.filter((l) => (l.startsWith('error') || l.startsWith('PAGEERROR')) && !noise(l));
  ok(errs.length === 0, 'no console errors', errs.join(' | '));
  await browser.close();
}

console.log(bad ? 'FAILED: ' + bad : 'ALL OK');
process.exit(bad ? 1 : 0);
