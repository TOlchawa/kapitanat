import sys, json, os, traceback
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build_port import *
from plot_result import plot
REAL = os.path.join(HERE, '..', 'real'); os.makedirs(REAL, exist_ok=True)
EXTEND = '--core' not in sys.argv
ids = [a for a in sys.argv[1:] if not a.startswith('--')] or list(SPECS)
for pid in ids:
    try:
        r = build(pid); o = finish(r)
        if EXTEND: o = extend(pid, r, o)
        json.dump(o, open(os.path.join(REAL, f'{pid}.json'), 'w'), separators=(',', ':'))
        print(pid, o['stats'], 'berths', len(o['berths']), 'quays', len(o['quays']), 'entry', o['entry'], flush=True)
        plot(pid)
    except SystemExit as e: print(pid, 'FAIL', e, flush=True)
    except Exception as e: print(pid, 'ERR', repr(e)); traceback.print_exc()
