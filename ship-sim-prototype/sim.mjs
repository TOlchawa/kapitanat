// Prototyp weryfikujący projekt symulatora statków (3 DOF, siły i momenty). Nie jest to kod produkcyjny.
export const RHO = 1025, RHO_AIR = 1.225, G = 9.81, KN = 0.514444;
const PI = Math.PI;
const sgn = (x) => (x < 0 ? -1 : 1);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

// ---------- definicje statków (dane) ----------
export const SHIPS = {
  feeder: {
    name: 'Feeder 1000 TEU', L: 150, B: 23.0, prop: 'CPP', powerW: 9.0e6, vDesignKn: 18, etaD: 0.7,
    rudderAreaRatio: 1 / 60, thrusterW: 0.8e6, thrusterX: 0.42, xWindFrac: 0.03,
    loading: {
      laden: { T: 8.5, Cb: 0.68, AL: 2200, AF: 380 },
      ballast: { T: 6.0, Cb: 0.62, AL: 2600, AF: 420 },
    },
    tug: { n: 1, bpT: 50 },
  },
  ulcv: {
    name: 'ULCV 24 000 TEU', L: 399.9, B: 61.5, prop: 'FPP', powerW: 70.95e6, vDesignKn: 22.6, etaD: 0.7,
    rudderAreaRatio: 1 / 50, thrusterW: 4.0e6, thrusterX: 0.42, xWindFrac: 0.0,
    loading: {
      laden: { T: 16.0, Cb: 0.66, AL: 12000, AF: 2200 },
      ballast: { T: 11.0, Cb: 0.62, AL: 14500, AF: 2400 },
    },
    tug: { n: 3, bpT: 80 },
  },
  vlcc: {
    name: 'VLCC 320 000 dwt', L: 330, B: 58.0, prop: 'FPP', powerW: 25e6, vDesignKn: 15, etaD: 0.7,
    rudderAreaRatio: 1 / 70, thrusterW: 0, thrusterX: 0.42, xWindFrac: -0.06,
    loading: {
      laden: { T: 22.0, Cb: 0.83, AL: 4000, AF: 1500 },
      ballast: { T: 9.0, Cb: 0.76, AL: 8000, AF: 1900 },
    },
    tug: { n: 3, bpT: 60 },
  },
  pctc: {
    name: 'PCTC 6 500 aut', L: 200, B: 35.0, prop: 'FPP', powerW: 14e6, vDesignKn: 19.5, etaD: 0.7,
    rudderAreaRatio: 1 / 55, thrusterW: 1.5e6, thrusterX: 0.42, xWindFrac: 0.04,
    loading: {
      laden: { T: 9.0, Cb: 0.62, AL: 5300, AF: 1100 },
      ballast: { T: 6.5, Cb: 0.58, AL: 5800, AF: 1150 },
    },
    tug: { n: 2, bpT: 50 },
  },
  // --- klasy dodane 2026-11-29 (drabina prestiżu: od kutra do lotniskowca i ULCC). Parametry z pamięci, jak reszta; kalibracja: calibrate5.mjs ---
  kuter: {
    name: 'Duży kuter rybacki 25 m', L: 25, B: 7.0, prop: 'CPP', powerW: 0.45e6, vDesignKn: 10, etaD: 0.65,
    rudderAreaRatio: 1 / 30, thrusterW: 0, thrusterX: 0.42, xWindFrac: 0.05,
    loading: {
      laden: { T: 3.0, Cb: 0.50, AL: 110, AF: 28 },
      ballast: { T: 2.3, Cb: 0.45, AL: 130, AF: 32 },
    },
    tug: { n: 0, bpT: 0 },
  },
  coaster: {
    name: 'Kabotażowiec 3000 dwt', L: 90, B: 14.0, prop: 'CPP', powerW: 1.8e6, vDesignKn: 11.5, etaD: 0.7,
    rudderAreaRatio: 1 / 55, thrusterW: 0.25e6, thrusterX: 0.42, xWindFrac: -0.10,
    loading: {
      laden: { T: 5.4, Cb: 0.78, AL: 650, AF: 140 },
      ballast: { T: 3.4, Cb: 0.70, AL: 850, AF: 170 },
    },
    tug: { n: 1, bpT: 15 },
  },
  panamax: {
    name: 'Kontenerowiec Panamax 4500 TEU', L: 294, B: 32.3, prop: 'FPP', powerW: 36e6, vDesignKn: 24, etaD: 0.7,
    rudderAreaRatio: 1 / 55, thrusterW: 2.0e6, thrusterX: 0.42, xWindFrac: 0.0,
    loading: {
      laden: { T: 12.0, Cb: 0.64, AL: 7800, AF: 1200 },
      ballast: { T: 8.0, Cb: 0.58, AL: 9000, AF: 1300 },
    },
    tug: { n: 2, bpT: 60 },
  },
  carrier: {
    name: 'Lotniskowiec 100 000 t', L: 333, B: 41.0, prop: 'FPP', powerW: 194e6, vDesignKn: 31, etaD: 0.65,
    rudderAreaRatio: 1 / 45, thrusterW: 0, thrusterX: 0.42, xWindFrac: 0.0,
    loading: {
      laden: { T: 11.3, Cb: 0.63, AL: 9500, AF: 1900 },
      ballast: { T: 9.8, Cb: 0.58, AL: 10200, AF: 2000 },
    },
    tug: { n: 4, bpT: 60 },
  },
  // --- klasy dodane 2026-12-11 (plan: https://claude.ai/artifact/2B6d3k4Cd5DsFEgGHmGWxB); kalibracja: calibrate5.mjs ---
  carrierw: {   // lotniskowiec szerokokadłubowy: KONCEPCYJNY (brak odpowiednika; prawdziwe mają ok. 41 m na linii wodnej). Kadłub 52 m, ok. 130 tys. t; moc i prędkość jak Ford/Nimitz, moc podniesiona do masy
    name: 'Lotniskowiec szerokokadłubowy (koncepcyjny)', L: 333, B: 52.0, prop: 'FPP', powerW: 230e6, vDesignKn: 31, etaD: 0.65,
    rudderAreaRatio: 1 / 45, thrusterW: 0, thrusterX: 0.42, xWindFrac: 0.0,
    loading: {
      laden: { T: 12.0, Cb: 0.62, AL: 10200, AF: 2600 },
      ballast: { T: 10.3, Cb: 0.58, AL: 10900, AF: 2700 },
    },
    tug: { n: 4, bpT: 60 },
  },
  heavylift: {   // półzanurzalny statek ciężarowy typu Vanguard (275 × 70 m, Boskalis) z platformą wiertniczą na pokładzie (załadowany) albo z pustym pokładem (balast). Dostępny tylko w zadaniach wyjścia z portu (PARAMS.ONLY_TYPES)
    name: 'Statek ciężarowy z platformą (typ Vanguard)', L: 275, B: 70.0, prop: 'FPP', powerW: 27e6, vDesignKn: 12, etaD: 0.65,
    hull: { type: 'box', rb: 0.4, rs: 0.12 },   // płaski pokład bez dziobu: obrys prostokątny z zaokrąglonymi narożnikami (rysunek i kontakt z lądem; fizyka bez zmian)
    rudderAreaRatio: 1 / 45, thrusterW: 3.0e6, thrusterX: 0.42, xWindFrac: -0.10,   // prawdziwy statek ma dwie śruby, dwa chowane pędniki azymutalne i ster dziobowy: ster 1/45 (jak u lotniskowca) zastępuje skuteczność skrętu pędników, ster dziobowy 3 MW ich uzupełnienie
    loading: {
      laden: { T: 10.94, Cb: 0.84, AL: 8500, AF: 4000 },
      ballast: { T: 7.5, Cb: 0.80, AL: 3000, AF: 800 },
    },
    tug: { n: 3, bpT: 70 },
  },
  // --- klasa dodana 2026-12-12 (gazowiec LNG typu Moss); kalibracja: calibrate5.mjs ---
  lngm: {   // gazowiec LNG ze zbiornikami kulistymi typu Moss, ok. 147 tys. m³ (wzory: Energy Progress/Arctic Princess, 289,5 × 49 m, turbina parowa, jedna śruba). Cztery kule wystają ok. 26 m nad pokład, więc nawiewność jest duża (Moss ma większą niż statek membranowy)
    name: 'Gazowiec LNG typu Moss 147 000 m³', L: 289.5, B: 49.0, prop: 'FPP', powerW: 33e6, vDesignKn: 19, etaD: 0.7,
    rudderAreaRatio: 1 / 55, thrusterW: 1.8e6, thrusterX: 0.42, xWindFrac: -0.02,
    loading: {
      laden: { T: 11.4, Cb: 0.72, AL: 8300, AF: 1730 },
      ballast: { T: 9.5, Cb: 0.66, AL: 9100, AF: 1900 },
    },
    tug: { n: 4, bpT: 60 },
  },
  lngq: {   // gazowiec LNG ze zbiornikami membranowymi typu Q-Flex, ok. 211 tys. m³ (315 × 50 m, dwie powolnoobrotowe maszyny MAN B&W 6S70ME-C po 18,66 MW, dwie śruby i dwa stery). Model ma jedną śrubę i jeden ster: dwie śruby i dwa stery zastępuje większa powierzchnia steru (1/45) i dobór kalibracji. Pokład niemal płaski, więc nawiewność dużo mniejsza niż u statku z kulami
    name: 'Gazowiec LNG typu Q-Flex 211 000 m³', L: 315, B: 50.0, prop: 'FPP', powerW: 37.32e6, vDesignKn: 19.5, etaD: 0.7,
    rudderAreaRatio: 1 / 45, thrusterW: 2.4e6, thrusterX: 0.42, xWindFrac: -0.04,
    loading: {
      laden: { T: 12.0, Cb: 0.72, AL: 5700, AF: 1450 },
      ballast: { T: 9.6, Cb: 0.67, AL: 6500, AF: 1600 },
    },
    tug: { n: 4, bpT: 65 },
  },
  ulcc: {
    name: 'Supertankowiec ULCC 440 000 dwt', L: 380, B: 68.0, prop: 'FPP', powerW: 36.8e6, vDesignKn: 16.5, etaD: 0.7,
    rudderAreaRatio: 1 / 75, thrusterW: 0, thrusterX: 0.42, xWindFrac: -0.08,
    loading: {
      laden: { T: 24.5, Cb: 0.85, AL: 5000, AF: 1900 },
      ballast: { T: 11.0, Cb: 0.78, AL: 11000, AF: 2300 },
    },
    tug: { n: 4, bpT: 60 },
  },
  // --- klasy dodane 2026-11-29 poniżej kutra (statki szkoleniowe); kalibracja: calibrate5.mjs ---
  motorowka: {   // motorówka z silnikiem zaburtowym albo kolumną napędową: lekka i szybka, cały napęd jest sterem (rudderRateDeg), brak holowników i steru dziobowego
    name: 'Motorówka 8,5 m', L: 8.5, B: 2.8, prop: 'CPP', powerW: 90e3, vDesignKn: 12, etaD: 0.45, rudderRateDeg: 20,
    rudderAreaRatio: 1 / 14, thrusterW: 0, thrusterX: 0.42, xWindFrac: 0.05,
    loading: {
      laden: { T: 0.55, Cb: 0.50, AL: 10, AF: 3.5 },
      ballast: { T: 0.45, Cb: 0.45, AL: 10.5, AF: 3.6 },
    },
    tug: { n: 0, bpT: 0 },
  },
  kuterek: {   // mały kuter rybacki przybrzeżny: lekki i zwrotny, ale z wiatrem i falą trudniej niż motorówką; wolno rośnie trudność (poniżej holownika)
    name: 'Mały kuter rybacki 12 m', L: 12, B: 3.8, prop: 'CPP', powerW: 0.1e6, vDesignKn: 8, etaD: 0.55, rudderRateDeg: 6,
    rudderAreaRatio: 1 / 25, thrusterW: 0, thrusterX: 0.42, xWindFrac: 0.08,
    loading: {
      laden: { T: 1.3, Cb: 0.45, AL: 29, AF: 7 },
      ballast: { T: 1.0, Cb: 0.42, AL: 31, AF: 7.5 },
    },
    tug: { n: 0, bpT: 0 },
  },
  holownik: {   // holownik portowy z dwoma pędnikami azymutalnymi (uproszczenie: jeden ster o szybkim przekładaniu i mocny ster dziobowy do obrotu w miejscu)
    name: 'Holownik portowy 28 m', L: 28, B: 9.5, prop: 'CPP', powerW: 3.2e6, vDesignKn: 12, etaD: 0.6, rudderRateDeg: 10,
    rudderAreaRatio: 1 / 12, thrusterW: 0.45e6, thrusterX: 0.40, xWindFrac: 0.05,
    loading: {
      laden: { T: 3.8, Cb: 0.55, AL: 150, AF: 38 },
      ballast: { T: 3.2, Cb: 0.52, AL: 165, AF: 40 },
    },
    tug: { n: 0, bpT: 0 },
  },
  barka: {   // samobieżna barka rzeczna: wolna, długa, niska woda; brak steru dziobowego, więc wiatr znosi ją mocno (nauka dryfu)
    name: 'Barka rzeczna 85 m', L: 85, B: 9.5, prop: 'CPP', powerW: 0.9e6, vDesignKn: 7, etaD: 0.65,
    hull: { type: 'box', rb: 0.45, rs: 0.2 },   // obrys prostokątny: promienie narożników dziobu i rufy w ułamkach B (rysunek i kontakt z lądem; fizyka bez zmian)
    rudderAreaRatio: 1 / 45, thrusterW: 0, thrusterX: 0.42, xWindFrac: -0.12,
    loading: {
      laden: { T: 2.6, Cb: 0.88, AL: 140, AF: 38 },
      ballast: { T: 1.2, Cb: 0.82, AL: 230, AF: 48 },
    },
    tug: { n: 0, bpT: 0 },
  },
};

