# Powtórka manewru w 3D: zapis trasy, kamera nad statkiem i trzy wyglądy sceny

Data: 2026-12-07. Dotyczy: `ui-prototype/replay.mjs`, `ui-prototype/replay3d.mjs`, sekcja „10d. POWTÓRKA MANEWRU” w `ui-prototype/template.html`.
Zrzuty: `docs/powtorka-3d/` (komputer 1440 × 900, telefon 360 × 654 i 704 × 285; port Rotterdam, Feeder 1000 TEU, dobijanie do nabrzeża).

**Polecenie użytkownika:** po udanym manewrze (wejście lub wyjście z portu, kanał itd.) można odegrać cały manewr, więc trzeba zapisywać całą trasę;
do tego widok z kamery unoszącej się nad statkiem, z obrotem i zoomem; uproszczony (bez szczegółów), ale 3D.

**Wybór wyglądu (użytkownik, 2026-12-07, karta decyzji w wątku): A „Makieta”**, zgodnie z rekomendacją autora i z ustawieniem domyślnym w kodzie (`RPL.look = 'maket'`).
Pozostałe dwa wyglądy zostają w grze: użytkownik przełącza je w nakładce powtórki (zapis w `localStorage`, klucz `kap.rpLook`), więc wybór niczego nie zamyka.

## Jak to działa

1. **Zapis.** Od załadowania scenariusza (też „Od nowa”) gra zapisuje stan statku gracza co 0,1 s czasu symulacji: pozycję, kurs, prędkości wzdłużną i poprzeczną,
   obrót, ster, obroty maszyny, holowniki dziobowy i rufowy, ciąg steru dziobowego (12 liczb na próbkę, od 2026-12-08 22: dochodzą po 5 kanałów na rząd holowników, zob. [holowniki.md](holowniki.md)). Ruch na wodzie (NPC) zapisuje się co 0,2 s, liny cumownicze
   (punkty zaczepienia, napięcie) co 0,5 s, a zdarzenia (np. kontakt) osobno. To **stany, nie ponowne liczenie fizyki**, więc powtórka jest dokładna co do metra
   i niezależna od przyszłych zmian modelu.
2. **Cofnięcie czasu** (`rewind`) ścina zapis do chwili cofnięcia, więc powtórka pokazuje tylko to, co naprawdę zostało. Zapis rośnie dalej bez dziur.
3. **Po udanym manewrze** (dobicie, bramka, wyjście; te same miejsca, które pokazują baner „Zacumowano” / kartę wyniku) zapis zamyka się i na karcie wyniku
   pojawia się pierwszy przycisk **„▶ Powtórka 3D”**. Nieudana próba i manewr krótszy niż 3 s przycisku nie mają.
4. **Otwarcie.** Three.js (r0.187.0) ładuje się dopiero po kliknięciu (`import()` z jsDelivr, ten sam CDN co Phaser). Do tego czasu gra nie ciągnie ani bajta 3D.
   Gdy sieć lub WebGL zawiodą, nakładka pokazuje komunikat po polsku, a gra działa dalej. Symulacja stoi, dopóki powtórka jest otwarta.
5. **Scena** powstaje z tych samych danych, co mapa 2D: wody i brzegi z konturów portu (woda wycięta w dużej płaszczyźnie lądu), ściany i krawędź nabrzeży,
   pomosty i wyspy, statki stojące (jedna siatka na wszystkie), statek gracza jako wyciągnięty obrys z nadbudówką i ładunkiem, holowniki, liny,
   spieniony ślad za jednostkami, podświetlone miejsce cumowania, siatka 100 m. Typowy port: 55–85 tys. trójkątów, budowa sceny 0,25–0,7 s.

## Sterowanie

