# Prototyp UI mostka (kapitanat)

Jedna strona HTML, tylko 2D: port z lotu ptaka, schematyczny statek, kontury przewidywanej pozycji za 30/60/90 s,
sterowanie zgodne z modelem (telegraf, ster, ster dziobowy, holowniki dziób/rufa, wiatr).

- `template.html`: interfejs (Phaser 4.2.1 z jsDelivr rysuje mapę, panele sterowania to HTML nad canvasem)
- `build.mjs`: wkleja do szablonu `../ship-sim-prototype/sim.mjs` (bez zmian, tylko bez słowa `export`) i `calib_all.json`
- `mostek.html`: wynik, ten plik jest opublikowany jako artefakt

Przebudowa: `node build.mjs` (w tym folderze). Do testów lokalnych Phaser trzeba podać z `node_modules` (CDN bywa zablokowany).

Zamrożona migawka tej wersji jako baza trybu szkoleniowego (wejście i wyjście z portu): `../tryb-szkoleniowy-poc/`. Scenariusze: wejście, obrót w basenie, dobijanie, wyjście z portu.

Panel sterowania można zwinąć (przycisk na mapie albo klawisz `P`) do wąskiego paska bez opisów; to te same elementy, więc ta sama funkcjonalność. Stan zapamiętywany w `localStorage`.

Predykcja = ten sam `step` na kopii stanu, 90 s przy zamrożonych nastawach (test: różnica względem zwykłej symulacji 0 m).
Znane ograniczenia: głębokość nieograniczona (bez płytkiej wody, squatu, prądu), ciąg wsteczny w modelu nie spada z prędkością.
