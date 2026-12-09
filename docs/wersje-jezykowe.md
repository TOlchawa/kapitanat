# Wersje językowe: polski, angielski, francuski, niemiecki (2026-12-09)

Gra i strona startowa (landing) działają po polsku (język źródłowy), angielsku, francusku i niemiecku. Wybór języka: przełącznik **PL / EN / FR / DE**
(w nagłówku mapy świata i w oknie pomocy „?” w grze, w pasku nawigacji na stronie startowej), adres `?lang=xx`, zapamiętany wybór (`localStorage`, klucz `kap.lang`,
wspólny dla strony startowej i gry, bo są na jednej domenie), a na końcu język przeglądarki (pl, en, fr, de; w pozostałych przypadkach angielski).
Przycisk START na stronie niesie `?lang=` wybranego języka. Język jest stały od załadowania strony: zmiana przeładowuje stronę (w grze po potwierdzeniu, bo przeładowanie przerywa manewr).

## Jak to działa

- **Klucz = tekst polski.** Słownik (`ui-prototype/i18n/strings.json`) ma wpisy `{ "tekst po polsku": { en, fr, de, u } }`; `u` mówi, gdzie klucz jest użyty (`g` gra, `l` strona startowa).
  Wartość `=` znaczy „tak samo jak klucz” (nazwy własne, symbole). Brak tłumaczenia = tekst zostaje po polsku, nic się nie psuje.
- **`__('Tekst {0} i {1}', a, b)`** tłumaczy szablon i podstawia argumenty. Po polsku daje dokładnie to samo, co dawna konkatenacja. Zdania z odmianą (rodzaj, liczba) są osobnymi, całymi kluczami, bez sklejania części.
- **Statyczny HTML** tłumaczy przejście po drzewie DOM (`kapStatic`, `i18n/runtime.js`): jednostką jest element z samym tekstem i znacznikami śródwierszowymi (klucz = jego `innerHTML` ze zwiniętymi spacjami),
  tłumaczone są też atrybuty `title`, `aria-label`, `alt`, `placeholder`. Element z `translate="no"` jest granicą (liczby i pola wypełniane skryptem zostają poza tłumaczeniem).
- **Dane zapisane w przeglądarce** (kariera, rejsy, misje) zostają kanonicznie po polsku i tłumaczą się dopiero przy wyświetlaniu, więc zmiana języka nie psuje zapisu.
  Nazwy portów i statków podmienia przy starcie `localizeData()` (oryginał zostaje w `plName`, a generator misji i rejsów dostaje kopie z nazwami kanonicznymi).
- **Liczby i jednostki:** `KAP_NUM`, `kapDec` (separator dziesiętny: kropka po angielsku, przecinek w pozostałych), tysiące wg języka (po francusku wąska spacja, po niemiecku kropka).
- **Moduły** (`unlocks.mjs`, `voyages.mjs`, `prestige.mjs`, `export.mjs`, `missions.mjs`) mają na początku linie `// i18n-prelude` (własne `__` i `KAP_NUM` dla Node i testów); `build.mjs` je usuwa, a w grze działają globalne.
- **Build** wkleja runtime i słownik (tylko wpisy z flagą `g` do gry, `l` do strony startowej) w miejsce `/*@@I18N@@*/` (`{{I18N}}` na stronie startowej).
  Gra urosła o ok. 310 KB (1851 → 2164 KB), strona startowa o ok. 60 KB (175 → 234 KB).

## Jak dopisać albo poprawić tekst

1. Nowy tekst w kodzie: `__('Tekst po polsku')`; w statycznym HTML wystarczy sam tekst po polsku.
2. `node i18n/extract.mjs --write` (zbiera klucze z kodu, z DOM gry przez Playwright, z danych, a dla strony z `landing/i18n-keys.json`; nowe dopisuje na końcu `strings.json`).
   Strona startowa: najpierw `cd landing && node keys.mjs` (odświeża `landing/i18n-keys.json`).
3. `node i18n/tr.mjs list OD DO` pokazuje brakujące wpisy (numerowane), `node i18n/tr.mjs apply plik.txt` wczytuje tłumaczenia w formacie `#N` / `en:` / `fr:` / `de:`
   (waliduje zgodność `{0}`, znaczników HTML, spacji na brzegach i polskich liter w tłumaczeniu), `node i18n/tr.mjs check` kończy się „0 pustych, 0 problemów”, gdy wszystko jest przetłumaczone.
4. Poprawka istniejącego tłumaczenia: edycja wpisu w `strings.json` (potem `node build.mjs`). Skasowany klucz przesuwa numerację na liście, więc przed `apply` zrób `list` jeszcze raz.
5. Nowy język: dopisz go do `KAP_LANGS` w `runtime.js`, kolumnę w `strings.json` i `LANGS` w `dict.mjs`, opcję w obu przełącznikach i w `KAP_LOCALE`/`KAP_NUM`.

## Testy

- `node i18n/tr.mjs check` (słownik kompletny i poprawny), `node landing/landing.test.mjs` (strona w czterech językach: tytuł, nagłówki, liczby, START z `?lang=`, przełącznik, wybór z przeglądarki, brak polskich resztek w DOM,
  pasek nawigacji bez przepełnienia od 320 do 1440 px), testy gry domyślnie z `locale: 'pl-PL'` (`tests-e2e/shot.mjs`; inny język: `ctxOptions: { locale: 'de-DE' }`).
- Skan resztek polskiego w grze po angielsku, francusku i niemiecku (cała mapa świata, rejsy, ranking, okna gratulacji, pomoc, wszystkie statki i porty, powtórka 3D i okno eksportu) był jednorazowym narzędziem (wyniki w podsumowaniu wdrożenia);
  zasada jest prosta: teksty widoczne w DOM po tłumaczeniu nie powinny zawierać polskich liter ani polskich słów.

## Ograniczenia

- **Tłumaczenia napisała sztuczna inteligencja i nie sprawdził ich rodzimy użytkownik języka.** Terminologia żeglarska jest ustalona (np. dobijanie = berthing / accostage / Anlegen, zacumowanie = mooring / amarrage / Festmachen,
  szpring = bow spring / garde avant / Vorspring), ale warto to przejrzeć. Poprawki wchodzą przez `strings.json`.
- **Zrzuty ekranu i film na stronie startowej pokazują polski interfejs** (w innych językach strona mówi o tym wprost). Wersje zrzutów w trzech językach to osobna praca.
- **Wyszukiwarki widzą polski HTML** (tytuł i opisy tłumaczy skrypt po załadowaniu). Osobne adresy na język (np. `/en/`) wymagałyby budowania czterech stron.
- **Zapisane w przeglądarce dane po polsku:** rankingi i nazwy własne wpisane przez gracza nie są tłumaczone (nazwa kapitana zostaje taka, jaką wpisał).
- **Dokumentacja** (`docs/`, README) jest po polsku.
