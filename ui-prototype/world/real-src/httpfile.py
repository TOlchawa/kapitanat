import requests, io, time
class HttpRangeFile(io.RawIOBase):
    """Seekable read-only file over HTTP range requests with block cache."""
    BLOCK = 1 << 20
    def __init__(self, url, session=None):
        self.url = url
        self.s = session or requests.Session()
        r = self.s.head(url, timeout=60)
        r.raise_for_status()
        self.size = int(r.headers['Content-Length'])
        self.pos = 0
        self.cache = {}
        self.bytes_fetched = 0
    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.pos
    def seek(self, off, whence=0):
        if whence == 0: self.pos = off
        elif whence == 1: self.pos += off
        else: self.pos = self.size + off
        return self.pos
    def _fetch(self, a, b):  # [a,b)
        for attempt in range(5):
            try:
                r = self.s.get(self.url, headers={'Range': f'bytes={a}-{b-1}'}, timeout=120)
                if r.status_code in (200, 206):
                    self.bytes_fetched += len(r.content)
                    return r.content
            except Exception as e:
                time.sleep(1 + attempt)
        raise IOError('fetch failed %s %d-%d' % (self.url, a, b))
    def readinto(self, buf):
        n = len(buf)
        if self.pos >= self.size: return 0
        end = min(self.pos + n, self.size)
        data = self._fetch(self.pos, end) if end - self.pos > 0 else b''
        buf[:len(data)] = data
        self.pos += len(data)
        return len(data)
    def read(self, n=-1):
        if n is None or n < 0: n = self.size - self.pos
        end = min(self.pos + n, self.size)
        if end <= self.pos: return b''
        data = self._fetch(self.pos, end)
        self.pos += len(data)
        return data
