# Eksport do filmu (2026-12-08)

Z powtórki 3D da się zrobić **paczkę ZIP** z materiałem dla modelu wideo (AI), który zamieni makietę w realistyczny film. Gra nie łączy się z żadnym modelem i niczego nie wysyła: zapisuje plik na dysk, a Ty sam wybierasz, gdzie go użyjesz (własny serwer z ComfyUI albo usługa w chmurze).

Paczka może zawierać **fragment** manewru (jeden klip, ok. 5 s) albo **cały manewr w odcinkach** (każdy odcinek to osobny klip po ok. 5 s, ze skryptem do sklejania; zob. [Cały manewr w odcinkach](#cały-manewr-w-odcinkach)).

Przycisk: ikona kamery w pasku powtórki (u góry po prawej), klawisz `E`. Przykładowa gotowa paczka (jeden klip) do wypróbowania serwera bez uruchamiania gry: [przykladowa-paczka-wan480.zip](eksport-do-filmu/przykladowa-paczka-wan480.zip) (Rotterdam, feeder, 5 s, 832×480, 81 klatek, 0,7 MB).

![Okno eksportu na komputerze](eksport-do-filmu/okno-komputer.webp)

## Po co taki podział

Model wideo nie umie „wymyślić” poprawnego manewru statku przy nabrzeżu, ale świetnie **maluje** to, co dostanie. Dlatego gra liczy ruch (fizyka, holowniki, liny: to ona wie, gdzie jest statek w każdej chwili), a model dostaje ten ruch jako **materiał sterujący** i tylko nadaje mu wygląd. W filmie robi się to samo: animację przygotowuje się dokładnie i tanio, a fotorealizm dodaje się na końcu. Technicznie to tryb „wideo na wideo” ze sterowaniem głębią (w ComfyUI: ControlNet, VACE, IC-LoRA).

Dwie rzeczy, których model się trzyma:

- **klip głębi** (`depth.webm`): szarość mówi, jak daleko jest każdy punkt (bliżej = jaśniej, tło = czerń). Model zachowuje kształt statku, nabrzeża i trasę;
- **opis sceny** (`prompt.txt`): po angielsku, złożony z tego, co gra wie (statek, załadowanie, port, manewr, holowniki, liny, wiatr, pora dnia, pogoda, ruch kamery).

## Zawartość paczki

```
kapitanat-film-rotterdam-feeder-00m20s-01m10s/
  rgb.webm            klip z makiety (kolory jak w grze, bez siatki i znaczników celu)
  depth.webm          ten sam ruch jako mapa głębi
  first_frame.png     pierwsza klatka (tryb „obraz na wideo”)
  prompt.txt          prompt i negatywny prompt po angielsku, ustawienia
  scene.json          dane: statek, port, wiatr, kamera i statek w każdej klatce, zakres głębi
  README.txt          krótka instrukcja po polsku
  frames_rgb/, frames_depth/   tylko z opcją „klatki PNG” albo gdy przeglądarka nie koduje wideo
```

Nazwa zawiera port, statek i zakres czasu z osi powtórki (od–do), więc kolejne odcinki łatwo ułożyć.

`scene.json` zawiera m.in.: `clip` (wymiary, kl./s, liczba klatek, czas symulacji początku i końca, tempo; klatka *i* pokazuje czas `sim_start_s + i · sim_speed / fps`), `scene` (port, statek, wiatr z numerem Beauforta, holowniki, liny), `prompt`, `depth` (`near_m`, `far_m`: zakres w metrach, gdybyś chciał odtworzyć odległości), `camera.frames` (położenie i cel kamery w każdej klatce: północ, wschód, wysokość w metrach) i `ship_track` (położenie, kurs, prędkość, ster, obroty w każdej klatce). Dwie ostatnie listy przydadzą się modelom sterowanym kamerą albo ruchem oraz do własnych skryptów.

## Opcje okna

| Opcja | Co robi |
|---|---|
| **Zakres** | *Fragment* (jeden klip) albo *Cały manewr* (cały zapis w odcinkach). Przy „Całość” znikają *Od* i *Tempo*, a pojawiają się *Tempo filmu* i *Zakładka* |
| **Tempo filmu** ×10 / ×30 | tylko w trybie całości: ile sekund manewru mieści się w sekundzie filmu (domyślnie ×10) |
| **Zakładka** 1 / 5 / 9 kl. | tylko w trybie całości: ile klatek mają wspólnych sąsiednie odcinki (domyślnie 5) |
| **Od**, **Ustaw tu** | początek fragmentu; domyślnie bieżące miejsce powtórki (zatrzymanej po otwarciu okna). Po eksporcie powtórka przesuwa się na koniec fragmentu, więc kolejne okno zaczyna dalej |
| **Tempo** ×1…×30 | ile sekund manewru mieści się w sekundzie filmu; domyślnie takie, jak oglądałeś powtórkę. Klip trwa ok. 5 s, więc przy ×10 obejmuje ok. 50 s manewru |
| **Format** | Wan 480p (832×480, 16 kl./s, 81 klatek), Wan 720p (1280×720), LTX (768×512, 24 kl./s, 97 klatek), pionowy 480×832 albo własny (wymiary do wielokrotności 16, klatki do postaci 4n+1) |
| **Kamera** | *Za statkiem* (jak w podglądzie), *Nieruchoma* (stoi w miejscu i obraca się za statkiem), *Obrót* (powolny obrót o 60° wokół statku) |
| **Kadr** | ile szerokości ma zajmować długość statku: *Szeroki* ok. ¼, *Średni* ok. 45 % (domyślnie), *Ciasny* ok. 70 %, albo *Jak teraz* (odległość z podglądu) |
| **Pora dnia**, **pogoda** | trafiają do promptu; „Noc” rysuje też ciemną scenę (niezależnie od motywu ekranu) |
| **Dołącz** | głębię (domyślnie tak) i klatki PNG |

Trzy małe podglądy w oknie pokazują początek, środek i koniec klipu dokładnie w tym kadrze, który zostanie wyeksportowany. Jeśli kadr Ci nie pasuje, zamknij okno (Esc), ustaw kamerę w powtórce i otwórz okno jeszcze raz (opcja *Jak teraz*) albo zmień *Kadr* i *Kamerę*.

![Kadr: szeroki, średni, ciasny](eksport-do-filmu/kadr.webp)
![Kamera: obrót o 60° (początek, środek, koniec)](eksport-do-filmu/obrot.webp)
![Pora dnia: dzień i noc](eksport-do-filmu/pora.webp)

Klip kolorowy (u góry) i głębia (u dołu), klatki 0, 8 i 16 z eksportu 832×480:

![Kolor i głębia](eksport-do-filmu/klip-kolor-glebia.webp)

Na telefonie okno ma ten sam układ (przewija się, gdy ekran jest niski):

![Okno eksportu na telefonie](eksport-do-filmu/okno-telefon.webp)

## Jak użyć paczki

Pierwsze zasady, niezależnie od narzędzia: wymiary i liczba klatek mają pasować do ustawień generowania, a klip sterujący ma mieć tę samą liczbę klatek i tempo co wynik. Wan wymaga wymiarów podzielnych przez 16 i liczby klatek 4n+1 (stąd 81 = ok. 5 s przy 16 kl./s); LTX-Video 32 i 8n+1 (97); dokumentacja LTX-2 nie podaje tej reguły wprost, więc sprawdź ją w szablonie. To typowe wartości domyślne, ale zawsze użyj tych z Twojej wersji modelu.

### ComfyUI na własnym serwerze

W ComfyUI są gotowe szablony (szukaj w menu *Templates*, kategoria wideo), które biorą wideo sterujące:

- **Wan2.1 VACE: Control Video** ([dokumentacja](https://docs.comfy.org/tutorials/video/wan/vace)): `depth.webm` wczytaj w węźle *Load Video* w grupie *Load control video*; w `WanVaceToVideo` ustaw wymiary i liczbę klatek z paczki; prompt z `prompt.txt` wklej do węzłów tekstowych (pozytywny i negatywny); opcjonalnie w *Load reference image* wczytaj obraz odniesienia (np. `first_frame.png`, a najlepiej jego fotorealistyczną wersję);
- **LTX-2: Depth to Video** (IC-LoRA, [dokumentacja](https://docs.comfy.org/tutorials/video/ltx/ltx-2), [zasady sterowania](https://docs.ltx.io/open-source-model/usage-guides/ic-lo-ra)): dokumentacja każe dopasować rozdzielczość i kl./s sygnału sterującego do generowania, trzymać stałe zakresy głębi i opisywać w prompcie styl, nie sam sygnał;
- **Wan 2.2 Fun Control** ([dokumentacja](https://docs.comfy.org/tutorials/video/wan/wan2-2-fun-control)): szablon też bierze wideo sterujące i prompt (szczegółów nie sprawdzałem, zajrzyj do dokumentacji).

Sprzęt: wg dokumentacji ComfyUI model Wan VACE 14B na RTX 4090 liczy 640×640 × 49 klatek w ok. 7 minut, a 720×1280 × 81 klatek w ok. 40 minut; wersja 1,3B jest lżejsza i obsługuje tylko 480p. Bez mocnej karty (16–24 GB VRAM) można wynająć GPU na godziny.

Nie dołączam gotowego pliku workflow: nie mam jak go sprawdzić na prawdziwym ComfyUI, a pliki z nieuruchomionych węzłów psują się przy każdej zmianie wersji. Oficjalne szablony są sprawdzone i aktualizowane, a wyżej masz, co gdzie wczytać.

Jeśli statek jest nisko osadzony (kuter, barka, motorówka), głębia daje słaby kontrast między nim a wodą. Wtedy dołóż drugi sygnał: węzeł **Canny** (krawędzie) na `rgb.webm` albo użyj `rgb.webm` jako wideo wejściowego z niskim zaszumieniem (*denoise*, do wypróbowania w okolicach 0,5–0,7).

### Usługi w chmurze (Runway, Luma, Kling i podobne)

Często chcą MP4 albo MOV (sprawdź w wybranej usłudze). Konwersja (to samo dla `depth.webm`):

```
ffmpeg -i rgb.webm -c:v libx264 -pix_fmt yuv420p -crf 14 rgb.mp4
```

Do trybu „obraz na wideo” użyj `first_frame.png` z promptem z `prompt.txt` (nie każda usługa przyjmuje wideo sterujące; to Twoja kontrola, co obsługują, bo zmieniają się szybko). Usługi, które nie przyjmują głębi, potraktują `rgb.webm` jako zwykłe wideo wejściowe.

## Cały manewr w odcinkach

Model robi za jednym razem kilka sekund (Wan: 81 klatek, ok. 5 s), a manewr trwa zwykle kilka do kilkunastu minut. Dlatego **cały manewr** jest przyspieszany (×10 albo ×30, jak na filmach szkoleniowych) i dzielony na odcinki. Pokazuje to też, ile to pracy:

| Manewr | Tempo | Film (832×480, 16 kl./s) | Odcinków po 81 klatek (zakładka 5) |
|---|---|---|---|
| 3 min 41 s (dobicie feederem w Rotterdamie) | ×10 | 357 klatek = 22,3 s | 5 |
| 12 min 34 s | ×10 | 1209 klatek = 75,6 s | 16 |
| 12 min 34 s | ×30 | 405 klatek = 25,3 s | 6 |

![Okno eksportu w trybie „Cały manewr”](eksport-do-filmu/okno-calosc-komputer.webp)

Okno policzy to na żywo i pokaże liczbę odcinków i **górne** oszacowanie rozmiaru (przy przykładowej paczce oszacowało 19 MB, a wyszło 2,3 MB: makieta ma płaskie kolory, więc koduje się znacznie mniejszym strumieniem niż zakładany limit). Gra nie zna szybkości Twojego modelu, więc czasu generowania nie podaję: pierwszy odcinek pokaże, ile trwa jeden, a pracy jest tyle razy więcej, ile odcinków.

**Co jest w paczce całości** (przykład do wypróbowania skryptu sklejania: [przykladowa-paczka-calosc-x30.zip](eksport-do-filmu/przykladowa-paczka-calosc-x30.zip), Rotterdam, feeder, cały manewr 3 min 41 s w tempie ×30 = 121 klatek 832×480 w 2 odcinkach, 2,3 MB; `./sklej.sh --test` daje z niej film 121 klatek):

```
kapitanat-film-rotterdam-feeder-calosc-x10/
  README.txt  prompt.txt  scene.json
  sklej.sh  sklej.bat  sklej-graf.txt        sklejanie wygenerowanych odcinków (ffmpeg)
  calosc/rgb.webm  calosc/depth.webm         cały film jednym klipem (podgląd; dla modeli z dłuższym klipem)
  odcinek-01/ … odcinek-05/                  po odcinku: rgb.webm, depth.webm, first_frame.png, prompt.txt
```

Wszystkie odcinki mają **ten sam kadr, tę samą kamerę i ten sam zakres głębi** (liczone raz dla całego filmu), więc jasności głębi zgadzają się między odcinkami. `prompt.txt` w odcinku to ten sam opis sceny, w którym zmienia się tylko to, co dzieje się w tym odcinku (czy pracują holowniki, czy są liny, czy statek stoi). Przy tempie ×10 i ×30 opis nie podaje prędkości w węzłach, bo film jest przyspieszony.

**Zakładka.** Odcinek *k+1* zaczyna się o *Z* klatek (domyślnie 5) przed końcem odcinka *k*: pierwsze *Z* klatek sterowania następnego odcinka pokazuje dokładnie te same chwile co ostatnie *Z* klatek poprzedniego. Dają to dwie rzeczy: modele, które przyjmują kilka klatek początkowych (np. VACE w trybie przedłużania, LTX z kilkoma klatkami), mogą dostać ostatnie *Z* klatek poprzedniego odcinka, a przy sklejaniu zakładka jest **przenikana**, żeby ukryć szew. Ostatni odcinek jest tylko tak długi, jak trzeba (najbliższe 4n+1), żeby nie liczyć niepotrzebnych klatek.

- **Zakładka 1 klatka** jest dla modeli z jednym obrazem początkowym („obraz na wideo”): ostatnia klatka wygenerowanego odcinka *N* jest wtedy dokładnie pierwszą klatką sterowania odcinka *N+1*.
- **Zakładka 5 lub 9** zostawia obraz początkowy odcinka *N+1* (ostatnia klatka *N*) o 4 albo 8 klatek **późniejszy** niż początek sterowania. Przy ×10 i 16 kl./s to 2,5 s albo 5 s manewru; statek rusza wtedy wolno, więc zwykle tego nie widać, ale jeśli widać, wybierz zakładkę 1.

**Ciągłość (co ustawić przy generowaniu).** Wszystkie odcinki z tym samym modelem, szablonem, **tym samym seedem**, tymi samymi wymiarami i tym samym promptem (albo z promptami z odcinków, jeśli lubisz); kolejne odcinki startują od ostatnich klatek poprzedniego. Model nie gwarantuje, że statek będzie wyglądał tak samo (kolor kontenerów, nadbudówka): seed, obraz startowy i przenikanie tylko zmniejszają ryzyko. Najpierw wygeneruj odcinek 1 i obejrzyj, zanim uruchomisz resztę.

**Sklejanie.** Wygenerowane odcinki zapisz jako `wygenerowane/odcinek-01.mp4`, `odcinek-02.mp4`, … obok skryptu i uruchom `./sklej.sh` (Linux, macOS, Git Bash) albo `sklej.bat` (Windows); potrzebny jest `ffmpeg`. Skrypt zrównuje rozmiar, tempo i format pikseli (jeśli model dał inne wymiary, skaluje do wymiarów z paczki), przenika zakładki filtrem `xfade` i zapisuje `film.mp4`. Argumenty: `./sklej.sh katalog rozszerzenie plik_wyjsciowy`. **`./sklej.sh --test`** skleja klipy `rgb.webm` z paczki (bez modelu) do `test-rgb.mp4`: powinien mieć tyle klatek, ile pisze w README, i wyglądać jak `calosc/rgb.webm`. To szybki sposób, żeby sprawdzić, że skrypt i `ffmpeg` działają u Ciebie.

Jeśli Twój model przyjmuje dłuższy klip, możesz użyć `calosc/depth.webm` (cały film jednym klipem) i nie sklejać niczego.

## Jak to działa w grze (dla czytającego kod)

Pliki: `ui-prototype/export.mjs` (czyste funkcje i potok), `replay3d.mjs` (rysowanie klatek: `exportBegin/exportPlan/exportFrame/exportEnd/exportPreview`), sekcja „10d” w `template.html` (okno `#rpEx`, stan `RPX`).

1. **Plan klatek** (`planClip`): klatka *i* pokazuje czas `t0 + i · tempo / fps`. Fragment musi mieścić się w zapisie: za późny początek przesuwamy wcześniej, a za krótki zapis na to tempo spowalniamy (okno mówi o tym).
2. **Render klatek bez zmiany podglądu**: ten sam renderer przełączany na rozmiar klipu (× 2 dla wymiarów do ok. 1 MP, potem zmniejszane, więc krawędzie są gładkie także tam, gdzie brak antyaliasingu), a po eksporcie wraca do rozmiaru ekranu. W czasie eksportu canvas jest schowany, żeby nie mrugał rozciągniętym obrazem. Zdejmujemy to, co przeszkadza modelowi: linie siatki 100 m na wodzie i lądzie (model namalowałby kafle) oraz żółty/zielony znacznik celu zadania. „Noc” przebudowuje scenę z ciemną paletą i przywraca ją po eksporcie.
3. **Głębia**: drugi przebieg tej samej klatki z jednym materiałem (`ShaderMaterial` jako `overrideMaterial`), który zapisuje odległość od kamery liniowo: `biel = near`, `czerń = far`, tło czarne, bez mgły; piana i obrysy kadłubów są ukryte. Zakres jest **ciasny wokół statku** (`near` = odległość − 0,35 długości, `far` = odległość + 0,9 długości; dla kamery nieruchomej liczone z całego klipu), bo statek wystaje nad wodę tylko kilkanaście metrów i przy zakresie na całą scenę jego głębia ginęłaby w gradiencie wody (szacunek dla feedera 150 m i kąta 38°: zakres na całą scenę dawał ok. 6 % kontrastu, pierwsza wersja ciasnego zakresu 12 %, obecna ok. 17 %). Zakres jest stały w całym klipie, bo dokumentacja LTX ostrzega przed migotaniem głębi.
4. **Wideo bez serwera**: klatki kodowane przez WebCodecs (`VideoEncoder`, VP9, a gdy niedostępny VP8) i pakowane do WebM **własnym, minimalnym muxerem** (klastry od klatek kluczowych, `DefaultDuration` ścieżki daje dokładnie 16/1 kl./s, `Cues` dla przewijania). Stały krok klatek (nie nagranie w czasie rzeczywistym), więc klip ma dokładnie tyle klatek, ile ustawiono, nawet gdy komputer rysuje wolniej niż w czasie rzeczywistym. MediaRecorder odrzuciłem, bo nagrywa w czasie rzeczywistym (wolny komputer = skrócony i przyspieszony film) i nie daje liczby klatek ani kl./s na sztywno. Gdy przeglądarka nie koduje wideo, paczka dostaje klatki PNG i polecenie ffmpeg w README.
5. **ZIP bez kompresji** (`zipStore`, CRC-32, nazwy UTF-8): wideo i PNG są już skompresowane, a własny kod jest krótszy niż biblioteka. Do 4 GB (bez ZIP64).
6. **Opis sceny** (`buildPrompt`): angielski, budowany z faktów (`clipFacts` czyta z zapisu, co naprawdę działo się w tym fragmencie: prędkość, czy holowniki pracują i ciągną, czy są liny, cofanie), tabele klas statków i opisów 19 portów, skala Beauforta dla wody. Zwykle ok. 90 słów, bo dłuższe opisy modele wideo gorzej wykorzystują. Negatywny prompt zwalcza efekt makiety (zabawka, miniatura, siatka, płaskie kolory).
7. **Cały manewr** (`planSeries`, `buildSeries`, `stitchFiles`): film ma *F* klatek w tempie ×*v* (klatka *i* pokazuje czas `start + i · v / fps`; tempo jest korygowane o ułamek procenta, żeby ostatnia klatka wypadła dokładnie na końcu zapisu). Odcinki startują co *N − Z* klatek (*N* = klatki w formacie, *Z* = zakładka, stała), ostatni jest skrócony do najbliższego 4n+1; krótki manewr to jeden odcinek. Każda klatka filmu jest **rysowana raz** (kolor i głębia) i kodowana do wszystkich odcinków, w których leży (zakładki), oraz do klipu `calosc/`. Kamera i zakres głębi liczone są raz dla całego filmu (`exportPlan` na wszystkich klatkach), więc odcinki są spójne. Gotowe pliki odcinka trafiają od razu do `Blob`ów (z policzonym CRC), a ZIP składa się z kawałków (`zipParts`), więc nie trzeba jednego wielkiego bufora; limit to ZIP bez ZIP64 (4 GB), okno odmawia od 3,5 GB, ostrzega od 1 GB i odmawia przy ponad 120 odcinkach. Graf `ffmpeg` (`stitchGraph`): każde wejście dostaje `fps`, `scale`, `format=yuv420p`, potem łańcuch `xfade` z przesunięciem = klatka początku odcinka / kl./s i czasem przenikania = zakładka / kl./s.

## Testy

- `node export.test.mjs` (412 sprawdzeń): CRC-32 wzorcowy, ZIP odczytany przez `python zipfile` i `unzip -t`, WebM sprawdzony przez `ffprobe` (kodek, wymiary, liczba pakietów, 16/1 kl./s, czas), plan klipu, normalizacja formatu, Beaufort, prompt dla wszystkich 13 statków i 19 portów, fakty z zapisu; **całość w odcinkach**: plan odcinków dla różnych długości manewru, tempa i zakładek (pokrycie klatek, stała zakładka, ostatnia klatka na końcu zapisu), graf i skrypty sklejania oraz **sklejanie prawdziwym ffmpeg** (film dzielony wg planu, sklejony `sklej.sh --test`, porównany klatka w klatkę z oryginałem w RGB, dla 16 i 24 kl./s, zakładek 1, 5 i 9 oraz wejść w innej rozdzielczości).
- `node tests-e2e/export-ui.mjs` (139 sprawdzeń: komputer 108, telefon 31, Playwright, ffmpeg i python3 w systemie): przycisk i okno (Esc, klawisz E, kamera pod oknem zablokowana), podglądy, komunikaty planu, pobranie ZIP-a i jego zawartość (CRC, VP9 17/17 klatek po zdekodowaniu, głębia w szarościach i jaśniejsza u dołu, PNG, `scene.json`), kamera (stała odległość, nieruchoma, obrót o 60°), kadry (odległości), klatki PNG, brak głębi, tryb bez WebCodecs, wygląd „Realistyczny”, noc (ciemniej, potem paleta wraca, prompt o nocy), przerwanie w toku, zamknięcie powtórki w trakcie eksportu, przywrócenie rozmiaru canvasu i znaczników, układ na telefonie 360×654 (jasny i ciemny) i 704×285; **tryb „Cały manewr”**: przełączanie widoku okna, plan ×10 i ×30, zakładki, blokady (za dużo odcinków, za duża paczka), pełny przebieg z pobraniem ZIP-a (5 odcinków, 61 klatek 128×128): CRC, liczba klatek i wymiary każdego klipu, `calosc/` zgodne z odcinkami, zakładki odcinków identyczne co do kodowania, jeden zakres głębi, `sklej.sh --test` (liczba klatek i zgodność w RGB), PNG i brak WebCodecs w odcinkach, przerwanie, układ okna na telefonie.
- Bez regresji: `replay-ui.mjs` (310 sprawdzeń) i `tug-pull.mjs` (37), testy modułów.

## Słabości i czego nie sprawdzono

- **Nie uruchomiłem żadnego modelu wideo.** Nie mam GPU ani ComfyUI. Format paczki sprawdzony jest niezależnymi narzędziami (ffprobe, ffmpeg, python), a instrukcje użycia opierają się na dokumentacji ComfyUI i LTX, nie na własnym przebiegu. Pierwszy test na Twoim serwerze pokaże, czy kontrast głębi i kadr wystarczają; wtedy dostroimy (np. zakres głębi, dodatkowy sygnał krawędzi).
- Test przeglądarkowy działa na SwiftShader (programowy WebGL) w Chromium; na prawdziwej karcie i w Safari, Firefoxie czy przeglądarce telefonu eksport nie był próbowany. Safari i starsze Firefoksy mogą nie mieć `VideoEncoder`: wtedy paczka dostaje klatki PNG.
- Pobieranie pliku w oknie podglądu artefaktu (iframe) może być zablokowane przez piaskownicę; na memoritta.com i z pliku powinno działać (nie sprawdzano na produkcji).
- Pamięć: pojedynczy klip jest składany w pamięci przeglądarki (1280×720 z klatkami PNG to kilkadziesiąt MB, bardzo długie klipy mogą ją przekroczyć). Całość w odcinkach odkłada pliki do `Blob`ów i ma ostrzeżenie od 1 GB oraz odmowę od 3,5 GB, ale największych paczek (długi manewr, 1280×720, klatki PNG) na prawdziwym komputerze nie próbowałem; zacznij bez klatek PNG.
- Głębia statku nisko nad wodą ma niewielki kontrast (szacunkowo ok. 17 % dla feedera, mniej dla niższych statków): to cecha geometrii (statek wystaje kilkanaście metrów, kamera jest setki metrów dalej), nie błąd.
- Makieta nie ma ruchu wody, dymu ani załogi; model dorysowuje je sam, więc piana i fale mogą nie odpowiadać fizyce gry.
- **Całość w odcinkach:** nie wiem, jak Twój model zniesie zakładkę i obraz startowy (to zależy od szablonu); dlatego są trzy zakładki (1, 5, 9) i instrukcja dla modeli z jednym obrazem startowym i z kilkoma. Spójność wyglądu statku między odcinkami nie jest gwarantowana (seed, obraz startowy i przenikanie tylko pomagają). Kamera *Nieruchoma* przy całym manewrze gubi statek, gdy odpłynie (okno ostrzega). Przy ×30 statek płynie 30 razy szybciej niż w rzeczywistości i fale oraz piana (rysowane przez model) mogą wyglądać nienaturalnie szybko. `sklej.sh` sprawdzony z ffmpeg 6.1 na Linuksie, `sklej.bat` jest tym samym poleceniem z innym zapisem i na Windowsie **nie był uruchamiany**.
- Nie ma jeszcze: sygnału krawędzi/segmentacji w paczce, powtórki nieudanej próby, zapisu w pamięci przeglądarki ustawień poza formatem, kamerą, kadrem, głębią, PNG i trybem całości.

## Źródła

- ComfyUI: [Wan VACE](https://docs.comfy.org/tutorials/video/wan/vace) (sterowanie głębią, wymiary podzielne przez 16, czasy na RTX 4090, model 1,3B tylko 480p), [LTX-2](https://docs.comfy.org/tutorials/video/ltx/ltx-2) (szablony depth/canny/pose do wideo), [Wan 2.2 Fun Control](https://docs.comfy.org/tutorials/video/wan/wan2-2-fun-control).
- LTX: [IC-LoRA, zasady sygnałów sterujących](https://docs.ltx.io/open-source-model/usage-guides/ic-lo-ra) (ta sama rozdzielczość i kl./s co generowanie, stały zakres głębi bez migotania, opis stylu zamiast sygnału).
