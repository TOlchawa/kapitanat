"""Okno pobierania danych (lon0, lat0, lon1, lat1) każdego portu = okno gry `win` z specs.py, powiększone o `ext_m` (domyślnie EXT_M) z każdej strony
(to obszar „poza oknem”, z którego bierzemy prawdziwą wodę i ląd aż do końca mapy, zob. build_port.extend) i o zapas 500 m na obróbkę brzegów."""
import math
from specs import SPECS
EXT_M = 5000          # o ile mapa wychodzi poza okno gry; dalej woda i ląd są przedłużane do nieskończoności (w grze: kolor ostatniej komórki)
PAD = 500
def ext_box(pid):
    """(n0, n1, e0, e1) w metrach względem środka portu: okno gry + margines `ext_m`."""
    sp = SPECS[pid]; n0, n1, e0, e1 = sp['win']; m = sp.get('ext_m', EXT_M)
    return (n0 - m, n1 + m, e0 - m, e1 + m)
def _lonlat(pid):
    sp = SPECS[pid]; lat0, lon0 = sp['center']; n0, n1, e0, e1 = ext_box(pid)
    kx = 111320.0 * math.cos(math.radians(lat0)); M_LAT = 111132.954
    return (lon0 + (e0 - PAD) / kx, lat0 + (n0 - PAD) / M_LAT, lon0 + (e1 + PAD) / kx, lat0 + (n1 + PAD) / M_LAT)
WIN = {pid: tuple(round(v, 4) for v in _lonlat(pid)) for pid in SPECS}