| Co | Mysz i klawiatura | Dotyk |
|---|---|---|
| Obrót kamery wokół statku | przeciągnięcie, strzałki | jeden palec |
| Zoom | kółko, `+` i `−`, przyciski | szczypanie dwoma palcami |
| Przesunięcie | Shift lub prawy przycisk + przeciągnięcie | dwa palce |
| Widok z góry / ukośny / niski | `1` / `2` / `3`, przyciski | przyciski |
| Wyśrodkuj na statku (i widok ukośny) | `Shift+Home`, przycisk; podwójne kliknięcie przywraca też widok ukośny | przycisk |
| Kamera za statkiem (obraca się z kursem) | `C`, przycisk | przycisk |
| Odtwarzanie | spacja, przycisk, suwak osi czasu, `PageUp`/`PageDown` (±10 s × tempo), `Home` (od początku) | te same przyciski |
| Tempo | ×1, ×2, ×5, ×10, ×30 (zapamiętane w `kap.rpSpeed`) | te same |
| Zamknięcie | `Esc`, ✕ | ✕ |

Kamera krąży wokół statku na kuli (odległość od 0,7 długości statku do kilkuset metrów–6 km zależnie od wielkości portu, kąt od 6° do 88°), więc „unosi się nad statkiem”: sama podąża za nim,
a gracz obraca i przybliża. Nakładka rysuje na żądanie (tylko gdy coś się zmieniło), więc nieruchomy widok nie grzeje telefonu.

## Warianty wyglądu sceny (wszystkie trzy zaimplementowane)

| | A. Makieta (rekomendacja) | B. Realistyczny | C. Techniczny |
|---|---|---|---|
| Idea | Zabawkowa makieta w kolorach gry: ta sama paleta co mapa 2D (morze, ląd, kadłuby, kontenery) | Słońce, miękkie cienie statku, mgła, ciemniejsza woda | Biały rysunek z konturami, jak plansza z podręcznika |
| Światło | płaskie (bez cieni), tanie | kierunkowe + półkula + cienie statku gracza | brak, kontury krawędzi |
| Atuty | spójna z resztą gry, czytelna na małym ekranie, najtańsza razem z techniczną (render ok. 12–15 ms w teście programowym bez GPU) | najbardziej „filmowa”, głębia dzięki cieniom i mgle | najczytelniejsza do analizy: widać obrys kadłuba i nabrzeże, mało kolorów |
| Wady | mało głębi | najcięższa (cienie; render ok. 32 ms w tym samym teście), na słabych telefonach najszybciej zgrzeje | zimna, mniej „gra”; w jasnym motywie białe tło, w ciemnym zamienia się w niebieski rysunek (`look-tech-dark.webp`) |
| Zrzut (jasny / ciemny motyw) | `docs/powtorka-3d/look-maket.webp` / `look-maket-dark.webp` | `look-real.webp` / `look-real-dark.webp` | `look-tech.webp` / `look-tech-dark.webp` |
| Przełączenie | przebudowa sceny 0,1–0,3 s | j.w. | j.w. |

Ciemny motyw gry przyciemnia wszystkie trzy wyglądy (`rpDark` przy otwarciu).

## Warianty kamery

- **K1. Świat na stałe (domyślna).** Kamera obraca się wokół statku, a świat stoi: nabrzeże zawsze w tym samym miejscu na ekranie, statek skręca pod kamerą. Dobra do oceny, jak statek
  podchodzi do nabrzeża. Zrzuty: `kamera-ukos.webp`, `kamera-gora.webp`, `kamera-nisko.webp`.
- **K2. Za statkiem (przycisk lub `C`).** Kamera obraca się razem z kursem statku, więc dziób jest stale w tym samym kierunku (podobnie jak widok z mostka w 2D).
  Dobra do oceny skrętów. Wada: nabrzeże kręci się w kadrze, co przy manewrach przy cumie bywa męczące, więc nie jest domyślna.

Wszystkie ustawienia kamery (kąt, odległość, przesunięcie) trwają przy przełączaniu wyglądu i tempa; „Wyśrodkuj” zeruje tylko przesunięcie.

## Rozważone i odrzucone (zostawione tu, żeby można było wrócić)

