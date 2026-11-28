# Tryb szkoleniowy (PoC, wersja zamrożona 2026-11-28)

Zachowana wersja prototypu mostka 2D jako baza **trybu szkoleniowego**: ćwiczenie wchodzenia do portu i wychodzenia z portu.
Ten folder jest migawką, nie edytuj go. Dalszy rozwój idzie w `../ui-prototype/`.

Zawartość:
- `mostek.html`: gotowa strona (jeden plik, Phaser 4.2.1 z jsDelivr). Ten sam plik jest artefaktem https://claude.ai/artifact/4N3EHK6e4mt99m7QXSPb5H
- `template.html`, `build.mjs`: źródła. Przebudowa: `node build.mjs sim.mjs calib_all.json mostek.html` (w tym folderze).
- `sim.mjs`, `calib_all.json`: rdzeń fizyki w stanie z dnia migawki (kopia z `../ship-sim-prototype/`), wklejany do strony bez zmian.

Scenariusze szkoleniowe: wejście do portu, obrót w basenie (holowniki), dobijanie do nabrzeża (z oceną dobicia), wyjście z portu (odejście od kei, obrót, wyjście przez wejście 400 m).
Cztery statki (feeder, ULCV, VLCC, PCTC), każdy załadowany lub w balaście.

Co ma tryb szkoleniowy: kontury prognozy 30/60/90 s (ten sam `step` na kopii stanu), telegraf, ster, ster dziobowy, holowniki dziób/rufa,
wiatr, karta dobijania, cofnięcie o 15 s, zwijany panel sterowania. Skróty: P (panel), pomoc pod przyciskiem „?”.

Znane ograniczenia: głębokość nieograniczona (bez płytkiej wody, squatu, prądu), ciąg wsteczny nie spada z prędkością, brak holów (lin).
Test wykonalności wyjścia z portu: skryptowy pilot wyprowadził wszystkie cztery statki z portu bez kontaktu (od ok. 15 do 24 min czasu statku, tryb ×10 skraca czekanie). Pilot to tylko test wykonalności, nie wzorzec manewru.
