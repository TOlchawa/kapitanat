# Testy przeglądarkowe prototypu (Playwright, headless Chromium)

Skrypty, którymi sprawdzano prototyp. To testy robocze, nie zestaw CI: odwołują się do `window.__kap` (uchwyt diagnostyczny w stronie).

- `wrap.mjs`: z `mostek.html` robi `wrapped.html` z doctype (artefakt jest fragmentem bez `<html>`).
- `shot.mjs`: wspólny start (`open()`): Chromium z SwiftShader, Phaser serwowany lokalnie przez przechwycenie żądania do jsDelivr (ścieżka `PH` na górze pliku, trzeba ją ustawić na `phaser.min.js` z `npm i phaser@4.2.1`). Gra startuje na mapie świata, a symulacja stoi, dopóki mapa jest otwarta, więc `open()` domyślnie ją zamyka; `open({ world: true })` zostawia ją otwartą. Domyślnie `open()` włącza tryb „cheat” kariery (wszystko odblokowane, nic nie jest zapisywane) i wybiera PCTC załadowany, na którym pisano starsze testy; `open({ unlock: false })` zostawia świeżą karierę i kutra, a `ship`/`load` zmieniają statek.

Wersja podstawowa (basen ćwiczebny, scenariusze indeksowane 0–3):

- `scen.mjs`, `multi.mjs`, `evalt.mjs`: scenariusze i cztery klasy statków, zgodność predyktora z symulacją.
- `contact.mjs`, `berth.mjs`: kontakt z nabrzeżem i ocena dobicia.
- `astern.mjs`: wyświetlanie ruchu wstecz.
- `compact.mjs`, `zero.mjs`: tryb kompaktowy i ukrywanie panelu, zerowanie z ikon.
- `exit.mjs`: wykonalność scenariusza „Wyjście z portu” (skryptowy pilot; VLCC załadowany nie przechodzi, tak samo jak w zamrożonym PoC).

Mapa świata i porty:

- `ports-start.mjs`: wszystkie kombinacje port × scenariusz × statek (192) startują bez kontaktu; czas predykcji i przygotowania portu.
- `axis-seams.mjs`: czy oś podejścia każdego portu nie trafia w „ląd” (szczeliny między wielokątami wody, pirsy na osi).
- `transit.mjs [statki]`: przejście toru w portach z kanałem lub rzeką pilotem pure pursuit (próby z punktem wyprzedzenia 500 i 800 m). Oczekiwany wynik: 28 z 32 kombinacji, nie przechodzą VLCC i ULCV w Nowym Jorku i Santos. Trwa kilka minut na statek, można uruchomić cztery procesy równolegle (`node transit.mjs vlcc`).
- `pilot-sweep.mjs <port> <statek>`: ten sam pilot z różnymi nastawami (do strojenia).
- `world-ui.mjs`: kliknięcia w interfejsie mapy świata (lista, znacznik, karta, wybór statku, start scenariusza, `W`, `Esc`), motyw ciemny i telefon 390 px (zrzuty `c_world_*.png`).
- `world-warn.mjs`: ostrzeżenie o zbyt dużym statku w karcie Nowego Jorku.
- `route-fit.mjs [statki] [porty] [scenariusze]`: pilot skryptowy na torze (wejście do końca osi, przejście toru); wyniki dla trzynastu statków składa `../world/make-fit.mjs` w `world/real/fit.json` (logi w `world/real/fit-logs/`). Przebieg się kończy po 4800 s czasu symulacji; kuter jest tak wolny, że w kilku portach kończy limitem czasu bez kolizji, a to liczone jest jako przejście toru.

Prestiż, kariera, ranking:

- `prestige-ui.mjs`: blokady statków i manewrów, ocena próby (dokowanie, wyjście), trening po cofnięciu i zmianie wiatru, zbyt mocne dobicie, trwałość po przeładowaniu, odblokowanie na progu, okno rankingu (nazwa, rekordy torów, zerowanie). Statek jest ustawiany tuż przed celem, bo test sprawdza okablowanie punktacji, nie pilota. Kilkanaście sekund.
- `prestige-pilot.mjs [port] [wyprzedzenie] [telegraf]`: prawdziwy przebieg bez teleportów: kuter przechodzi tor Cristóbal pilotem pure pursuit (2–4 minuty), po drodze rejestrator zbiera interakcje, na końcu karta wyniku, kariera i ranking.
- Testy wzorów (bez przeglądarki): `node ../prestige.test.mjs`.
- `steer-ui.mjs`: profile sterowania (motorówka: skala suwaka, krok 0,5°, strzałki; PCTC bez zmian; holownik; barka: dźwignia zwrotu ROT, przełącznik trybu, predykcja). Skrypty pilota (`route-fit.mjs`, `transit.mjs`, `pilot-sweep.mjs`) ustawiają `steerMode = 'angle'`, bo barka domyślnie steruje zwrotem.
- `missions-ui.mjs`: zakładka Misje (cztery karty, trasa z–do, ładunek, zapłata), losowanie tylko z odblokowanych manewrów, przyjęcie misji, blokada statku, załadowania, scenariusza i wiatru na misji (także przy próbie z kodu) i przycisk rezygnacji, wypłata po zaliczeniu wyjścia, brak wypłaty po cofnięciu czasu, trwałość po przeładowaniu, „Losuj nowe”, zerowanie, zasady statków śródlądowych (próbkowanie 600 misji), telefon 390 px (zrzuty `m_*.png`). Testy modelu bez przeglądarki: `node ../missions.test.mjs`. Stare testy mapy świata (`world-ui.mjs`, `world-warn.mjs`) przełączają najpierw na zakładkę Porty.
- `tiles-ui.mjs`: mapa na cały ekran i kafelki: półprzezroczystość i rozmycie (jasny i ciemny motyw), klawisze `T`/`Y`/`P`/`I` i przyciski, zapamiętanie po odświeżeniu, kamera (statek w wolnym obszarze i nie pod kafelkiem), telefon 390×844, 360×654 i 704×285 (rozmiary okna przeglądarki na Galaxy ze zrzutów użytkownika) oraz 844×390 (wysokość paska, rozmiar przycisków, brak nakładania kafelków, arkusz panelu u dołu, karta Dobijania przy nabrzeżu w każdym trybie panelu), zrzuty `t_phone_*.png`. `compact.mjs` sprawdza teraz cykl panelu.
- `touch-ui.mjs`: zoom małych i dużych statków (limit przybliżenia, przytrzymanie „+”), płynna nastawa obrotów (suwak kwadratowy, ±1 %, Shift + strzałki, rzędy telegrafu jako nastawy, fizyka dostaje dokładną wartość, dziennik próby) oraz tryb dotykowy: sześć półprzezroczystych przycisków, ster 2° i ROT barki, krok maszyny ≈ 0,5 kn, zatrzymanie na stop przy zmianie kierunku, przytrzymanie, klawisz K, zapamiętanie, telefon 360×654 i 704×285 z prawdziwym dotykiem (`ctxOptions: { hasTouch, isMobile }` w `shot.mjs`): układ bez nakładania, karta Dobijania nad przyciskami albo w ich rzędzie. Zrzuty `t_touch_*.png`.
- `headup-ui.mjs`: widok „z mostka” (kliknięcie kompasu albo `V`): dziób u góry ekranu przy każdym kursie, statek w środku wolnego obszaru, własne rzutowanie napisów zgodne z kamerą Phasera, kompas obracany ze światem, Enter i spacja na kompasie, brak przesuwania mapy, zoom, wyjście przyciskiem kamery i `H`, pamięć po odświeżeniu, telefon 390 px.
- `unberth-ui.mjs`: odbijanie od nabrzeża przy wietrze dociskającym (kuter 25 m, 8 m/s): odbijacze (miękki kontakt, twardy przy dobijaniu i szybkim uderzeniu), szpring dziobowy i rufowy (przyciski na karcie), cała technika (rufa na 30°, puść, wstecz, naprzód), pęknięcie liny, cofanie czasu z linami, dziennik próby, wydajność predykcji, telefon 390 px.
- `mooring-ui.mjs`: limity dobicia i zasięg cumy zależne od statku (motorówka … ULCC), ocena kontaktu limitem statku, wiatr przy statku z osłoną brzegu (kierunek, profil od kei, determinizm, tekst „tu” na kompasie), skrócenie zasięgu cumy wiatrem od kei, mnożnik punktów od wiatru (×0,75 … ×3,5) na prawdziwych próbach, odrzucenie dziennika bez wiatru przez „serwer”.
- `edges-ui.mjs`: naturalne krawędzie mapy: dane (`ext` = `bounds`, pierścienie, oś i starty w oknie danych, `decor`), zgodność kontaktu po obu stronach brzegu okna (2 m w środku i 15 m za brzegiem, wszystkie porty), zgodność rysunku z kontaktem (piksele głównej mapy w pasie za brzegiem, woda tylko do rysowania dozwolona), brak ściany (kuter przepływa przez brzeg okna w morzu, a w lądzie za brzegiem uderza w brzeg; rtm, sin, nyc, sha, bal, cw) i port ćwiczebny (morze dalej, basen i ląd bez zmian).
- `minimap-ui.mjs`: minimapa (kafelek z całym portem, statkiem, torem predykcji, celem zadania i ramką głównej mapy): piksele canvasu sprawdzane względem pozycji ze stanu gry i z kamery Phasera, obszar obejmuje cel „wyjście”, znacznik w ramce 7 px i przygaszony poza obszarem, chowanie (×, przycisk przy mapie, `O`, `I`), dotknięcie przesuwa mapę, pamięć po odświeżeniu, wszystkie porty, ciemny motyw, telefon 390×844 / 360×654 / 704×285 (stan „morze” i „przy nabrzeżu”). Ostrzeżenie Chromium o `willReadFrequently` pochodzi z odczytów pikseli w teście i jest ignorowane.
- `ports-start.mjs` sprawdza teraz wszystkie statki w obu załadowaniach (864 starty).

Uruchamianie: `node wrap.mjs mostek.html wrapped.html && node exit.mjs` (z katalogiem roboczym w folderze z `wrapped.html`; testy portów używają `__kap.PORTS`, `__kap.setPort`, `__kap.advance`).
- `vessels-ui.mjs`: statki stojące (nabrzeża, kotwicowiska, mariny): dane i indeks przestrzenny (środek każdego kadłuba rozpoznany w siatce kontaktu), wolny tor dla ULCV 400 m, starty, stanowisko docelowe 0 i linie wyjścia we wszystkich portach, twarda kolizja (duży statek przy kei, łódź w marinie, statek na kotwicy) z baner i predykcją, odwrotny test małej łodzi między punktami kontaktu panamaxa, osłona wiatru i `bankDist` bez zmian z flotą i bez niej, karta portu, rysowanie przy czterech przybliżeniach (czas JS poniżej 8 ms), czas predykcji (poniżej 60 ms) i przygotowania portu (poniżej 400 ms).