// ---------- parametry pochodne ----------
// calib: { kR: mnożnik siły steru, cd: współczynnik oporu poprzecznego, astern... }
export function buildShip(spec, loadingName = 'laden', calib = {}) {
  const ld = spec.loading[loadingName];
  const { L, B } = spec;
  const T = ld.T, Cb = ld.Cb;
  const disp = RHO * L * B * T * Cb; // kg
  const vD = spec.vDesignKn * KN;
  const tDesign = (spec.etaD * spec.powerW) / vD; // N
  const bpRatio = spec.prop === 'CPP' ? 1.6 : 1.5;
  const tBp = bpRatio * tDesign;
  const ku = tDesign / (vD * vD); // opór kwadratowy dla pełnego załadowania; skalowany z zanurzeniem
  const lad = spec.loading.laden;
  const wetted = (T * (L + 1.7 * B)) / (lad.T * (L + 1.7 * B)); // proporcja do zanurzenia
  const kuScaled = ku * Math.pow(T / lad.T, 0.7) * Math.pow(B * 0 + 1, 1);
  const Iz = disp * Math.pow((calib.kz ?? 0.25) * L, 2);
  // pochodne hydrodynamiczne – regresja Clarke i in. (1983) – sprawdzić z agentem
  const tl = T / L, bt = B / T, bl = B / L;
  const f = PI * tl * tl;
  const kH = calib.kH ?? 1;
  const Yv = -f * (1 + 0.4 * Cb * bt) * kH;
  const Yr = -f * (-0.5 + 2.2 * bl - 0.08 * bt) * kH;
  const NvRegr = -f * (0.5 + 2.4 * tl);
  const Nr = -f * (0.25 + 0.039 * bt - 0.56 * bl) * kH;
  const Yvd = -f * (1 + 0.16 * Cb * bt - 5.1 * bl * bl);
  const Nrd = -f * (1 / 12 + 0.017 * Cb * bt - 0.33 * bl);
  const may = -Yvd * 0.5 * RHO * Math.pow(L, 3);
  const Jz = -Nrd * 0.5 * RHO * Math.pow(L, 5);
  const max = 0.05 * disp;
  // wskaźnik stabilności kursowej C = Yv*Nr - Nv*(Yr - m') ; kappa = C/(Yv*Nr): 1 = Nv zero, 0 = obojętny, <0 = niestabilny
  const mPrime = (disp + max) / (0.5 * RHO * Math.pow(L, 3));
  const kappa = calib.kappa ?? 0.2;
  const Nv = (Yv * Nr * (1 - kappa)) / (Yr - mPrime);
  const stabilityRegression = (Yv * Nr - NvRegr * (Yr - mPrime)) / (Yv * Nr);
  const immersion = clamp(T / (0.85 * lad.T), 0.55, 1); // ster ma stałą powierzchnię; w balaście część wystaje z wody
  const ARud = spec.rudderAreaRatio * L * lad.T * immersion;
  const Dp = Math.min(0.7 * T, 0.0 + 0.045 * L + 2.0 * 1.0);
  return {
    spec, loadingName, L, B, T, Cb, disp, vD, tDesign, tBp, ku: kuScaled, Iz, may, max, Jz,
    Yv, Yr, Nv, Nr, kappa, stabilityRegression, ARud, Dp, AD: (PI * Dp * Dp) / 4,
    AL: ld.AL, AF: ld.AF, xWind: spec.xWindFrac * L,
    kBank: calib.kBank ?? 0.15, kR: calib.kR ?? 1.0, cd: calib.cd ?? 1.2, wake: 0.3, aH: 0.25, tR: 0.2, gammaR: 0.45, lam: 1.6,
    deltaMax: ((spec.deltaMaxDeg ?? 35) * PI) / 180, rudderRate: ((spec.rudderRateDeg ?? 2.3) * PI) / 180,   // pędnik azymutalny i silnik zaburtowy przekładają się dużo szybciej niż ster
    // maszyna
    astern: calib.astern ?? (spec.prop === 'CPP' ? 0.8 : 0.7),
    tUp: calib.tUp ?? (spec.prop === 'CPP' ? 30 : 120), tDown: calib.tDown ?? (spec.prop === 'CPP' ? 30 : 60), tHold: calib.tHold ?? (spec.prop === 'CPP' ? 0 : 20),
    tAstUp: calib.tAstUp ?? (spec.prop === 'CPP' ? 30 : 40),
    thrusterF: spec.thrusterW * 15 * 9.81 / 1000, // N: 15 kgf/kW
    thrusterX: spec.thrusterX * L,
    vz: vD / (1 - 1 / bpRatio), // prędkość, przy której ciąg przy pełnych obrotach spada do zera
  };
}

