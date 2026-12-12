# Przezroczystość konturów prognozy 30/60/90 s (2026-12-12)

Prośba użytkownika: kontury statku pokazujące, gdzie będzie za 30, 60 i 90 s, mają być bardziej przezroczyste i mniej wyraziste. Zaproponowano trzy poziomy (A, B, C) do wyboru, obok dotychczasowego (`base`, 2026-12-11). Zmieniają się tylko te cztery liczby w `GHOST` (kod: `GHOST_VARIANTS`, `setGhost(wariant)`):

| Poziom | Wypełnienie | Krycie obrysu | Grubość | Krycie kropek toru | Legenda `--gp` |
| --- | --- | --- | --- | --- | --- |
| `base` (dotychczas) | 0,10 | 0,85 | 1,6 px | 0,65 | 85 % |
| **A** (lekko) | 0,07 | 0,62 | 1,6 px | 0,50 | 62 % |
| **B** (wyraźnie) | 0,045 | 0,40 | 1,5 px | 0,35 | 40 % |
| **C** (ledwo widoczne) | 0,025 | 0,24 | 1,3 px | 0,20 | 24 % |

Kreska 5 px i przerwa 4 px, rozstaw kropek 9 px i promień 1,3 px zostają we wszystkich. Przerywana ramka w legendzie prognozy dostaje to samo krycie przez zmienną CSS `--gp`. Kontur kontaktu (statek, z którym grozi kolizja) zostaje pełny.

Zrzuty, od lewej: `base`, A, B, C (ciemny i jasny motyw, Panamax przy dużym zbliżeniu):

![poziomy przezroczystości, ciemny motyw](przezroczystosc-konturow/kontury-ciemny.webp)
![poziomy przezroczystości, jasny motyw](przezroczystosc-konturow/kontury-jasny.webp)

Domyślnie ustawiony jest B (środek) do czasu wyboru użytkownika. `tests-e2e/look-ui.mjs` mierzy piksele na poziomie A (najmocniejszym z trzech) i osobno sprawdza kolejność A > B > C, krycie `base` oraz domyślne B z legendą.

## Pełna linia i blednięcie z czasem, poziom D (2026-12-12, drugi wniosek)

Prośba użytkownika: „kontury 30 60 90 narysuj bez przerywanej linii, ale bardzo delikatnie, a do tego im dalej w czasie (90) tym delikatniej (bardziej przezroczyście)”. Zmiany w `template.html`:

- Kontury są rysowane **pełną cienką linią**: `GHOST.dash` jest teraz `null` (rysunek kresek `dashLine` zostaje w kodzie, ale nic go już nie wywołuje dla konturów gry).
- Nowy poziom **D**, domyślny: wypełnienie 0,03, krycie obrysu 0,30, grubość 1,1 px, krycie kropek toru 0,28. To mniej niż B (0,40 i 1,5 px). Poziomy `base`, A, B i C zostały do przełączania z konsoli (`__kap.setGhost('B')`).
- **Im dalszy kontur, tym bardziej przezroczysty**: stała `GHOST_FADE` mnoży wypełnienie i krycie obrysu przez 1 (30 s), 0,62 (60 s) i 0,38 (90 s). Zależy tylko od czasu prognozy, nigdy od zoomu. Dla poziomu D krycie obrysu wynosi więc 0,30, 0,19 i 0,11. Mnożnik działa na wszystkich poziomach.
- **Legenda** w tabeli prognozy (`.pred .sw`) ma ramkę pełną linią 1 px i trzy przezroczystości, po jednej na wiersz: zmienne CSS `--gp` (30 s), `--gp2` (60 s) i `--gp3` (90 s) ustawia `setGhost`. Tło pola legendy to 30 % krycia ramki.
- Bez zmian: tor między konturami (kropki co 9 px), kontur kontaktu (pełny, zielony lub czerwony), znacznik z daleka, minimapa (jej linia toru 90 s jest nadal przerywana: to tor, nie kontur statku). Strona startowa (`landing/index.template.html`) też zostaje z dawnymi kreskami.

Poziom D, na zrzutach od dołu do góry: statek, potem kontury 30, 60 i 90 s (Panamax, ciemny i jasny motyw):

![poziom D, ciemny motyw](przezroczystosc-konturow/kontury-d-ciemny.webp)
![poziom D, jasny motyw](przezroczystosc-konturow/kontury-d-jasny.webp)

Gdyby 90 s był za słabo widoczny, wystarczy podnieść `GHOST_FADE[90]` (test nie pozwala zejść poniżej 0,3). Gdyby wszystkie kontury były za mocne albo za słabe, zmienia się `alpha` w `GHOST_VARIANTS.D`.

`tests-e2e/look-ui.mjs` sprawdza teraz: obrys 30 s jest pełną linią (złoto na ponad 90 % obrysu), ramki legendy są pełne i coraz bardziej przezroczyste, D jest delikatniejszy i cieńszy od B, mnożniki maleją 1 > 0,62 > 0,38, a domyślny jest poziom D z legendą 30 % / 19 % / 11 %.