| Pomysł | Dlaczego nie |
|---|---|
| Powtórka przez ponowne liczenie fizyki z zapisanych komend gracza | wymaga zapisu wiatru, NPC i losowości, a każda zmiana modelu psuje stare zapisy; stany są prostsze i dokładne |
| Teren jako tekstura z mapy 2D rozciągnięta na płaszczyznę | brak ścian nabrzeża i wysokości, rozmyte z bliska; geometria z konturów portu daje krawędzie i działa w każdym zoomie |
| Three.js dołączony do pliku gry | ok. 2,1 MB nieskompresowanego kodu (three.core.js + three.module.js) w pliku, który i tak ładuje Phaser z CDN; leniwy import nie obciąża nikogo, kto nie otworzy powtórki |
| Kamera swobodna (latanie po scenie) | trudna na telefonie; orbita wokół statku z przesunięciem pokrywa to, o co prosił użytkownik |
| Widok z mostka w 3D | to osobna funkcja (jest widok z mostka w 2D); nie była w poleceniu |
| Ciągłe rysowanie 60 kl./s | niepotrzebne, gdy nic się nie rusza; rysujemy na żądanie |

## Liczby

- Rozmiar gry (`mostek.html`): 1 721 555 → 1 790 282 B (+68,7 KB: zapis, scena 3D i nakładka; Three.js dochodzi z sieci dopiero po kliknięciu).
- Rozmiar zapisu: ok. 96 B na próbkę gracza (12 × Float64) co 0,1 s, czyli ok. 0,6 MB na 10 minut; NPC i liny dochodzą po kilka procent. Górny limit 3 h manewru (ok. 10 MB), potem zapis przestaje rosnąć.
- Czas budowy sceny w testach (render programowy, bez GPU): Rotterdam 0,26 s, Nowy Jork 0,41 s, Hamburg 0,35 s; teren 50–170 ms.

## Ograniczenia i kroki na później

- Zapis żyje w pamięci strony: po odświeżeniu znika. Zapis do `IndexedDB` (ostatnie 5 manewrów) jest prostym następnym krokiem.
- Powtórka tylko po **udanym** manewrze, tak jak poproszono. Obejrzenie nieudanej próby („co poszło nie tak”) to ta sama maszyneria, wystarczy pokazać przycisk także po kolizji.
- Brak znaczników zdarzeń na osi czasu (kontakt, odbicie, zmiana holowników); dane już są w zapisie (`recEvent`).
- Statki stojące i NPC mają uproszczone bryły (obrys i kilka pudeł), bez detali; tak ma zostać (polecenie: „bez super szczegółów”).
- Nie sprawdzono na prawdziwym telefonie ani GPU: testy idą w Chromium z renderem programowym (SwiftShader), więc liczby wydajności są pesymistyczne.
- Morze otwarte (`sea`) i atak piratów nie nagrywają: to osobny tryb bez nabrzeży i bez powtórki. Basen ćwiczebny (`cw`) i wszystkie porty nagrywają.

## Testy

- `ui-prototype/replay.test.mjs`: 42 sprawdzenia modułu zapisu (próbkowanie, interpolacja, kąty przez 360°, ścinanie, koniec, NPC, liny, siatka czasu, limity).
- `ui-prototype/tests-e2e/replay-ui.mjs`: ok. 190 sprawdzeń w przeglądarce (komputer, telefon w pionie i poziomie, jasny i ciemny motyw): zapis podczas manewru,
  cofnięcie czasu, przycisk tylko po udanym manewrze, otwarcie, zamknięcie i ponowne otwarcie, zamrożenie symulacji, mysz, kółko, szczypanie i obrót palcem,
  presety i klawisze, tryb za statkiem, suwak, tempo, trzy wyglądy, układ kafelków bez nakładania, brak błędów w konsoli, komunikat przy braku biblioteki 3D.
  Wymaga `npm i phaser@4.2.1 three@0.187.0` w `tests-e2e` (sandbox nie sięga jsDelivr; harness podstawia lokalne kopie).
