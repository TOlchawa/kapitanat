# Odbijacze nie działają w wodzie (2026-12-13)

Zgłoszenie użytkownika (zrzut ekranu i nagranie z telefonu): lotniskowiec stoi przy końcu pirsu na maszynie „stop”, prognoza pokazuje „kontakt za 9 s · 74 m/s”, a po chwili statek nagle nabiera ponad 100 m/s i uderza w stojący statek (okno „Kolizja ze statkiem stojącym, prędkość w przeszkodę 167 m/s”). Oglądałem tylko klatki wyciągnięte z nagrania, bez dźwięku.

## Przyczyna

`fenderForces` (`ui-prototype/template.html`) liczyła siłę odbijaczy dla każdego punktu kadłuba, który leży „za linią” odcinka kei w jego zakresie wzdłuż odcinka, i brała siłę proporcjonalną do odległości punktu od **płaszczyzny** odcinka (`kp · (−d)`). Płaszczyzna odcinka sięga jednak dalej niż ląd: przy końcu kei i na rogu pirsu punkt kadłuba może leżeć dziesiątki albo setki metrów „za linią” w zwykłej wodzie. Długi statek (lotniskowiec 333 m) trafia w takie miejsce najłatwiej. Wtedy suma sił wynosiła nawet 100 do 160 razy ciężar statku (zmierzone skanem), statek dostawał ponad 100 m/s w ułamku sekundy, a kontakt wychodził jako uderzenie z prędkością rzędu setek m/s. Predyktor liczy te same siły (`extForces`), więc pokazywał to z wyprzedzeniem jako „kontakt za 9 s · 74 m/s”.

Błąd występuje tylko tam, gdzie odbijacze są włączone, czyli w zadaniach innych niż dobijanie (wyjście z portu, przejście toru, rejsy), bo w dobijaniu `extForces` ich nie używa.

## Poprawka

W `fenderForces` (stałe `FENDER.tol` = 1 m i `FENDER.cap` = 3 m):

- do 1 m za linią kei siła działa jak dotąd (tolerancja na rozbieżność geometrii kei i lądu),
- głębiej liczy się tylko punkt, który naprawdę leży w lądzie (`shoreKind`, bez statków stojących), a punkty w wodzie są pomijane,
- ściśnięcie w sile jest ograniczone do 3 m (twardy kontakt głębszy niż 1,2 m i tak kończy próbę).

Zwykły kontakt z keją (statek dociśnięty wiatrem, szpring, odbijanie) działa bez zmian: przechodzą `unberth-ui.mjs` i `mooring-ui.mjs`.

## Test

`tests-e2e/fender-ui.mjs`: (1) siatka pozycji w wolnej wodzie przy keji dla lotniskowca (Rotterdam, Hamburg, Gdynia), lotniskowca szerokokadłubowego (Singapur) i ULCV (Rotterdam): siła odbijaczy nigdy nie przekracza 30 % ciężaru (na starym kodzie 6500 do 16 000 %), (2) miejsce z nagrania w Rotterdamie: po 40 s przy maszynie stop statek nie przyspiesza (na starym kodzie 165 m/s po 0,7 s), (3) kontakt z keją w porcie ćwiczebnym nadal daje stan nabrzeża.

## Poza zakresem (zauważone)

Karta „Odbijanie” pokazuje odstęp od kei liczony tak samo od płaszczyzny odcinka (w skanie wychodziło nawet −115 m przy końcu pirsu), więc w takich miejscach może pokazać bezsensowny odstęp. Nie ma to wpływu na fizykę; do osobnej poprawki.
