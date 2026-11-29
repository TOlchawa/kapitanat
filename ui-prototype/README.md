# Prototyp UI mostka (kapitanat)

Jedna strona HTML, tylko 2D: port z lotu ptaka, schematyczny statek, kontury przewidywanej pozycji za 30/60/90 s,
sterowanie zgodne z modelem (telegraf, ster, ster dziobowy, holowniki dziób/rufa, wiatr). Gra startuje na **mapie świata**:
wybierasz port, statek i zadanie, potem przechodzisz na mostek.

- `template.html`: interfejs (Phaser 4.2.1 z jsDelivr rysuje mapę portu, panele sterowania to HTML nad canvasem, mapa świata to osobny canvas 2D)
- `build.mjs`: wkleja do szablonu `../ship-sim-prototype/sim.mjs` (bez zmian, tylko bez słowa `export`), `calib_all.json`, `world/world-land.json`, `world/ports.json`, `../ship-sim-prototype/ship-indicators.json`, `world/difficulty.json` i `prestige.mjs` (zamknięty w funkcji, dostępny jako `M`)
- `prestige.mjs`: model prestiżu i rankingu (czyste funkcje, bez przeglądarki); testy: `node prestige.test.mjs`
- `missions.mjs`: misje (cztery losowe, trasa z–do, ładunek, zapłata; czyste funkcje); testy: `node missions.test.mjs`
- `mostek.html`: wynik, ten plik jest opublikowany jako artefakt
- `world/`: dane świata i portów (patrz niżej)
- `tests-e2e/`: testy przeglądarkowe (patrz `tests-e2e/README.md`)

Przebudowa: `node build.mjs` (w tym folderze). Samodzielna strona do wdrożenia na serwer WWW: `node make-site.mjs` zapisuje `site/index.html` (jeden plik, ignorowany przez git). Do testów lokalnych Phaser trzeba podać z `node_modules` (CDN bywa zablokowany).

Zamrożona migawka pierwszej wersji jako baza trybu szkoleniowego: `../tryb-szkoleniowy-poc/`. Ten sam basen jest w grze jako „Port ćwiczebny”
(scenariusze: wejście, obrót w basenie, dobijanie, wyjście z portu).

Mapa jest na cały ekran (2026-11-29), a pasek u góry, przyrządy (prędkość, kurs, zwrot, ruch boczny), tabela predykcji i panel sterowania to półprzezroczyste kafelki (tło 74% koloru panelu plus rozmycie), które można chować: `T` pasek u góry, `Y` przyrządy i predykcja, `P` panel (pełny → kompaktowy → ukryty), `I` sama mapa (wszystko schowane, zostają przyciski mapy z przyciskiem oka do powrotu); to samo robią przyciski przy mapie. Kompaktowy panel to wąski pasek bez opisów z tymi samymi elementami. Stan (`kap.panel`, `kap.ui`) zapamiętywany w `localStorage`. Kamera wyśrodkowuje statek w obszarze niezasłoniętym kafelkami (`layoutTiles`, `view.ox/oy`, zmienne CSS `--hdr-h`, `--dock-r`, `--dock-b`, `--hud-b`) i pilnuje, żeby statek nie wyszedł z kadru, gdy predykcja jest dłuższa niż widok. Telefon w pionie: pasek w dwóch rzędach (przyciski, potem trzy listy), panel domyślnie kompaktowy po prawej, pełny panel jako arkusz u dołu (do 46% wysokości), przyrządy, kompas i przyciski mapy w kolumnie po lewej; telefon w poziomie: pasek w jednym rzędzie, panel kompaktowy.
Klawisz `W` albo przycisk „Mapa świata” wraca do wyboru portu, `Esc` zamyka mapę.

## Prestiż, kariera i ranking

