# Nowe statki: lotniskowiec szerokokadłubowy i statek ciężarowy typu Vanguard (2026-12-11)

Na prośbę użytkownika: „nowa klasa lotniskowca, bardziej szeroka niż obecna, i jeden statek specjalistyczny, np. do stawiania wież wiertniczych, który tylko wychodzi z portu”.
Plan z opcjami był dokumentem (A/B dla lotniskowca, trzy opcje statku specjalistycznego); użytkownik wybrał **B** (szerokokadłubowy, koncepcyjny) i **statek ciężarowy typu Vanguard**.

## Co doszło

| | Lotniskowiec szerokokadłubowy (`carrierw`) | Statek ciężarowy typu Vanguard (`heavylift`) |
|---|---|---|
| Wymiary | 333 × 52 m (dzisiejszy `carrier`: 333 × 41 m) | 275 × 70 m |
| Zanurzenie (załadowany / balast) | 12,0 / 10,3 m | 10,94 / 7,5 m |
| Napęd | 230 MW, 31 w., śruba stała, ster 1/45 | 27 MW, 12 w., ster 1/45 (zastępuje pędniki azymutalne), ster dziobowy 3 MW |
| Holowniki | 4 × 60 t | 3 × 70 t |
| Kalibracja (`calibrate5.mjs`, cele) | średnica taktyczna 3,2 L, zygzak 7°, droga hamowania 7,5 L | 3,4 L, zygzak 6°, 8,0 L |
| Miejsce na drabinie trudności `s` (zał. / balast) | 4,87 / 4,68 | 5,18 / 4,84 |
| Pierwszy manewr (rank) | wyjście z Algeciras, m ≈ 4,9 / 4,7 (Starszy oficer) | wyjście z Singapuru, m ≈ 5,51 / 5,17 (Kapitan) |
| Zadania | wszystkie (wejście, wyjście, przejście toru, rejsy) | **tylko wyjście z portu** |

**Dlaczego „szerokokadłubowy” to koncepcja.** Prawdziwe lotniskowce mają kadłub ok. 41 m na linii wodnej (Ford 41 m, Kitty Hawk 40 m); szeroki jest pokład lotniczy (ok. 77–78 m).
Dlatego opcja A (pokład 78 m, ten sam kadłub) niczego nie zmieniłaby w fizyce, a wybrana opcja B to okręt, którego nie ma: kadłub o ponad jedną czwartą szerszy, z większym oporem bocznym i gorszym zakrętem w ciasnych portach (Rotterdam i Jebel Ali nie przeszły skryptowym pilotem).
Statek ciężarowy ma wzór w prawdziwym statku: Boskalis/BOKA Vanguard, 275 × 70 m, wysokość boczna 15,5 m, zanurzenie 10,94 m, nośność 116 000 t, dwie śruby + dwa chowane pędniki azymutalne + ster dziobowy, ok. 27 MW, 11–13 w., sterówka na dziobie z prawej burty.

## „Tylko wyjście z portu”

Jedno miejsce prawdy: `PARAMS.ONLY_TYPES = { heavylift: ['exit'] }` w `ui-prototype/prestige.mjs`. Reszta wynika z niego:

- `describe()` zwraca `null` dla niedozwolonego rodzaju manewru, więc katalog manewrów (`CAT`) zawiera dla statku ciężarowego tylko wyjścia (18 portów × 2 załadowania = 36 wpisów);
- `playable()` w `template.html` odrzuca niedozwolone scenariusze, także treningowe (w basenie ćwiczebnym zostaje „wyjście”); wybór statku w liście przełącza scenariusz na wyjście (`fixScen`), a przyciski wejścia i przejścia na mapie świata są wyszarzone z podpisem „tylko wyjście z portu”;
- misje (`missions.mjs`) losują dla niego wyłącznie wyjścia z portu na **pole instalacji** (`SITES`: ok. 2 pola na port, np. Hollandse Kust, Zohr, Natuna D-Alpha, Tupi; odległości orientacyjne), z ładunkiem: platforma jack-up, kadłub platformy półzanurzalnej albo moduły górnej części (`CARGO.heavylift`);
- rejsy (`voyages.mjs`) go nie obejmują (`VOY.SHIPS` bez niego), a lotniskowiec szerokokadłubowy pływa rejsami jak dzisiejszy;
- okno odblokowania dopisuje zdanie „Ten statek pływa wyłącznie w zadaniach typu: wyjście z portu.” (z `s.only` w kontekście katalogu).

