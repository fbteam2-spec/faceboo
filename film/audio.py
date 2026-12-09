"""Aurae — score & sound design. Deterministic numpy synthesis locked to the film's cue sheet.
Output: audio_raw.wav (48 kHz stereo float). Mastered later with ffmpeg loudnorm (two-pass)."""
import numpy as np, wave, json, sys

SR = 48000
DUR = 10.0
N = int(SR * DUR) + SR * 4  # render tail for reverb, cut later
t = np.arange(N) / SR
rng = np.random.default_rng(20261209)

CUE = dict(cardA=0.0, bubbleUser=0.9, cardB=1.4, wave=2.2, cardC=2.6, typing=2.9, toggle1=3.6, reply=4.3,
           toggle2=4.9, lensIn=5.3, hero=6.6, recede=7.3, lensLand=8.3, title=8.35, tagline=8.7)

def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)
def smooth(x): x = np.clip(x, 0, 1); return 0.5 - 0.5 * np.cos(np.pi * x)
def env_ad(t0, a, d, shape=1.0):
    x = t - t0; e = np.zeros(N)
    m1 = (x >= 0) & (x < a); e[m1] = smooth(x[m1] / a)
    m2 = x >= a; e[m2] = np.exp(-(x[m2] - a) / d) ** shape
    return e

L = np.zeros(N); R = np.zeros(N)
send = np.zeros((2, N))  # reverb send

def add(sig, pan=0.0, gain=1.0, rev=0.3):
    global L, R
    gl, gr = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    L += sig * gl * gain; R += sig * gr * gain
    send[0] += sig * gl * gain * rev; send[1] += sig * gr * gain * rev

# ------------------------------------------------------------------ PAD (additive, detuned, moving low-pass)
chords = [  # (start, end, midi notes)
    (-1.0, 3.45, [38, 45, 54, 61, 64]),           # Dmaj9
    (3.25, 6.75, [35, 42, 50, 57, 61, 64]),       # Bm9 (add 11 colour)
    (6.55, 14.0, [31, 38, 47, 54, 57, 61, 66]),   # Gmaj9(#11)-ish lift at the hero
]
cut = 500 + 1300 * smooth(t / 6.0) + 2600 * smooth((t - 6.2) / 0.9) - 1200 * smooth((t - 8.0) / 2.0)
breath = 1 + 0.08 * np.sin(2 * np.pi * t / 4.0)  # slow breathing amplitude
# dynamics: hold back mid-section, inhale before the hero, bloom on it, settle for the title
dyn = 0.85 - 0.30 * smooth((t - 5.6) / 0.85) * (1 - smooth((t - 6.55) / 0.12)) + 0.40 * smooth((t - 6.55) / 0.25) * np.exp(-np.maximum(t - 6.8, 0) / 1.6)
breath = breath * dyn
for (s, e, notes) in chords:
    ce = smooth((t - s) / 0.9) * (1 - smooth((t - e) / 0.9))
    if s < 0: ce = 1 - smooth((t - e) / 0.9)
    for ni, m in enumerate(notes):
        f0 = mtof(m)
        for v, det in enumerate([-7, 0, 6.5]):
            f = f0 * 2 ** (det / 1200)
            pan = (-0.6, 0.0, 0.6)[v] * (0.4 + 0.6 * (ni / len(notes)))
            sig = np.zeros(N); ph0 = rng.uniform(0, 2 * np.pi, 32)
            for h in range(1, 24):
                fh = f * h
                if fh > 9000: break
                amp = (1.0 / h) / np.sqrt(1 + (fh / cut) ** 4)
                sig += amp * np.sin(2 * np.pi * fh * t + ph0[h] + 0.3 * np.sin(2 * np.pi * 0.13 * t + v))
            lvl = 0.05 if m < 45 else 0.035
            add(sig * ce * breath * lvl, pan=pan, rev=0.55)
# pad fade-in (hook: present from frame 0, blooming)
fade_in = 0.35 + 0.65 * smooth(t / 1.4)
L *= fade_in; R *= fade_in; send *= fade_in

# ------------------------------------------------------------------ SHIMMER (octave-up sine choir, grows into hero)
shim_notes = [74, 78, 81, 85, 88]
for i, m in enumerate(shim_notes):
    f = mtof(m) * (1 + 0.0008 * (i - 2))
    trem = 0.6 + 0.4 * np.sin(2 * np.pi * (0.27 + 0.05 * i) * t + i)
    lvl = 0.004 + 0.012 * smooth((t - 5.0) / 1.6) - 0.006 * smooth((t - 8.6) / 1.2)
    add(np.sin(2 * np.pi * f * t + i) * trem * lvl, pan=np.sin(i * 1.7) * 0.8, rev=1.0)

# ------------------------------------------------------------------ SPARKLES (glassy grains, pentatonic, denser toward hero)
pent = [86, 88, 90, 93, 95, 98, 100, 102]
grains = []
tt = 0.15
while tt < 9.7:
    dens = 1.2 + 5.0 * np.exp(-((tt - CUE['hero']) / 1.1) ** 2) + 1.5 * (tt > 8.3)
    grains.append(tt); tt += rng.exponential(1 / dens)
for g in grains:
    f = mtof(pent[rng.integers(len(pent))])
    e = env_ad(g, 0.004, 0.35)
    sig = (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 2.76 * t)) * e
    add(sig * 0.010 * rng.uniform(0.5, 1.0), pan=rng.uniform(-0.9, 0.9), rev=1.0)

