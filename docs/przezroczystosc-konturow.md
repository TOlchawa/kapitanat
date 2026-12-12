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
