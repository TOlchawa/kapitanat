# Przygotowanie dźwięków do gry (2026-12-11): z pobranych źródeł CC0 robi krótkie pętle i klipy MP3 (mono) w tym folderze.
# Źródła i licencje: LICENCJE.md. Użycie: python3 -I make-audio.py <katalog z pobranymi plikami> <katalog wyjściowy>
#   katalog z pobranymi: fs_234238.mp3, fs_398850.mp3, fs_147622.mp3 (podglądy HQ z Freesound, bo oryginały wymagają logowania)
#   oraz podkatalog oga/ z Seagull_Ambient_1..7.wav, Seagull_Big_Ambient.wav, Seagull_Big_Ambient_2.wav (OpenGameArt).
# Pętla: odcinek [t0, t0+D+X] dostaje szew o długości X (koniec wtopiony w początek równą mocą), więc plik zapętla się bez kliknięcia.
import subprocess, sys, os, numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)

def decode(path, sr):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)

def encode(x, sr, path, kbps):
    pcm = np.clip(x, -1, 1).astype('<f4').tobytes()
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', path], input=pcm, check=True)

def lowpass(x, sr, fc):                       # prosty filtr w dziedzinie częstotliwości (zero fazy), wystarcza do przygotowania próbki
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / sr); X[f > fc] = 0
    return np.fft.irfft(X, len(x))

def loop(x, sr, t0, D, X):                    # szew równej mocy: koniec odcinka wtopiony w jego początek
    n0, nD, nX = int(t0 * sr), int(D * sr), int(X * sr)
    seg = x[n0:n0 + nD + nX]
    head, tail, mid = seg[:nX], seg[nD:nD + nX], seg[nX:nD]
    w = np.linspace(0, 1, nX)
    blend = tail * np.cos(w * np.pi / 2) + head * np.sin(w * np.pi / 2)
    return np.concatenate([blend, mid])

def norm_rms(x, db):                          # stały poziom: RMS = db względem pełnej skali (pętle mają potem w grze gain ≈ 1)
    r = np.sqrt(np.mean(x ** 2)); return x * (10 ** (db / 20) / r)

def seam(x):                                  # skok na szwie względem typowej różnicy sąsiednich próbek (≈1 = szew niewidoczny)
    d = np.abs(np.diff(x)); return abs(x[0] - x[-1]) / (np.median(d) + 1e-12)

jobs = [
    # nazwa, plik, sr, t0, D, X, lowpass, RMS dBFS, kb/s
    ('silnik',     'fs_398850.mp3', 32000, 22.0, 20.0, 2.0, 3000, -20, 48),   # ferry pod pokładem: bęben diesli (czysty, CC0)
    ('silnik-puls', 'fs_234238.mp3', 32000, 0.0, 13.2, 1.0, 1100, -20, 48),  # Stena Danica, główny silnik; nagranie jest przesterowane, więc tylko dół pasma
    ('fale',       'fs_147622.mp3', 32000, 5.0, 32.0, 3.0, 12000, -22, 56),   # Rmutt, oceanwaves-2 (przycięte i zapętlone)
]
for name, f, sr, t0, D, X, lp, db, kb in jobs:
    x = decode(os.path.join(SRC, f), sr)
    if lp < sr / 2: x = lowpass(x, sr, lp)
    y = norm_rms(loop(x, sr, t0, D, X), db)
    peak = np.abs(y).max()
    if peak > 0.98: y *= 0.98 / peak
    encode(y, sr, os.path.join(OUT, name + '.mp3'), kb)
    print(f'{name}: {len(y) / sr:.1f} s, szew {seam(y):.2f}, szczyt {np.abs(y).max():.2f}')

gulls = [('mewa1', 'Seagull_Ambient_1'), ('mewa2', 'Seagull_Ambient_2'), ('mewa3', 'Seagull_Ambient_3'), ('mewa4', 'Seagull_Ambient_4'),
         ('mewa5', 'Seagull_Ambient_5'), ('mewa6', 'Seagull_Ambient_6'), ('mewa7', 'Seagull_Ambient_7'), ('mewa-duza1', 'Seagull_Big_Ambient'), ('mewa-duza2', 'Seagull_Big_Ambient_2')]
for name, f in gulls:
    x = decode(os.path.join(SRC, 'oga', f + '.wav'), 44100)
    x *= 0.5 / np.abs(x).max()                # szczyt -6 dBFS
    n = int(0.01 * 44100); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    encode(x, 44100, os.path.join(OUT, name + '.mp3'), 64)
    print(f'{name}: {len(x) / 44100:.2f} s')