Opis i uzasadnienie modelu: dokument projektowy „Prestiż i ranking – projekt modelu” (https://claude.ai/artifact/G1jGBrX5bHLNmpfrpEz1Sg). Tu tylko to, co jest w kodzie.

- **Skala.** Trudność mierzymy w „stopniach podwojenia”: +1 to dwa razy trudniej. Trudność manewru `m = s + p + δ`: `s` statku (z masy, drogi hamowania i czasu reakcji, względem kutra w balaście), `p` portu dla tego statku, `δ` rodzaju manewru (dokowanie 0, przejście toru −0,25, wyjście −0,5, czyli wyjście daje 10 razy mniej punktów niż dokowanie).
- **Punkty.** `R = 10 · 100^m · f(C)`, `f(C) = 0,25 + 0,75·C`: stopień trudniejszy daje 100 razy więcej punktów. Prestiż to suma punktów ze wszystkich zaliczeń. Poziom `μ = log100(prestiż / 20)`, ranga to `⌊μ⌋` (Kadet, Marynarz, Sternik, …, Admirał floty).
- **Trudność portu** `p = ciasnota toru + zakręty + rozmiar + wiatr + poprawka`: ciasnota to `log2` zapasu szerokości toru do szerokości statku, zakręty `log2(1 + suma zmian kursu/360°)`, rozmiar `log2(1 + długość toru/10 km)` (im większy port i im więcej skrętów, tym więcej punktów), wiatr `2·log2(V/5 m/s)`. Miary geometryczne liczy `world/make-difficulty.py` z `ports.json` do `world/difficulty.json`.
- **Odblokowanie.** Manewr jest dostępny, gdy prestiż ≥ `2 · 10 · 100^m` (tyle, ile dałyby dwa czyste zaliczenia). Manewry o `m ≤ 1` są otwarte od startu, więc początkujący ma kutra, wyjścia i dokowanie w najłatwiejszych portach. Statek jest dostępny, gdy otwarty jest choć jeden jego manewr. W interfejsie zablokowane statki, załadowania i scenariusze są wyszarzone (mostek i mapa świata), a podpowiedź mówi, od jakiego poziomu będą dostępne.
- **Czystość C (0–1)** = `c_czas^0,3 · c_interakcje^0,4 · c_końcówka^0,3`. Czas: wzorzec/czas (czas symulacji, pauza się nie liczy). Interakcje: ważone zmiany nastaw z dziennika (maszyna, ster, ster dziobowy po 1, holowniki po 2); zmiany tego samego urządzenia w odstępach do 3 s to jedna interakcja, a jedna interakcja trwa najwyżej 10 s. Końcówka: przy dokowaniu prędkość i kąt względem limitów, przy wyjściu i przejściu odstęp od brzegu (≥ pół szerokości statku daje pełną ocenę).
- **Trening.** Cofnięcie czasu albo zmiana wiatru w trakcie próby zamienia ją w trening bez punktów. Scenariusze ćwiczebne (basen) i próby po kolizji też nie dają punktów.
- **Ranking.** Najpierw liga (`⌊μ⌋`), w lidze wskaźnik czystości `WC` (suma `C` pięciu najlepszych zaliczeń o trudności w przedziale `μ ± 1`, podzielona przez 5), a osobno rekordy torów (najczystsze zaliczenie jednego manewru: `C`, potem czas).
- **Kariera i „serwer” lokalnie.** `Career` zapisuje postęp w `localStorage` (`kap.career.v1`). `KapServer` udaje serwer rankingu (`kap.server.v1`) z asynchronicznym interfejsem `submitRun` / `leaderboard` / `track` / `rename` / `reset`. `submitRun` dostaje **dziennik nastaw i końcówkę**, nie gotowy wynik, i sam przelicza trudność, interakcje i czystość: prawdziwy serwer powtórzy przejście (fizyka jest deterministyczna, krok 1/60 s) i zrobi to samo. Podmiana na serwer to zmiana tego jednego obiektu w `template.html`. Wzorce czasu i interakcji (`refsFor`) są prowizoryczne, do czasu nagrania prawdziwych przebiegów.
- **Statki** (od najłatwiejszego): motorówka 8,5 m, mały kuter rybacki 12 m i barka rzeczna 85 m (jeden szczebel), holownik portowy 28 m i duży kuter rybacki 25 m (zero skali; jeden szczebel), kabotażowiec, feeder, PCTC, lotniskowiec, Panamax, ULCV, VLCC, ULCC. Skala `s` bierze masę, drogę hamowania i czas reakcji, a nie nawiewność ani gabaryt, więc lotniskowiec (długi, szybki, ale lekki i zwrotny) ląduje w środku drabiny, a ULCC na szczycie. Kolejność ustalona z użytkownikiem 2026-11-29 (ponton zastąpiła motorówka, 2026-11-29 14:15): motorówka, potem mały kuter rybacki i barka rzeczna na jednym szczeblu, potem holownik i duży kuter rybacki na jednym szczeblu, dalej bez zmian. Motorówka, mały kuter, barka i holownik to samouczki: ich statki leżą poniżej zera skali (s załadowanych ok. −2,3, −1,5, −1,5 i 0,0), więc punkty są małe (motorówka od ok. 5·10⁻⁴ w najłatwiejszym porcie, mały kuter od ok. 10⁻²), ale od razu da się nimi grać. Barka rzeczna z mas i drogi hamowania wychodzi trudniej niż duży kuter (s 0,9/1,5), więc do skali dodano jawną korektę redakcyjną statku `PARAMS.SHIP_ADJ.barka = −3,0` (s −2,1/−1,5): to decyzja o kolejności, nie wynik fizyki, i jest opisana w karcie portu. Żaden ze statków szkoleniowych nie ma holowników; motorówka, mały kuter i barka nie mają też steru dziobowego (holownik ma silny ster dziobowy zastępujący pędnik azymutalny); szybkość steru bierze się z `rudderRateDeg` w specyfikacji statku.
- Uchwyt do testów: `window.__kap.Career.cheat = true` odblokowuje wszystko i wyłącza zapis.

## Misje: cztery losowe do wyboru (2026-11-29)

Na prośbę użytkownika gracz wybiera misję spośród czterech losowych (zakładka **Misje** na mapie świata, pierwszy ekran gry). Model jest w `missions.mjs` (czyste funkcje, testy `node missions.test.mjs`), a interfejs w `template.html` (`renderJobs`, `startJob`, `ensureBoard`; testy przeglądarkowe `tests-e2e/missions-ui.mjs`).

- **Misja = jeden manewr z katalogu prestiżu** (port, scenariusz, statek, załadowanie) plus fabuła: trasa z–do, ładunek, ilość i zapłata. Punkty liczy dotychczasowy model prestiżu bez zmian; misja tylko opakowuje manewr. Gracz rozgrywa manewr w porcie z mapy (wejście, wyjście albo przejście toru), a reszta trasy jest opisem.
- **Losowanie:** tylko z manewrów odblokowanych przy bieżącym prestiżu (ten sam próg co w mapie świata), więc trudniejsze porty i statki pojawiają się dopiero po wielu punktach. Wagi preferują trudność blisko poziomu gracza (`exp(−((μ−m)/1,2)²)`, najmniejsza waga 0,02), a po wylosowaniu statku i portu ich waga spada, żeby cztery karty się różniły. Pomijamy tory, które pilot skryptowy przeszedł tylko z uderzeniem w brzeg albo wcale (pole `fit` portu).
- **Trasa i ładunek:** wejście i tor podejściowy kończą trasę w porcie manewru, wyjście ją zaczyna. Statek załadowany wiezie ładunek (tabela `CARGO`: motorówka to pasażerowie (wodna taksówka) i paczki, kutry ryby, holownik holowane barki, barka zboże, węgiel, żwir i kontenery, kabotażowiec nawozy, zboże, drobnica, stal i drewno, feeder, Panamax i ULCV kontenery, PCTC samochody, tankowce ropa, lotniskowiec grupa lotnicza). Statek w balaście nie wiezie ładunku, a rejs płaci 20% stawki jako opłatę za podstawienie.
- **Zapłata** = ilość × odległość × stawka za jednostkę na kilometr (rząd wielkości realnych frachtów, ale to nie jest model ekonomii). Wypłata po zaliczeniu = stawka × (0,5 + 0,5 × czystość). Kasa jest w pasku kariery i **na razie niczego nie kupi**: liczy się tylko prestiż, jak ustalono.
- **Statki śródlądowe** (motorówka i barka rzeczna) pływają tylko z portu do portu na rzece: manewr wypada w porcie, który leży na rzece z tabeli `RIVERS` (Hamburg i Łaba, Rotterdam i Ren, Nowy Jork i Hudson, Gdańsk i Wisła), a drugi koniec to port rzeczny wzdłuż niej (Magdeburg, Duisburg, Albany, Tczew i inne, odległości orientacyjne). Rzeka nie musi więc leżeć „obok” portu z mapy, ale manewr musi się odbyć na jakiejś mapie, więc rzeki bez mapy portu na razie nie występują.
- **Małe statki morskie** (mały i duży kuter, holownik) pływają między portem a sąsiednimi przystaniami (`NEARBY`, odległości orientacyjne). Kabotażowiec (do 3000 km) i feeder (do 8000 km) mają ograniczony zasięg, większe statki płyną do dowolnego portu z gry. Przejścia Sueskiego i Panamskiego: małe statki przechodzą kanał lokalnie (z Port Said do Suezu i odwrotnie), duże odbywają rejs z jednej strony świata na drugą (`SIDES`), a trasę liczymy przez kanał.
- **Zapis:** cztery karty są w karierze (`kap.career.v1`, pola `board`, `money`, `done`), więc przeładowanie strony ich nie zmienia. Zaliczona misja jest wymieniana na nową, przycisk **Losuj nowe** wymienia wszystkie. Cofnięcie czasu unieważnia wypłatę, a misja zostaje.
- **Blokada na misji (na prośbę użytkownika, 2026-11-29):** dopóki trwa misja (`app.job`), listy statku, załadowania i scenariusza oraz suwaki wiatru są wyłączone (`applyLock`, atrybut `data-mission` na `<html>`), a obsługa zdarzeń ignoruje też zmiany wymuszone skryptem. Prądu w grze nie ma, więc nic do blokowania (nowe warunki środowiska dopisz do `LOCKED`). Wiersz misji w karcie statku mówi o blokadzie i ma przycisk **Zrezygnuj z misji** (misja zostaje na tablicy, można ją przyjąć jeszcze raz); blokada znika też po zaliczeniu misji i po wybraniu innego manewru na mapie świata.
- **Słabości:** nazwy przystani, odległości, ładunki i stawki są z pamięci autora, nie z map ani cenników; wypłatę liczy klient (udawany serwer rankingu jej nie sprawdza, bo kasa nie wpływa na ranking); puli rzecznej brakuje map portów nad rzekami bez morskiego portu (np. Duisburg, Magdeburg, Albany); wagi losowania i stawki są pierwszym strzałem do strojenia.

## Sterowanie według rodzaju statku (2026-11-29)

Na prośbę użytkownika każdy rodzaj statku ma własny profil sterowania (`STEER` w `template.html`: zakres, czułość suwaka, krok, skróty, tryb), a barka ma dźwignię zwrotu z regulatorem ROT (`ROT` i `ctl.rotSet` w `sim.mjs`).

- **Motorówka z silnikiem zaburtowym albo kolumną napędową:** skręca się cały napęd, reakcja natychmiastowa (20°/s). Suwak ma skalę kwadratową (połowa suwaka to ok. 8,5°, liniowy dałby 17,5°), krok 0,5°, skróty L35 L15 L6 L2 0 …, strzałki co 1°.
- **Mały kuter:** koło sterowe z hydrauliką (6°/s), skala potęgowa 1,5, strzałki co 2°.
- **Holownik:** „pędniki azymutalne”, a pomoc boczna to „obrót w miejscu” (w modelu to szybki ster 10°/s i ster dziobowy zastępujący pędniki w przeciwfazie).
- **Barka rzeczna:** domyślnie dźwignia zwrotu (±30°/min); regulator PI w `step` (Kp 12, Ki 0,4, wzmocnienie rosnące do 3 razy przy małej prędkości, anti-windup) przestawia ster, a wskaźnik „rzeczywisty” pokazuje zwrot i ster. Przełącznik „Ster ręczny” wraca do kąta steru bez szarpnięcia. Predykcja 90 s używa tego samego regulatora (`rotSet` jest w `ctl`).
- **Kształt barki:** na uwagę użytkownika kadłub barki jest prostokątny (`hull: { type: 'box', rb: 0.45, rs: 0.2 }` w specyfikacji; `makeBoxOutline`, punkty styku co ok. 10 m), a nie zwężony jak statki morskie. Przeliczenie próby tras barki po portach z nowym obrysem nie zmieniło wyniku (4 z 26 zderzeń z nabrzeżem, jak wcześniej). Motorówka ma kadłub zwężony.
- **Pozostałe statki:** klasyczny ster ±35°, bez zmian.

Źródła (wyszukane 2026-11-29, część to fora i streszczenia, więc liczby są orientacyjne): 46 CFR 58.25-10 (ster z 35° na burtę do 30° na drugą w 28 s, stąd ok. 2,3°/s na dużych statkach); ES-TRIN (regulator zwrotu to urządzenie, które samo wytwarza i utrzymuje zadany zwrot; w sterówkach z radarem dla jednej osoby sterowanie dźwignią, według streszczenia art. 7.04); Wikipedia o wskaźniku zwrotu (ROTI, skala co najmniej 30°/min, służy do pływania ze stałym zwrotem w pilotażu); Artyszuk 2014 o holowniku ASD (ciąg jako wektor: kąt i siła); fora iboats (silnik zaburtowy ±30° do ±45°, 4,5–5 obrotów koła od burty do burty). Nie znalazłam żadnego źródła na szybkość przekładania silnika zaburtowego, pędnika azymutalnego i steru barki: 25, 10 i 2,3°/s to moje szacunki. Barka nie ma wyprzedzających sterów flankujących do jazdy wstecz (opisanych dla pchaczy), a motorówka nie ma ograniczenia wychyłu do 30° (zostaje ±35°).

## Małe statki: zoom, płynna prędkość i sterowanie dotykiem (2026-11-29)

Na prośbę użytkownika („jak stateczek jest mały, trzeba zrobić lepszy zoom, większy margines i dokładność sterowania prędkością… tryb ze sterowaniem na telefonie, półprzezroczyste przyciski prawo, lewo, prosto, wstecz”). „Margines” rozumiem jako zakres drobnej regulacji; do potwierdzenia.

- **Zoom zależy od statku** (`maxZoomCss`): największe przybliżenie to 0,8 krótszego boku wolnego obszaru / długość statku, od 3,2 do 60 px/m. Duży statek ma limit jak dawniej (3,2 px/m), kuter ok. 12 px/m na telefonie, motorówka (8,5 m) do 60. Mały statek zaczyna z większym kadrem (20% → 30% krótszego boku). Przyciski „+” i „−” po przytrzymaniu przybliżają płynnie (`holdRepeat`); szczypanie dwoma palcami i kółko myszy działały już wcześniej.
- **Obroty maszyny płynnie:** `app.nu` to wartość ciągła −1…1 (krok 0,1 %), a rzędy telegrafu są gotowymi nastawami (`app.tel` to najbliższy rząd). W panelu „Maszyna” jest suwak „Płynnie” (skala kwadratowa: 10% drogi to 1% obrotów, więc łatwo ustawić ok. 0,3 kn przy dobijaniu), przyciski ±1 % i klawisze Shift + ↑/↓ (±1 %); zwykłe ↑/↓ idą do następnego rzędu telegrafu także spomiędzy rzędów. Podpis pokazuje procent i prędkość ustaloną (≈ nu · v_proj). Fizyka dostaje dokładnie zadaną wartość (`makeCtl`), zmiany trafiają do dziennika próby jako `tel` (jedna seria suwaka = jedna interakcja, bo scalanie 3 s), więc prestiż liczy je jak telegraf.
- **Tryb dotykowy** (przycisk z krzyżakiem przy mapie albo `K`, stan w `kap.touch`): sześć półprzezroczystych przycisków (tło 36% koloru panelu + lekkie rozmycie) przy dolnej krawędzi. Po lewej ster: **lewo**, **prosto** (zeruje ster, pokazuje nastawę, np. „P 2°”), **prawo**; po prawej maszyna: **wstecz**, **stop** (pokazuje zadaną prędkość w kn), **naprzód**. Krok steru to 2° (barka w trybie ROT: 5°/min), krok maszyny ≈ 0,5 kn ustalonej prędkości; przytrzymanie powtarza i przyspiesza, a przejście z naprzód na wstecz zawsze zatrzymuje się na „stop”. Przyciski wołają `setRudder` i `setNu`, więc działają tak samo jak klawiatura i suwaki. Włączenie chowa panel (zostaje kompaktowy tylko przy statku z holownikami albo sterem dziobowym, których nie ma w przyciskach). Na telefonie (ekran dotykowy, krótszy bok < 600 px) tryb włącza się sam przy pierwszym wejściu.
- **Układ:** wszystko u dołu (panel, predykcja, karta Dobijania, skala) stoi nad przyciskami (`--touch-b`, `--dock-b`), a kamera zostawia im pasek. W krótkim ekranie poziomym karta Dobijania stoi w rzędzie przycisków, między blokiem steru i maszyny (`data-tb="beside"`), a prawy blok przycisków omija kolumnę kompasu i przycisków mapy (`--ctl-w`, `--dock-r`).
- Test: `tests-e2e/touch-ui.mjs`.

## Widok „z mostka” (head-up) (2026-11-29)

Na polecenie użytkownika („tryb wyświetlania, że statek jest w środku mapy i zawsze skierowany dziobem do góry ekranu, a reszta świata się obraca, czyli punkt widzenia z mostka kapitańskiego; uruchamiany kliknięciem na kompas”).

- **Włączanie:** kliknięcie kompasu (jest przyciskiem: `role="button"`, `tabindex`, `aria-pressed`, Enter i spacja) albo klawisz `V`. Wybór zapamiętany w `localStorage` (`kap.headup`).
- **Kamera:** `view.rot = −kurs · view.hu` (`viewRot`), gdzie `view.hu` płynnie przechodzi 0 → 1 przy włączaniu (wyłączanie odwrotnie), a przy `hu = 1` obrót jest dokładnie −kurs, bez zwłoki. `cam.setRotation(view.rot)`, a środek kamery to `camCenter()`: punkt świata przesunięty o `(ox, oy)` obrócone do układu świata, więc statek stoi w środku **wolnego obszaru** (poza kafelkami), nie całego ekranu. W tym widoku kamera nie przesuwa się w stronę predykcji (statek dokładnie w środku).
- **Rzutowanie napisów i siatki:** `worldToCss` uwzględnia obrót; siatka (`drawGrid`) liczy prostokąt ograniczający obróconego ekranu. Napisy zostają poziome (są w HTML, nie w kamerze).
- **Kompas** (`syncCompass`): grupa `#compassN` (strzałka północy) i `#windArrow` obracają się o `view.rot`, litera N krąży po okręgu, ale zostaje pionowo; w widoku z mostka pojawia się znacznik statku (dziób u góry), a ramka kompasu świeci.
- **Przesuwanie mapy** w tym widoku jest wyłączone (statek ma zostać w środku); zoom (kółko, szczypanie, „+/−”) działa. Przycisk kamery za statkiem, `F` i `H` (cały port) wyłączają widok z mostka.
- Test: `tests-e2e/headup-ui.mjs` (kamera Phasera sprawdzana niezależnie przez `getWorldPoint`: dziób u góry z dokładnością do 1e−5, statek w środku wolnego obszaru, rzutowanie napisów, kompas, klawiatura, pamięć po odświeżeniu, telefon).

## Minimapa (2026-11-29)

Na polecenie użytkownika („dodaj minimapę, z opcją chowania jej”).

- **Kafelek** `#minimap` (canvas 2D, `section 8b` w `template.html`), w stylu pozostałych półprzezroczystych kafelków: pod przyrządami po lewej (184×132 px), na telefonie w pionie w lewym dolnym rogu nad skalą (116×88 px, wysokość ograniczona tak, by nie wchodzić pod przyciski mapy), w niskim poziomie 128×92 px nad skalą. Gdy zostaje mniej niż 56 px, kafelek chowa się sam (`data-tiny`, `visibility:hidden`).
- **Obszar:** `mmExtent()` to kadr portu (`PORT.focus`) powiększony tak, by objąć cel zadania (linia wyjścia leży często kilka kilometrów od kadru portu; nabrzeże do dobicia już w nim jest); skala `k = min(w/ΔE, h/ΔN)·0,94`, północ u góry. Liczony raz na zadanie (część klucza warstwy stałej), więc skala nie skacze przy ruchu statku.
- **Warstwa stała** (woda, ląd, kamień, nabrzeża) rysuje się do osobnego canvasu raz na port, motyw (jasny/ciemny), rozmiar i obszar; co klatkę HUD (70 ms) dochodzi tylko to, co się rusza: cel (zielona linia wyjścia, grube nabrzeże dobijania), tor predykcji (przerywany), **ramka głównej mapy** (wolny obszar bez kafelków rzutowany na świat z obrotem kamery, także w widoku z mostka; przy dużym przybliżeniu, gdy ramka byłaby kropką, zostaje sam znacznik statku), statek (kadłub w skali, gdy ma ≥ 9 px, i znacznik kursu o stałej wielkości w ramce 7 px od krawędzi; naprawdę poza obszarem jest przyklejony do krawędzi i przygaszony), skala (100 m … 10 km) i „N↑”.
- **Dotknięcie/przeciąganie** (`pointer*` z przechwytem) ustawia środek głównej mapy w tym punkcie: `setFollow(false)` (kończy śledzenie i widok z mostka), potem `view.cx/cy`.
- **Chowanie:** × w rogu, przycisk z mapką przy mapie (`#btnMini`, `aria-pressed`), klawisz `O`; tryb samej mapy (`I`) chowa ją razem z kafelkami. Stan w `kap.ui` (`mini`), `:root[data-mini="off"]`.
- **Układ telefonu:** 10 przycisków mapy to teraz 3 kolumny × 4 rzędy na pionowym telefonie (5 × 2 przy pełnym panelu), „cały port” na końcu, żeby „+” i „−” stały obok siebie; kolumna przycisków nie wchodzi pod kompaktowy panel po prawej (360 px).
- Test: `tests-e2e/minimap-ui.mjs`: piksele canvasu (znacznik statku, tor predykcji, cel, ramka z kamery Phasera), chowanie (×, przycisk, `O`, `I`), dotknięcie, pamięć po odświeżeniu, wszystkie 19 portów, ciemny motyw, telefon 390×844, 360×654 (stan „morze” i „przy nabrzeżu”: tam minimapa chowa się sama) i 704×285.

## Odbijanie od nabrzeża: odbijacze i szpring (2026-11-29)

Na zgłoszenie użytkownika („problem z odbijaniem kutrem od nabrzeża, gdy wiatr przyciska do brzegu; może dodać jakąś opcję odbijania się; sprawdź w internecie, jak to działa w rzeczywistości”). Wybrana wersja: odbijacze i szpring (opcja A z propozycji). Źródła i technika: pamięć projektu `kapitanat-unberthing-research`.

- **Dlaczego było źle:** kontakt z lądem kończył próbę przy pierwszym dotknięciu (nawet 0,09 m/s), a kuter 25 m nie ma holowników ani dziobówki. Przy 8 m/s z burty żadna nastawa maszyny i steru nie odsuwała go od kei (skok po skoku kończyło się stykiem rufą).
- **Odbijacze** (`FENDER`, `fenderForces`): punkty kadłuba, które weszły za linię nabrzeża, dostają siłę sprężyny z tłumieniem (sztywność globalna jak z częstotliwości 1,2 rad/s, tłumienie 0,8) i tarcie (μ 0,3). Lekkie dotknięcie (prędkość do nabrzeża ≤ 0,4 m/s, wejście ≤ 1,2 m) **nie kończy próby**: statek stoi dociśnięty. Mocniejsze uderzenie, brzeg bez nabrzeża (główka, pirs, wyspa) i **zadanie dobijania** (tam pierwszy kontakt to ocena) kończą próbę jak dotąd (`contactHard`).
- **Liny** (`LINE`, `attachLine`, `lineTension`): szpring dziobowy biegnie od klucza przy burcie (0,42 L od środka) do pachołka o pół długości statku z tyłu; szpring rufowy odwrotnie. Lina to **jednostronna sprężyna z tłumieniem** (ciągnie tylko naprężona; 30% wytrzymałości daje 6% wydłużenia), wytrzymałość 8% wyporności w tonach siły (do 2,5 MN). Pęka po przekroczeniu (komunikat na karcie). Podać można z odległości do 6 m i prędkości do 1,5 m/s.
- **Fizyka:** siły wchodzą do kroku `step` przez `env.ext(s, ship, dt)` (`ship-sim-prototype/sim.mjs`), więc predykcja i gra liczą je tak samo. Najbliższe nabrzeże liczone raz na 0,5 s symulacji (pole `nqT/nqI` stanu), predykcja 90 s przy dociśnięciu do kei ok. 20 ms.
- **Karta „Odbijanie od nabrzeża”** (`#linesBox` w `#berth`): odległość burty, kąt rufy względem dziobu, składowa wiatru ku kei, nacisk na odbijacze, napięcie lin, przyciski **Szpring dziobowy**, **Szpring rufowy**, **Puść liny** i krok po kroku podpowiedź (wiatr dociska → szpring dziobowy → rufa na 30° → puść i wstecz → naprzód). W zadaniu „wyjście” zamiast karty Dobijanie jest tylko ta karta. Liny na mapie: linia od klucza do pachołka (przerywana, gdy luźna; kolor i grubość rosną z napięciem). Cofnięcie czasu przywraca liny (`history[].lines`), „Od nowa” zdejmuje.
- **Technika, którą sprawdzono (kuter 25 m, wiatr 8 m/s z południa, 2,5 m od kei):** szpring dziobowy, maszyna 30% naprzód, ster 35° w stronę kei; po ok. 50 s rufa odchodzi o 30°; puść liny, wstecz 50% do 3 m od kei (ok. 12 s); naprzód 30% prosto: statek odchodzi na wolną wodę po ok. 125 s. Sam szpring rufowy z maszyną wstecz nie obraca dziobu (ster na zerowej prędkości nie działa), więc podpowiedź odradza go.
- **Prestiż:** interakcje z linami to urządzenie `lin` w dzienniku próby (waga 1). Dotknięcie kei podczas wyjścia obniża czystość przez odstęp od brzegu jak każdy zbliżenie.
- Test: `tests-e2e/unberth-ui.mjs`.

## Mapa świata i porty

**Dane: porty mają prawdziwe kontury.** Woda, linia brzegu, falochrony, pirsy i nabrzeża wszystkich 18 portów pochodzą z **Overture Maps** (warstwy `base`: `water`
i `infrastructure`, wydanie 2026-11-18.0; dane z **OpenStreetMap**, © autorzy OpenStreetMap, licencja ODbL). Bezpośredni dostęp do OSM i Overpass z tego środowiska jest
zablokowany, ale Overture trzyma te same dane jako pliki Parquet na publicznym S3, a format pozwala pobrać tylko wycinek wokół portu (kilka–kilkadziesiąt MB zamiast setek GB).
Skrypty pobierania i przetwarzania są w `world/real-src/` (patrz tamtejszy README); wynik to `world/real/<id>.json`, a `genports.mjs` składa z niego `ports.json`.

- Współrzędne w `real/*.json` są w układzie gry (x = północ, y = wschód, metry od punktu odniesienia portu), **bez obrotu**: kierunki, szerokości torów i odległości są prawdziwe z dokładnością kilku metrów.
- Z danych wynika: kontur wody (uproszczony do ~1,4 m, nabrzeża „wyprostowane” do 2 m), wyspy i półwyspy (`land` rodzaju `shore`), falochrony i groble (odjęte od wody), nabrzeża (proste odcinki ≥ 80 m, bez cienkich falochronów), nazwy basenów i kanałów z OSM.
- Wyznaczone przez algorytm, nie z danych: **tor podejścia** (najkrótsza ścieżka po „odległości od brzegu”, czyli środek akwenu), **nabrzeże docelowe** (najdłuższy czysty odcinek przy kotwicy z `specs.py`, ≥ 500 m, żeby zmieścił się ULCV), punkty startu i bramki.
  Nazwy nabrzeży to nazwa akwenu + numer, a nie oficjalne nazwy terminali.
- Pole `fidelity: "osm"` w `ports.json`; karta portu w grze podaje źródło i licencję. Port bez pliku `real/<id>.json` dostałby stary szkic (generatory w `genports.mjs` zostały jako zapas).
- Brak: głębokości (tor jest tam, gdzie jest woda na powierzchni), prądów, pływów, ruchu innych statków, śluz i mostów (Panama: śluzy poza oknem gry).

Pliki w `world/`:

- `build-world.mjs`: upraszcza (Douglas–Peucker) Natural Earth 50m `ne_50m_land` do `world-land.json` (~110 KB). Dane Natural Earth są w domenie publicznej. Surowy plik trzeba pobrać z `raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson`; użycie: `node build-world.mjs ne_50m_land.geojson world-land.json 0.08`.
- `genports.mjs`: składa `ports.json` z `real/*.json` (prawdziwe kontury) i opisów portów, dla basenu ćwiczebnego i ewentualnych portów bez danych używa prostych generatorów (`node world/genports.mjs` zapisuje `ports.json` i sprawdza poprawność: nabrzeża, scenariusze, bramki).
- `real/`: gotowe kontury portów (po jednym pliku na port, ~440 KB razem). `real-src/`: skrypty Pythona, które je tworzą z Overture Maps.
- `ports.json`: 18 portów + basen ćwiczebny (~440 KB). Współrzędne lokalne w metrach (x = północ, y = wschód), wielokąty wody (ląd to dopełnienie), lądy nałożone (główki, pirsy), nabrzeża z normalną w stronę wody, światła, oś podejścia, scenariusze.

| id | Port | Rodzaj | Trudność |
|---|---|---|---|
| cw | Port ćwiczebny | basen | 1 |
| gdn, sin, sha, jea | Gdańsk, Singapur, Szanghaj, Jebel Ali | falochrony / nabrzeże | 2 |
| gdy, alg, pir, lax, cpt, syd | Gdynia, Algeciras, Pireus, Los Angeles, Kapsztad, Sydney | falochrony / zatoka | 3 |
| psd, suz, bal | Port Said, Sueskie, Balboa | kanał | 3 |
| rtm, ham, nyc, cri, sts | Rotterdam, Hamburg, Nowy Jork, Cristóbal, Santos | rzeka / tor wodny / kanał | 4 |

Scenariusze każdego portu: **wejście** (cel: dobić do wskazanego nabrzeża), **wyjście** (cel: wypłynąć przez bramkę na morzu), a w kanałach i rzekach także **przejście toru** (cel: przepłynąć do bramki na końcu toru, 330 m przed końcem wody, żeby dziób największego statku jeszcze był na wodzie).
Pole `fit` w `ports.json` (jeśli jest) wymienia statki, które przeszły tor pilotem skryptowym (wszystkie trzynaście; `world/make-fit.mjs`); dla pozostałych karta portu ostrzega (patrz „Co jest sprawdzone”). To pilot skryptowy, nie człowiek. ULCC nie przechodzi pilotem prawie nigdzie (24 z 26 prób kończy kolizją), więc w praktyce ostrzeżenie dotyczy go w większości portów.

### Silnik kontaktu z lądem (w `template.html`)

Siatka 12 m (komórki wody, lądu, główki, pirsu i mieszane z dokładnym testem punkt-w-wielokącie), kontakt liczony dla punktów kadłuba, normalna z najbliższej krawędzi.
Kontakt z nabrzeżem jest „dobiciem” (ok), gdy prędkość prostopadła ≤ 0,15 m/s i kąt ≤ 6°. Predyktor sprawdza kontakt co sekundę. Lekkie dotknięcie nabrzeża w zadaniach innych niż dobijanie (≤ 0,4 m/s) przyjmują odbijacze i nie kończy próby (patrz „Odbijanie od nabrzeża”).
Efekt brzegu (przyssanie i odpychanie dziobu przy ścianie) jest włączony z `kBank = 0,01` (wartość z eksperymentów `exp3.mjs`); domyślne 0,15 z rdzenia jest zbyt mocne dla wąskich torów.

Wielokąty wody sąsiadujące ze sobą **muszą na siebie zachodzić** (generator daje 2 m zakładki): po obrocie i zaokrągleniu do 0,1 m współliniowe krawędzie
rozjeżdżają się i zostawiają włosowatą szczelinę „lądu” w poprzek toru (tak powstawały fałszywe kolizje w Rotterdamie). `tests-e2e/axis-seams.mjs` to wykrywa.

## Co jest sprawdzone, a co nie

- Wszystkie kombinacje port × scenariusz × statek × załadowanie (864) startują bez kontaktu; predykcja ≤ 25 ms, przygotowanie portu ≤ 20 ms.
- Przejście toru pilotem testowym (pure pursuit, `tests-e2e/transit.mjs`): 28 z 32 kombinacji statek × tor. Nie przechodzą VLCC i ULCV w Nowym Jorku i Santos (zakręt za ciasny).
  To pilot skryptowy, nie człowiek: duże statki w Hamburgu i Balboa przechodzą dopiero z dłuższym punktem wyprzedzenia.
- Wyjście z portu ćwiczebnego skryptowym pilotem (`tests-e2e/exit.mjs`): 4 z 5 statków. VLCC załadowany nie kończy fazy obrotu; identycznie w zamrożonej wersji PoC, więc to nie regresja.
- Kliknięcia w interfejsie mapy świata (lista, znacznik na mapie, karta, wybór statku, start scenariusza, `W`, `Esc`), motyw ciemny i telefon 390 px: `tests-e2e/world-ui.mjs`.
- Sterowanie według statku: `node ../ship-sim-prototype/rot.test.mjs` (regulator ROT) i `tests-e2e/steer-ui.mjs` (profile, tryb barki, skale, klawiatura).
- Prestiż i ranking: wzory mają testy (`node prestige.test.mjs`), interfejs `tests-e2e/prestige-ui.mjs` (blokady, ocena próby, trening, trwałość, ranking) i `tests-e2e/prestige-pilot.mjs` (prawdziwy przebieg pilotem). Wszystkie 864 starty (9 statków × 2 załadowania × porty i scenariusze) są bez kontaktu.
- Nie ma jeszcze: prawdziwego serwera rankingu, trasy między portami, głębokości i prądów, punktacji ćwiczeń w basenie, benchmarków wzorców czasu i interakcji (są prowizoryczne), pilota dla scenariuszy wyjścia (skryptowy pilot nie wyprowadza kutra spod nabrzeża).

Predykcja = ten sam `step` na kopii stanu, 90 s przy zamrożonych nastawach (test: różnica względem zwykłej symulacji 0 m).
Znane ograniczenia rdzenia: głębokość nieograniczona (bez płytkiej wody, squatu, prądu), ciąg wsteczny w modelu nie spada z prędkością.
