# Motyw jasny i ciemny: przełącznik (2026-12-12)

Pytanie użytkownika: „jak się przełącza na jasny motyw, może dodaj element sterujący w trybie z wyświetlaniem elementów sterujących do tego light/dark”.

## Jak było

Gra miała oba motywy od początku (zmienne CSS w `template.html`: jasny domyślnie, ciemny w `@media (prefers-color-scheme: dark)` i w `:root[data-theme="dark"]`, paleta mapy czytana z tych zmiennych i odświeżana, gdy się zmienią), ale **wybierał je tylko system** (ustawienie jasny/ciemny w telefonie lub przeglądarce). Nie było przycisku.

## Co jest teraz

- **Przycisk `#btnTheme`** (ikona: kółko w połowie wypełnione) na końcu kolumny przycisków przy mapie (po „cały port”). Kliknięcie przełącza jasny ↔ ciemny. Wciśnięty (podświetlony) = ciemny motyw. Tytuł przycisku opisuje stan i działanie („Motyw ciemny. Kliknij, żeby przełączyć na jasny.”).
- **Bez wyboru gra idzie za systemem**, także gdy system zmieni ustawienie w trakcie gry (przycisk to śledzi). Po pierwszym kliknięciu wybór jest zapamiętany w `localStorage` (`kap.theme` = `light` albo `dark`) i wygrywa z ustawieniem systemu; mały skrypt w nagłówku strony przywraca go przed pierwszym rysowaniem, więc nie ma błysku w złym motywie.
- **Tryb samej mapy (oko, `I`)** chowa przycisk motywu razem z resztą kolumny (zgodnie z prośbą: przełącznik jest w trybie z widocznymi elementami sterującymi). Zoom, kompas i kilka przycisków mapy zostają w tym trybie bez zmian.
- Bez skrótu klawiszowego: wolne litery to prawie tylko `A`, `S` i `U`, a `M` jest zajęte (rufowy holownik).
- Tłumaczenia (en/fr/de) dla etykiety, dwóch tytułów i linii w pomocy `?`.
- Poziomy telefon (wysokość do 340 px): 10 przycisków w dwóch kolumnach wychodziło poza ekran (już dwa ostatnie przed tą zmianą), więc przy tej wysokości kolumna ma cztery kolumny i trzy rzędy.
- Powtórka 3D i eksport filmu czytają motyw z tego samego `data-theme`, więc podążają za wyborem.

![przycisk motywu na telefonie, ciemny i jasny](motyw-jasny-ciemny/przycisk-telefon.webp)

## Test

`tests-e2e/theme-ui.mjs`: motyw za systemem (ciemny i jasny), kliknięcie wymusza motyw (atrybut, zapis, kolory CSS, jasność tła mapy w pikselach), wybór przeżywa przeładowanie wbrew systemowi, przycisk widoczny w pełnym interfejsie i schowany w trybie samej mapy, mieści się w ekranie i nie nachodzi na inne elementy (komputer, telefony 390 i 360 pionowo, 704 × 285 poziomo), tytuł po niemiecku, brak błędów w konsoli.

## Słabości

- Brak trzeciego stanu „wróć do ustawienia systemu” (po kliknięciu wybór zostaje na stałe; kasuje go tylko wyczyszczenie danych strony).
- Strona startowa (landing) ma własne, niezależne od gry motywy i tego przycisku nie dostała.