export function newState(ship, x = 0, y = 0, psi = 0, u = 0) {
  return { x, y, psi, u, v: 0, r: 0, nu: 0, hold: 0, rudder: 0, tugF: [], t: 0, squat: 0 };
}

// ---------- środowisko ----------
export const openWater = {
  depth: () => 1e4, banks: () => null,
  current: () => [0, 0], wind: () => [0, 0],
};

// Regulator zwrotu (ROT) dla statków sterowanych dźwignią zwrotu (barka). Wzmocnienia dobrane na modelu barki: przy 7 kn przeregulowanie ok. 5 %, ustalenie w ok. 45 s.
export const ROT = { Kp: 12, Ki: 0.4, schedMax: 3 };
// Skuteczność pomocy bocznej od prędkości (0…1 pełnej siły), jedno źródło dla fizyki i interfejsu.
// Holowniki: pełna siła do 2 m/s (ok. 3,9 w.), liniowo do zera przy 3,6 m/s (ok. 7 w.); V to prędkość całkowita statku [m/s].
export const tugEffAt = (V) => clamp((3.6 - V) / 1.6, 0, 1);
// Ster dziobowy: połowa siły przy 2 m/s (ok. 3,9 w.), 25 % przy ok. 6,7 w., nigdy dokładnie zero; u to prędkość wzdłużna [m/s].
export const thrusterEffAt = (u) => 1 / (1 + Math.pow(u / 2.0, 2));

