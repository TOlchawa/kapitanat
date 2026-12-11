# Prototyp symulatora statków (kapitanat)

Prototyp w czystym JavaScript (Node 22, moduły ESM), na którym oparto liczby w dokumencie projektowym.
To prototyp do eksperymentów, nie kod produkcyjny: docelowo rdzeń zostanie przepisany na TypeScript.

- `sim.mjs`: parametry piętnastu statków, od najmniejszego: motorówka 8,5 m (zastąpiła ponton), mały kuter rybacki 12 m, barka rzeczna 85 m, holownik portowy 28 m (statki szkoleniowe, dodane 2026-11-29), duży kuter rybacki 25 m (zero skali), kabotażowiec 3000 dwt, feeder 1000 TEU, PCTC 6500 aut, lotniskowiec 100 000 t, lotniskowiec szerokokadłubowy (koncepcyjny, 333 × 52 m, 2026-12-11), statek ciężarowy typu Vanguard 275 × 70 m (2026-12-11, tylko wyjście z portu), Panamax 4500 TEU, ULCV 24 000 TEU, VLCC 320 000 dwt, ULCC 440 000 dwt; budowa statku z załadowania, krok całkowania 3-DOF
- `env.ext(s, ship, dt)` w `step` (2026-11-29): opcjonalny hak sił zewnętrznych zależnych od stanu; zwraca listę `{x, y, fn, fe}` (punkt przyłożenia w osiach kadłuba [m], siła w osiach świata, północ i wschód [N]). Używa go gra do odbijaczy nabrzeża i lin cumowniczych (`ui-prototype`, „Odbijanie od nabrzeża”); bez `env.ext` krok liczy się jak dotąd.
- `rot.test.mjs`: regulator zwrotu (ROT) w `step` (`ctl.rotSet` w rad/s, stałe `ROT`), sprawdzany na barce (ustalenie, przeregulowanie, znak, brak zmian bez `rotSet`)
- `tests.mjs`, `zz.mjs`: cyrkulacja, hamowanie awaryjne, zygzak
- `calibrate4.mjs`: kalibracja Nelder–Mead (kR, kH, kappa, kz) do wskaźników docelowych (cztery pierwsze statki); wynik w `calib_all.json`
- `calibrate5.mjs`: ta sama metoda dla nowych statków (od kutra i kabotażowca po lotniskowiec szerokokadłubowy i statek ciężarowy) (tabela `TARGET` z wartościami docelowymi: średnica taktyczna, wysunięcie, zygzak, droga hamowania, czasy maszyny); dopisuje do `calib_all.json`, nie rusza starych wpisów
- `indicators.mjs` -> `ship-indicators.json`: dla każdego statku i załadowania wskaźniki manewrowe (wyporność, droga hamowania, czas reakcji T′) mierzone w symulatorze; z nich model prestiżu liczy trudność statku (`../ui-prototype/prestige.mjs`)
- `exp1.mjs` -> `exp1.json`: tabela manewrów, zbieżność kroku, wydajność, kop, dryf pod wiatrem
- `exp3.mjs` -> `exp3.json`: kanał, squat, dobijanie, energia odbijaczy
- `ap.mjs`, `kick.mjs`, `stab.mjs`, `common.mjs`: autopilot, pomocnicze

Uruchomienie: `node exp1.mjs` (wymaga `calib_all.json` obok).
Znane słabości: współczynniki kadłuba z pamięci (Clarke), kalibracja balastu jest założeniem, współczynnik brzegu dobrany jakościowo.
Nowe statki: kalibracja kutra dobija do granicy współczynnika kH (wysunięcie wychodzi bliskie średnicy taktycznej), lotniskowiec nie ma steru dziobowego, a jego duży opór czołowy i wysoka moc to założenie z literatury; dane docelowe wszystkich pięciu są szacunkami, nie pomiarami.
