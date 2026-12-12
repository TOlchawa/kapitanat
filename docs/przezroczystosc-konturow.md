# Przezroczystość konturów prognozy 30/60/90 s (2026-12-12)

Kontury statku pokazujące, gdzie będzie za 30, 60 i 90 s, przeszły w ciągu jednego dnia kilka wersji. Wszystkie opisano poniżej, żeby analiza nie przepadła razem z wątkiem.

## Wybrane: ciągła cienka linia, zanikająca z horyzontem (obowiązuje od commitu po 1153241)

Prośba użytkownika (07:47 UTC): „kontury 30 60 90 narysuj bez przerywanej linii, ale bardzo delikatnie, a do tego im dalej w czasie (90), tym delikatniej (bardziej przezroczyście)”.

W kodzie (`GHOST` w `template.html`): `dash: null` (linia ciągła), grubość 1,2 px, a krycie obrysu i wypełnienie zależą od horyzontu:

| Horyzont | Krycie obrysu | Wypełnienie |
| --- | --- | --- |
| 30 s | 0,34 | 0,035 |
| 60 s | 0,22 | 0,022 |
| 90 s | 0,13 | 0,012 |

Kropkowany tor między konturami zostaje, ale jest blady (krycie kropek 0,28, dawniej 0,65); pominięto go w prośbie, więc to założenie (jeśli przerywane miało dotyczyć też kropek, wystarczy je usunąć). Ramki w legendzie prognozy są ciągłe i mają krycie swojego konturu (zmienna CSS `--gp` ustawiana na każdym wierszu). Kontur kontaktu (kolizja) zostaje pełny. Wszystko poza nowym wyglądem (`setLook(false)`) bez zmian.

Zrzuty: po lewej poprzedni poziom B (przerywane), po prawej wybrany (ciemny i jasny motyw, Panamax przy dużym zbliżeniu).

![ciągłe zanikające kontury, ciemny motyw](przezroczystosc-konturow/kontury-ciagle-ciemny.webp)
![ciągłe zanikające kontury, jasny motyw](przezroczystosc-konturow/kontury-ciagle-jasny.webp)

Test: `tests-e2e/look-ui.mjs` (obrys 30 s ciągły przy mocnym krytiu pomiarowym, krycie i wypełnienie malejące z horyzontem, delikatne wartości, ramki w legendzie ciągłe z tym samym krytiem).

## Poprzednie wersje

**`base` (2026-12-11, jak na stronie startowej):** przerywany obrys (kreska 5 px, przerwa 4 px), jednakowo jasne trzy kontury: wypełnienie 0,10, krycie 0,85, 1,6 px, kropki toru 0,65.

**Trzy poziomy przezroczystości (2026-12-12 rano, prośba „bardziej przezroczyste, mniej wyraziste”; poziom B poszedł do wdrożenia, commit 1153241):** zmieniały się tylko cztery liczby, wciąż przerywana linia, jednakowe dla trzech horyzontów (kod `GHOST_VARIANTS`, `setGhost(wariant)` jest w historii gita w 1153241):

| Poziom | Wypełnienie | Krycie obrysu | Grubość | Krycie kropek toru | Legenda `--gp` |
| --- | --- | --- | --- | --- | --- |
| `base` | 0,10 | 0,85 | 1,6 px | 0,65 | 85 % |
| **A** (lekko) | 0,07 | 0,62 | 1,6 px | 0,50 | 62 % |
| **B** (wyraźnie) | 0,045 | 0,40 | 1,5 px | 0,35 | 40 % |
| **C** (ledwo widoczne) | 0,025 | 0,24 | 1,3 px | 0,20 | 24 % |

Zrzuty, od lewej: `base`, A, B, C:

![poziomy przezroczystości, ciemny motyw](przezroczystosc-konturow/kontury-ciemny.webp)
![poziomy przezroczystości, jasny motyw](przezroczystosc-konturow/kontury-jasny.webp)
