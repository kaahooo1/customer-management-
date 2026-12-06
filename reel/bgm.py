# Gentle synthesized piano BGM (~31s), 70 BPM, soft arpeggios.
import numpy as np, wave, sys
SR = 44100
DUR = 31.0
bpm = 70
beat = 60 / bpm
out = np.zeros(int(SR * (DUR + 4)))

def midi(n): return 440 * 2 ** ((n - 69) / 12)

def note(t, n, vel=0.25, length=3.5):
    f = midi(n)
    N = int(SR * length)
    tt = np.arange(N) / SR
    env = np.exp(-tt * 1.6) * (1 - np.exp(-tt * 300))
    sig = np.zeros(N)
    for h, a in [(1, 1.0), (2, 0.45), (3, 0.18), (4, 0.09), (5, 0.04)]:
        sig += a * np.sin(2 * np.pi * f * h * tt * (1 + 0.0004 * h)) * np.exp(-tt * 0.8 * h)
    sig *= env * vel
    i = int(t * SR)
    out[i:i + N] += sig[:len(out) - i]

# Progression: Fmaj7 - G - Em7 - Am7 (C major), each 2 bars of 4 beats
chords = [
    (41, [53, 57, 60, 64]),  # Fmaj7
    (43, [55, 59, 62, 67]),  # G
    (40, [52, 55, 59, 62]),  # Em7
    (45, [57, 60, 64, 67]),  # Am7
]
t = 0.0
melody = [72, 71, 67, 69, 72, 74, 71, 76]
k = 0
while t < DUR:
    for bass, tones in chords:
        if t >= DUR: break
        note(t, bass, 0.22, 5)
        note(t, bass + 12, 0.10, 5)
        pattern = tones + tones[::-1][1:3]
        for i in range(8):  # 2 bars of eighth-note-ish arpeggio at half density
            note(t + i * beat * 0.5 * 2, pattern[i % len(pattern)], 0.11, 3)
        note(t + beat * 2, melody[k % len(melody)], 0.13, 4); k += 1
        t += beat * 8

# simple reverb: multi-tap feedback delay
y = out.copy()
for d, g in [(0.031, 0.35), (0.047, 0.3), (0.073, 0.25), (0.11, 0.2), (0.17, 0.15), (0.23, 0.12)]:
    s = int(d * SR)
    y[s:] += g * out[:-s]
y = y[: int(SR * DUR)]
# fades
fi, fo = int(SR * 1.0), int(SR * 2.5)
y[:fi] *= np.linspace(0, 1, fi)
y[-fo:] *= np.linspace(1, 0, fo)
y /= np.max(np.abs(y)) / 0.6
st = np.stack([y, np.roll(y, int(0.012 * SR))], 1)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((st * 32767).astype(np.int16).tobytes())
