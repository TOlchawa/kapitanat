# Prawdziwe kontury portów: skrypty (Overture Maps, dane z OpenStreetMap)

Skąd to jest: Overture Maps Foundation udostępnia warstwę `base` (m.in. `water`, `infrastructure`) jako pliki Parquet na publicznym S3
(`https://overturemaps-us-west-2.s3.amazonaws.com/release/<wydanie>/theme=base/type=<typ>/...`). Użyte wydanie: **2026-11-18.0**.
Dane wody i infrastruktury pochodzą z OpenStreetMap (© autorzy OpenStreetMap, ODbL), więc wynik też podlega ODbL: **zachowaj atrybucję**.
Do pobrania wystarczy dostęp HTTPS do `overturemaps-us-west-2.s3.amazonaws.com` (Overpass i OSM mogą być zablokowane, ten host nie musi).

Dlaczego to działa bez ściągania całego świata: pliki są posortowane przestrzennie, a stopki Parquet zawierają zakresy `bbox` każdej grupy wierszy.
`index_rg.py` pobiera same stopki i zapisuje indeks grup wierszy; `ovq.py` czyta tylko te grupy, które nachodzą na okno portu (zapytania zakresowe HTTP, bez DuckDB).

## Potok

1. `index_rg.py water infrastructure` (jednorazowo, ~10 s): indeks grup wierszy do `idx/`.
2. `fetch_port.py [id ...]`: surowe dane okna portu (okna w `windows.py`) do `raw/<id>.pkl` (5–10 s i kilka–kilkadziesiąt MB na port).
3. `run_all.py [id ...]`: `build_port.py` buduje port wg `specs.py` i zapisuje `../real/<id>.json`; `plot_result.py` rysuje kontrolny `out/res_<id>.png`.
4. `node ../genports.mjs` składa `../ports.json`, potem `node ../../build.mjs` buduje stronę.

Pomocnicze: `overview.py <id>` (podgląd okna pobierania), `zoom.py <id> lat0 lon0 e0 e1 n0 n1 [krok]` (wycinek z siatką w metrach, do wybierania kotwic).
Wymagania: Python 3.10+, `pip install pyarrow shapely pyproj requests numpy scipy scikit-image matplotlib`. Katalogi `raw/`, `idx/`, `out/` są ignorowane przez git.

## Naturalne krawędzie mapy: okno danych `ext` (2026-11-29)

`windows.py` liczy okno pobierania z `win` (specs.py) powiększonego o `ext_m` (domyślnie `EXT_M` = 5000 m) i zapas 500 m, więc `fetch_port.py` pobiera ok. 3× więcej danych niż przedtem (kilka–kilkanaście MB na port). `build_port.extend` (wołane z `run_all.py`; `--core` pomija ten krok) zostawia rdzeń portu bez zmian (nabrzeża, oś, bramki, `focus`: `git diff` na `real/*.json` pokazuje różnice tylko w `water`, `land`, `bounds`, `stats` i nowych `ext`, `decor`), dokłada woda i ląd z całego okna danych (uproszczenie `EXT_SIMPLIFY` = 8 m przed przycięciem, więc krawędzie wielokątów leżą dokładnie na brzegu okna, a to gra odczytuje jako „woda dotyka brzegu”) i dzieli wodę na żeglowną (połączoną z wejściem, szew z rdzeniem w pasie 30 m wewnątrz okna) i `decor` (reszta, tylko rysunek, ≥ 6000 m², bez pasków przy brzegu wody żeglownej). Zmienna środowiskowa `EXT_SIMPLIFY` pozwala sprawdzić inną tolerancję.

## Co robi `build_port.py`

1. Łączy wielokąty wody (bez strumieni, rowów, basenów kąpielowych), odejmuje falochrony i groble (`infrastructure`: `water/breakwater`, `dam`, pirsy; linie pogrubione do ~22 m).
2. Domyka szczeliny < 5 m, usuwa wąskie rowy < 12 m, zostawia akwen połączony z punktem `entry`, usuwa drobne wyspy < 1500 m².
3. Upraszcza kontur (1,4 m) i „prostuje” łańcuchy prawie współliniowych wierzchołków (tolerancja 2 m), dzięki czemu nabrzeże to dokładnie krawędź wielokąta.
4. Z prostych odcinków ≥ 60 m robi nabrzeża (`quays`); odrzuca cienkie lądy (falochrony), czyli takie z wodą bliżej niż 45 m za krawędzią. Odcinki ≥ 200 m z czystą wodą (15/35/60 m przed nimi) dzielone są na stanowiska (`berths`).
5. Tor (`axis`): najkrótsza ścieżka po siatce 10 m z kosztem rosnącym przy brzegu (prześwit < 45 m prawie zabroniony), wygładzona tak, żeby nie traciła prześwitu; start `entry` i kurs z początku ścieżki, bramka wyjścia prostopadle do kursu.
6. Dla portów z kanałem (`transit_end`): druga ścieżka i `farGate` 350 m przed jej końcem.

## Jak dodać lub poprawić port

W `windows.py` okno pobierania (lon/lat), w `specs.py` środek (`center`), okno gry `win = (n0, n1, e0, e1)` w metrach, `entry` (start w morzu lub na torze, z zapasem ≥ 250 m od brzegu),
`targets` (kotwice nabrzeża docelowego) i ewentualnie `transit_end`. Współrzędne to metry względem `center` (e = na wschód, n = na północ); najłatwiej odczytać je z `zoom.py`.
Opis portu (`REAL_INFO`), trudność i wiatr są w `../genports.mjs`.
