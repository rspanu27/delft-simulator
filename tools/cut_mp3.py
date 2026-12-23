#!/usr/bin/env python3
"""Cut an MP3 without decoding it: keeps whole frames inside the given ranges of seconds, drops tags.

  python tools/cut_mp3.py in.mp3 out.mp3 1.3-3.4 6.6-8.5
"""
import sys

RATES = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320]
HZ = [44100, 48000, 32000]


def frames(b):
    i = 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9]) if b[:3] == b'ID3' else 0
    while i + 4 <= len(b):
        if b[i] != 0xFF or b[i + 1] & 0xFE != 0xFA: i += 1; continue  # MPEG 1 layer III only
        rate, hz = b[i + 2] >> 4, b[i + 2] >> 2 & 3
        if rate in (0, 15) or hz == 3: i += 1; continue
        n = 144000 * RATES[rate] // HZ[hz] + (b[i + 2] >> 1 & 1)
        yield b[i:i + n], 1152 / HZ[hz]
        i += n


src, dst, *ranges = sys.argv[1:]
want = [tuple(map(float, r.split('-'))) for r in ranges]
t, out = 0, []
for f, d in frames(open(src, 'rb').read()):
    if b'Xing' not in f[:64] and b'Info' not in f[:64]:
        if any(a - 0.08 <= t < z for a, z in want): out.append(f)
        t += d
open(dst, 'wb').write(b''.join(out))
print(dst, round(t, 2), 's ->', len(out) * d.__round__(5), 's', sum(map(len, out)), 'bytes')