# ------------------------------------------------------------------ helpers: filtered noise via FFT
def bandnoise(lo, hi, seed):
    r = np.random.default_rng(seed); x = r.standard_normal(N)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(N, 1 / SR)
    X *= np.exp(-0.5 * (np.log(np.maximum(f, 1) / np.sqrt(lo * hi)) / (np.log(hi / lo) / 2)) ** 2)
    y = np.fft.irfft(X, N); return y / np.std(y)

# card entrances: soft airy swells
for k, s in [('cardA', -0.2), ('cardB', 1.4), ('cardC', 2.6)]:
    e = smooth((t - s) / 0.7) * np.exp(-np.maximum(t - s - 0.7, 0) / 0.5) * (t > s)
    nz = bandnoise(1500, 6000, int(s * 100) + 70)
    add(nz * e * 0.006, pan={'cardA': -0.4, 'cardB': 0.5, 'cardC': 0.45}[k], rev=0.8)

# ------------------------------------------------------------------ UI ticks (very subtle)
def tick(t0, f=2900, gain=0.05, pan=0.0):
    e = env_ad(t0, 0.0015, 0.018)
    s = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * f * 1.5 * t)
    nz = rng.standard_normal(N) * env_ad(t0, 0.0005, 0.002)
    add((s * e + 0.3 * nz) * gain, pan=pan, rev=0.25)
tick(CUE['bubbleUser'], 3100, 0.045, 0.2)
tick(CUE['wave'], 2400, 0.03, 0.45)
tick(CUE['toggle1'], 2700, 0.05, 0.4); tick(CUE['toggle1'] + 0.42, 3300, 0.025, 0.4)
tick(CUE['reply'], 3000, 0.045, -0.25)
tick(CUE['toggle2'], 2750, 0.05, 0.4); tick(CUE['toggle2'] + 0.42, 3350, 0.025, 0.4)

# ------------------------------------------------------------------ RISER into the hero (lens glide)
H = CUE['hero']
bands = [(300, 900), (900, 2500), (2500, 7000), (6000, 14000)]
rise = smooth((t - CUE['lensIn']) / (H - CUE['lensIn']))
for bi, (lo, hi) in enumerate(bands):
    nz = bandnoise(lo, hi, 100 + bi)
    centre = bi / (len(bands) - 1)
    w = np.exp(-((rise - centre) / 0.35) ** 2) * (t > CUE['lensIn'] - 0.2) * np.exp(-np.maximum(t - H, 0) / 0.6)
    pan = np.sin(2 * np.pi * (t - CUE['lensIn']) / 6.0) * -0.6  # follows lens travel right→left
    add(nz * w * rise * 0.016, pan=0, rev=0.6)

# ------------------------------------------------------------------ HERO bloom: sub + glass bell chord
sub = np.sin(2 * np.pi * mtof(31) * t) * env_ad(H, 0.25, 1.8) * 0.16
add(sub, rev=0.1)
def bell(t0, m, gain, pan=0.0, dec=2.2):
    f = mtof(m); e = env_ad(t0, 0.003, dec)
    mod = np.sin(2 * np.pi * f * 3.5 * t) * 1.2 * env_ad(t0, 0.002, dec * 0.35)
    add(np.sin(2 * np.pi * f * t + mod) * e * gain, pan=pan, rev=0.9)
for i, m in enumerate([79, 86, 90, 93]):
    bell(H + i * 0.045, m, 0.035, pan=(-0.5, 0.3, -0.2, 0.5)[i], dec=2.6)

# ------------------------------------------------------------------ LAND + TITLE
land = CUE['lensLand']
add(np.sin(2 * np.pi * 58 * t) * env_ad(land, 0.04, 0.35) * 0.10, rev=0.15)
bell(CUE['title'], 86, 0.045, -0.1, 3.0); bell(CUE['title'] + 0.06, 93, 0.03, 0.15, 3.0)
bell(CUE['tagline'] + 0.1, 98, 0.014, 0.3, 2.5)

# ------------------------------------------------------------------ REVERB (FFT convolution, decorrelated stereo IR)
irn = int(SR * 3.4); ti = np.arange(irn) / SR
ir = []
for s in (1, 2):
    r = np.random.default_rng(900 + s); n = r.standard_normal(irn)
    # darken the tail: crude spectral tilt by cumulative smoothing
    n = np.convolve(n, np.ones(6) / 6, 'same')
    ir.append(n * np.exp(-ti / 0.85) * (1 - np.exp(-ti / 0.02)))
def fconv(x, h):
    n = len(x) + len(h); nfft = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, nfft) * np.fft.rfft(h, nfft), nfft)[:len(x)]
wetL = fconv(send[0], ir[0]); wetR = fconv(send[1], ir[1])
wl = np.std(wetL) + 1e-9
dry_rms = np.std(L) + 1e-9
k = 0.9 * dry_rms / wl
L = L + wetL * k; R = R + wetR * k

# ------------------------------------------------------------------ cut to exactly 10 s, gentle tail fade, soft limit
n10 = int(SR * DUR)
L, R = L[:n10], R[:n10]
fade = 1 - smooth((np.arange(n10) / SR - 9.45) / 0.55)
L *= fade; R *= fade
# DC/rumble: one-pole high-pass ~25 Hz
def hp(x, fc=25):
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); px = 0; py = 0
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= 1 / np.sqrt(1 + (fc / np.maximum(f, 0.1)) ** 4)
    return np.fft.irfft(X, len(x))
L, R = hp(L), hp(R)
st = np.stack([L, R], 1)
st /= np.max(np.abs(st)) / 0.7
st = np.tanh(st * 1.1) / np.tanh(1.1) * 0.7
pcm = (np.clip(st, -1, 1) * 32767).astype(np.int16)
with wave.open(sys.argv[1] if len(sys.argv) > 1 else 'audio_raw.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok', len(pcm) / SR, 'grains', len(grains))
