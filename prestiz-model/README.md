# Model prestiżu i rankingu: skrypty liczące (szkic 2026-11-29)

**Uwaga: to szkic z wersji dokumentu sprzed decyzji użytkownika (cztery statki, bez składnika rozmiaru portu, M0 = 0,5).** Wdrożony model to `../ui-prototype/prestige.mjs` (testy: `node prestige.test.mjs`). Skrypty zostają jako zapis, jak model powstał.

Dokument projektowy: https://claude.ai/artifact/G1jGBrX5bHLNmpfrpEz1Sg

- `geom.py` czyta `../ui-prototype/world/ports.json` (wymaga `pip install shapely numpy`) i zapisuje `geom.json`: szerokość toru (2. percentyl wzdłuż osi), suma zakrętów, wiatr dla każdego portu.
- `model.py` to wzory: `s_of` (trudność statku z masy, drogi hamowania, T'), `p_of` (zapas toru, zakręty, wiatr). Wskaźniki statków przepisane z `ship-sim-prototype/exp1.json`.
- `final.py` drukuje tabele z dokumentu (statki, porty, przykłady, odblokowania), `career2.py [K] [C]` symuluje karierę.
Parametry: R0=10, K=2, M0=0,5, q0=8, V0=5 m/s, f(C)=0,25+0,75C, delta wyjścia -0,5. Wszystko do zmiany po decyzjach użytkownika.