## Pilot skryptowy i lista portów (`fit`)

`ports.json` ma dla każdego portu `fit`: listę statków, które przeszły tor pilotem skryptowym (`tests-e2e/route-fit.mjs`, składa ją `world/make-fit.mjs`). Statki spoza listy nie dostają tam misji.
Wyniki z 2026-12-11 (logi w `world/real/fit-logs/fit_carrierw.log` i `fit_heavylift.log`):

- lotniskowiec szerokokadłubowy: przechodzi 16 z 18 portów (nie: Rotterdam, Jebel Ali);
- statek ciężarowy: przechodzi 17 z 18 (nie: Gdynia); **pilot z holownikami** (`route-fit.mjs … entry assist`): bez holowników statek o nawiewności ok. 8500 m² i małej prędkości nie utrzymuje kursu przy wietrze, co jest zgodne z założeniem gry (ma 3 holowniki i ster dziobowy), a nie błędem toru. Sprawdzano wejście, bo tor jest ten sam co przy wyjściu, a wyjście od nabrzeża pilot bez holowników i steru dziobowego nie przeprowadzi.

## Założenia, które trzeba traktować jako szacunki

Kalibracja ma cele wskaźników (średnica taktyczna, zygzak, droga hamowania) wybrane na oko dla klasy statku, bo producenci ich nie podają. Szacunkowe są też powierzchnie nawiewu (`AL`, `AF` statku ciężarowego: 8500 / 4000 m² załadowany; siła boczna wiatru ok. 1,2 MN przy 15 m/s), położenie środka parcia wiatru i bieg wsteczny (0,18 pełnej siły).
Statek ciężarowy ma zmniejszoną nawiewność i ster 1/45 po pierwszym przebiegu pilota: wersja pierwotna (ster 1/80, `AL` 14 000 m², zygzak 9°) nie utrzymywała kursu nawet z holownikami i wymagała stałej wychylenia steru; nie odpowiadała temu, co statek z pędnikami azymutalnymi potrafi.

## Testy

- `node prestige.test.mjs` (22): miejsce na drabinie, `ONLY_TYPES`, katalog statku ciężarowego;
- `node missions.test.mjs` (12): misje statku ciężarowego tylko `exit` + `site`, lotniskowiec szeroki bez ograniczeń, `fit`;
- `node voyages.test.mjs`, `unlocks.test.mjs` (54), `art.test.mjs`, `replay.test.mjs` (55: `shipDims`), `export.test.mjs`;
- `tests-e2e/rig-ui.mjs` (38 sprawdzeń, komputer i telefon).

## Jak dopisać kolejny statek

`sim.mjs` (`SHIPS`) → cele w `calibrate5.mjs` (`TARGET`) i `node calibrate5.mjs <klucz>` → `node indicators.mjs` → opisy w `unlocks.mjs` (`SHIP_BLURB`), rysunek w `art.mjs` (`SHIPS_ART`), dekoracje w `template.html` (`decorFor`), `shipDims` w `replay3d.mjs`, opis angielski w `export.mjs` (`SHIP_EN`), drabina w `landing/build.mjs`, `CARGO` w `missions.mjs`, tor pilotem (`route-fit.mjs` + `make-fit.mjs` → `node world/genports.mjs`), potem `node build.mjs`, `node i18n/extract.mjs --write` i tłumaczenia (`i18n/tr.mjs`).
