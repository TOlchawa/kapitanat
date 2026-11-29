import pickle, math, os
HERE = os.path.dirname(os.path.abspath(__file__))
import shapely
import shapely.wkb as wkb
from shapely.geometry import Polygon, MultiPolygon, LineString, MultiLineString, Point, box
from shapely.ops import unary_union, transform
M_LAT = 111132.954
def projector(lat0, lon0):
    kx = 111320.0 * math.cos(math.radians(lat0))
    def fwd(lon, lat): return ((lon - lon0) * kx, (lat - lat0) * M_LAT)   # (east, north)
    def inv(x, y): return (lon0 + x / kx, lat0 + y / M_LAT)
    return fwd, inv
def load_raw(pid, lat0, lon0):
    raw = pickle.load(open(os.path.join(HERE, 'raw', f'{pid}.pkl'), 'rb'))
    fwd, inv = projector(lat0, lon0)
    f = lambda g: transform(lambda x, y, z=None: fwd(x, y), g)
    water = []
    for g, s, c, n in raw['water']:
        geom = wkb.loads(g)
        if geom.geom_type in ('Polygon', 'MultiPolygon'):
            water.append((f(geom), s, c, n))
    infra = [(f(wkb.loads(g)), s, c, n) for g, s, c, n in raw['infra']]
    return water, infra, fwd, inv