// ---------- jeden krok fizyki ----------
// ctl: { nuCmd [-1..1], rudderCmd (rad) albo rotSet (zadany zwrot [rad/s], wtedy ster liczy regulator), thruster [-1..1], tugs:[{x,y,dirDeg,p,bp,k}] }
// k (domyślnie 1): mnożnik siły holownika od sposobu pracy (pchanie 1, ciągnięcie na linie mniej, brak miejsca 0); wylicza go gra (ui-prototype/tugs.mjs).
export function step(s, ship, ctl, env, dt) {
  const { L, B, T } = ship;
  // 1) maszyna: ograniczona szybkość zmian; FPP przy nawrocie musi zatrzymać obroty i odczekać
  const nuCmd = clamp(ctl.nuCmd ?? 0, -1, 1);
  if (s.hold > 0) { s.hold -= dt; s.nu = 0; }
  else {
    let target = nuCmd;
    const reversing = ship.spec.prop === 'FPP' && target * s.nu < 0;
    if (reversing) target = 0;
    let rate;
    if (Math.abs(target) > Math.abs(s.nu) && target * (s.nu || target) > 0) rate = target > 0 ? 1 / ship.tUp : 1 / ship.tAstUp;
    else rate = 1 / ship.tDown;
    s.nu += clamp(target - s.nu, -rate * dt, rate * dt);
    if (reversing && s.nu === 0) s.hold = ship.tHold;
  }
  // 2) ster: ograniczona prędkość przekładania. Gdy ctl.rotSet (zadany zwrot [rad/s]) jest podane, ster wyznacza regulator zwrotu (ROT):
  // PI z prędkości kątowej, ze wzmocnieniem rosnącym przy małej prędkości (ster słabnie z kwadratem prędkości). Całka startuje od bieżącego steru (przełączenie bez szarpnięcia).
  let rcmd = ctl.rudderCmd ?? 0;
  if (ctl.rotSet != null) {
    const Uh = Math.max(Math.hypot(s.u, s.v), 0.3), sched = Math.min(ROT.schedMax, ship.vD / Math.max(Uh, 0.25 * ship.vD));
    const e = ctl.rotSet - s.r;
    let integ = (s.rotInt ?? s.rudder) + ROT.Ki * sched * e * dt;
    let c = ROT.Kp * sched * e + integ;
    if (Math.abs(c) > ship.deltaMax) { c = Math.sign(c) * ship.deltaMax; integ = c - ROT.Kp * sched * e; }   // ograniczenie całki (anti-windup)
    s.rotInt = integ; rcmd = c;
  } else s.rotInt = s.rudder;
  const rc = clamp(rcmd, -ship.deltaMax, ship.deltaMax);
  s.rudder += clamp(rc - s.rudder, -ship.rudderRate * dt, ship.rudderRate * dt);

  const cps = Math.cos(s.psi), sps = Math.sin(s.psi);
  // środowisko
  const h = env.depth(s.x, s.y, s.t);
  // squat (Barrass): Cb*V^2/100 * K(S), K = 6S+0.4, S = blokada przekroju; tylko w płytkiej wodzie (h/T < 3)
  const Vk = Math.hypot(s.u, s.v) / KN;
  const S = clamp(env.blockage ? env.blockage(s, ship) : 0.1, 0.1, 0.35);
  const fd = clamp((3 - h / T) / 1.6, 0, 1);
  s.squat = ship.Cb * Vk * Vk / 100 * (6 * S + 0.4) * fd;
  s.ukc = h - (T + s.squat);
  const ratioH = h / (T + s.squat);
  const fCf = 1 + 4 * Math.exp(-(Math.max(ratioH, 1.02) - 1) * 2.5);
  const fR = 1 + 0.8 * Math.exp(-(Math.max(ratioH, 1.02) - 1) * 2.5);
  const [cN, cE] = env.current(s.x, s.y, s.t);

  // 3) siły w osiach kadłuba
  let X = 0, Y = 0, N = 0;
  // opór
  X += -ship.ku * fR * Math.abs(s.u) * s.u;
  // śruba
  let Tp;
  const uA = Math.max(s.u, 0) * (1 - ship.wake);
  if (s.nu >= 0) Tp = Math.max(0, ship.tBp * (s.nu * s.nu - s.nu * Math.max(s.u, 0) / ship.vz));
  else Tp = -ship.tBp * ship.astern * s.nu * s.nu;
  X += Tp;
  // ster
  const Vout = Tp > 0 ? Math.sqrt(uA * uA + (2 * Tp) / (RHO * ship.AD)) : uA;
  const uR = Tp > 0 ? 0.5 * (uA + Vout) : uA;
  const xR = -0.5 * L;
  const vR = ship.gammaR * (s.v + xR * s.r);
  let alphaR = s.rudder + Math.atan2(vR, Math.max(uR, 1e-3)); // znak: dryf w prawo daje siłę steru w lewo, tak samo jak ster w prawo
  alphaR = clamp(alphaR, -0.61, 0.61);
  const fAlpha = (6.13 * ship.lam) / (ship.lam + 2.25);
  const FN = 0.5 * RHO * ship.ARud * fAlpha * (uR * uR + vR * vR) * Math.sin(alphaR) * ship.kR;
  X += -(1 - ship.tR) * FN * Math.sin(s.rudder);
  const YR = -(1 + ship.aH) * FN * Math.cos(s.rudder);
  Y += YR; N += xR * YR;
  // kadłub: człon liniowy (siła nośna) i opór poprzeczny na pasach
  const q = 0.5 * RHO * L * L;
  Y += q * (ship.Yv * s.u * s.v + ship.Yr * L * s.u * s.r);
  N += q * L * (ship.Nv * s.u * s.v + ship.Nr * L * s.u * s.r);
  const nStrips = 10, dxs = L / nStrips;
  for (let i = 0; i < nStrips; i++) {
    const xi = -0.5 * L + (i + 0.5) * dxs;
    let vi = s.v + xi * s.r;
    if (env.currentGrad) vi += env.currentGrad(s, xi, cps, sps);
    const fc = 0.5 * RHO * ship.cd * fCf * T * Math.abs(vi) * vi * dxs;
    Y -= fc; N -= xi * fc;
  }
  // wiatr (względem ziemi→powietrza)
  const [wFromN, wSpd] = env.wind(s.x, s.y, s.t);
  if (wSpd > 0) {
    const toRad = ((wFromN + 180) * PI) / 180; // kierunek, DOKĄD wieje
    const wN = wSpd * Math.cos(toRad), wE = wSpd * Math.sin(toRad);
    const gN = s.u * cps - s.v * sps + cN, gE = s.u * sps + s.v * cps + cE;
    const rN = wN - gN, rE = wE - gE;
    const au = rN * cps + rE * sps, av = -rN * sps + rE * cps;
    const am = Math.hypot(au, av);
    const Fx = 0.5 * RHO_AIR * 0.7 * ship.AF * au * am;
    const Fy = 0.5 * RHO_AIR * 1.06 * ship.AL * av * am;
    X += Fx; Y += Fy; N += Fy * ship.xWind;
  }
  // ster dziobowy
  if (ship.thrusterF > 0 && ctl.thruster) {
    const eff = thrusterEffAt(s.u);
    const Ft = clamp(ctl.thruster, -1, 1) * ship.thrusterF * eff;
    Y += Ft; N += ship.thrusterX * Ft;
  }
  // holowniki
  if (ctl.tugs) {
    const V = Math.hypot(s.u, s.v);
    const eff = tugEffAt(V);
    for (let i = 0; i < ctl.tugs.length; i++) {
      const tg = ctl.tugs[i];
      const pc = clamp(tg.p, -1, 1) * tg.bp * eff * (tg.k ?? 1);
      const prev = s.tugF[i] ?? 0;
      const f = prev + (pc - prev) * (1 - Math.exp(-dt / 12));
      s.tugF[i] = f;
      const d = (tg.dirDeg * PI) / 180;
      const fx = f * Math.cos(d), fy = f * Math.sin(d);
      X += fx; Y += fy; N += tg.x * fy - tg.y * fx;
    }
  }
  // siły zewnętrzne zależne od stanu (odbijacze nabrzeża, liny cumownicze): env.ext(s, ship, dt) → [{x, y, fn, fe}]:
  // punkt przyłożenia w osiach kadłuba [m] i siła w osiach świata (północ, wschód) [N]
  if (env.ext) {
    const fl = env.ext(s, ship, dt);
    if (fl) for (let i = 0; i < fl.length; i++) { const f = fl[i], fx = f.fn * cps + f.fe * sps, fy = -f.fn * sps + f.fe * cps; X += fx; Y += fy; N += f.x * fy - f.y * fx; }
  }
  // brzegi kanału
  const bk = env.banks ? env.banks(s, ship) : null;
  if (bk) {
    const qq = 0.5 * RHO * s.u * Math.abs(s.u) * L * T;
    for (const side of [-1, 1]) {
      const d = side < 0 ? bk.port : bk.stbd;
      if (d == null) continue;
      const dl = Math.max(d, 0) / B;
      const att = ship.kBank * qq * Math.exp(-dl / 0.8) * fCf;
      Y += side * att; N += -side * 0.2 * L * att;
    }
  }
  // 4) równanie ruchu (masa z masą dołączoną; człon Coriolisa i moment Munka)
  const mx = ship.disp + ship.max, my = ship.disp + ship.may, Iz = ship.Iz + ship.Jz;
  const du = (X + my * s.v * s.r) / mx;
  const dv = (Y - mx * s.u * s.r) / my;
  const dr = N / Iz; // moment Munka zawarty w N'v (pochodna z prób holowania)
  s.u += du * dt; s.v += dv * dt; s.r += dr * dt;
  s.psi += s.r * dt;
  const cn = Math.cos(s.psi), sn = Math.sin(s.psi);
  s.x += (s.u * cn - s.v * sn + cN) * dt;
  s.y += (s.u * sn + s.v * cn + cE) * dt;
  s.t += dt;
  return s;
}
