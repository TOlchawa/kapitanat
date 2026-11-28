# Prototyp symulatora statków (kapitanat)

Prototyp w czystym JavaScript (Node 22, moduły ESM), na którym oparto liczby w dokumencie projektowym.
To prototyp do eksperymentów, nie kod produkcyjny: docelowo rdzeń zostanie przepisany na TypeScript.

- `sim.mjs`: parametry czterech statków (feeder, ulcv, vlcc, pctc), budowa statku z załadowania, krok całkowania 3-DOF
- `tests.mjs`, `zz.mjs`: cyrkulacja, hamowanie awaryjne, zygzak
- `calibrate4.mjs`: kalibracja Nelder–Mead (kR, kH, kappa, kz) do wskaźników docelowych; wynik w `calib_all.json`
- `exp1.mjs` -> `exp1.json`: tabela manewrów, zbieżność kroku, wydajność, kop, dryf pod wiatrem
- `exp3.mjs` -> `exp3.json`: kanał, squat, dobijanie, energia odbijaczy
- `ap.mjs`, `kick.mjs`, `stab.mjs`, `common.mjs`: autopilot, pomocnicze

Uruchomienie: `node exp1.mjs` (wymaga `calib_all.json` obok).
Znane słabości: współczynniki kadłuba z pamięci (Clarke), kalibracja balastu jest założeniem, współczynnik brzegu dobrany jakościowo.
