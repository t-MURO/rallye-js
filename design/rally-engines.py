"""Rebuild the eleven historic banks from the sources in sounds/ENGINES.md.

The input directory contains 24 kHz mono signed PCM16 WAV files named
4.wav .. 14.wav in garage order. Requires NumPy and SciPy.
"""

from pathlib import Path
import sys
import numpy as np
from scipy import signal
from scipy.io import wavfile

source = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / "sounds"
# Recording index (for local source files), car ID, number of cylinders,
# five measurements of (time in seconds, reference frequency, harmonic order).
banks = [
    (
        4,
        "stratos",
        6,
        [(2.1, 58, 6), (66, 134, 6), (4, 172, 6), (8.2, 227, 6), (79, 250, 6)],
    ),
    (5, "037", 4, [(25, 62, 4), (30, 80, 4), (62, 87, 4), (89, 100, 4), (11, 108, 4)]),
    (
        6,
        "205",
        4,
        [(3.5, 77, 4), (5.1, 108, 4), (6.1, 285, 8), (7, 328, 8), (8.6, 193, 4)],
    ),
    (
        7,
        "rs200",
        4,
        [(3.8, 126, 4), (7.8, 159, 4), (9.5, 208, 4), (8.7, 215, 4), (5.7, 230, 4)],
    ),
    (
        8,
        "s4",
        4,
        [(1, 130, 4), (2.5, 152, 4), (3.1, 170, 4), (4.2, 224, 4), (5.3, 229, 4)],
    ),
    (
        9,
        "integrale",
        4,
        [(12, 52, 4), (65, 117, 4), (41, 141, 4), (9.5, 172, 4), (58, 177, 4)],
    ),
    (
        10,
        "celica",
        4,
        [(3, 79, 4), (6.15, 141, 4), (4.55, 158, 4), (8.05, 177, 4), (7.1, 187, 4)],
    ),
    (
        11,
        "escort",
        4,
        [(4, 121, 4), (26, 144, 4), (34, 156, 4), (11, 181, 4), (8, 197, 4)],
    ),
    (
        12,
        "206",
        4,
        [(32, 108, 4), (8, 174, 4), (41, 204, 4), (64.5, 218, 4), (9.1, 220, 4)],
    ),
    (
        13,
        "focus",
        4,
        [(1, 93, 4), (2.6, 143, 4), (5.8, 168, 4), (8.24, 191, 4), (8.65, 214, 4)],
    ),
    (
        14,
        "xsara",
        4,
        [(4, 100, 4), (6, 158, 4), (49, 179, 4), (71, 199, 4), (16, 207, 4)],
    ),
]


def filt(samples, cutoff, kind):
    sos = signal.butter(3, cutoff, kind, fs=sr, output="sos")
    return signal.sosfiltfilt(sos, samples)


def align(samples, t, hz, order, cylinders):
    center = round(sr * t)
    x = samples[center - sr * 2 : center + sr * 2]
    x = filt(filt(x, 47, "high"), 7900, "low")
    times = np.arange(-1.6, 1.61, 0.01)
    freq = []
    # Track the chosen harmonic through the pitch sweep and Doppler shift.
    lo, hi = int(hz * 0.82), int(hz * 1.18)
    prior = np.exp(-0.5 * ((np.arange(lo, hi) - hz) / (0.092 * hz)) ** 2)
    for u in times:
        j = int((u + 2) * sr)
        spec = np.abs(np.fft.rfft(x[j - 1440 : j + 1440] * np.hanning(2880), sr))
        freq.append(lo + np.argmax(spec[lo:hi] * prior))
    tm = np.arange(len(x)) / sr - 2
    freq = np.interp(tm, times, signal.savgol_filter(freq, 11, 2))
    phase = np.cumsum(freq / sr)
    residual = x * np.exp(-2j * np.pi * phase)
    error = filt(residual.real, 7, "low") + 1j * filt(residual.imag, 7, "low")
    phase = (phase + np.unwrap(np.angle(error)) / 2 / np.pi) / order
    phase -= phase[sr * 2]
    cycles = 12 if hz / order < 17 else 20
    # Resample aligned cycles, with a four-cycle Hann crossfade at the seam.
    grid = np.arange((cycles + 4) * 512) / 512 - cycles / 2 - 2
    y = np.interp(grid, phase, x)
    w = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, 2048))
    y[:2048] = y[:2048] * w + y[-2048:] * (1 - w)
    y = np.tile(y[:-2048], 60 // cycles)
    theta = np.angle(np.fft.rfft(y)[60 * cylinders])
    y = np.roll(y, round(theta * 512 / (2 * np.pi * cylinders)))
    y -= y.mean()
    return np.tanh(0.28 * y / np.std(y))


for index, name, cylinders, clips in banks:
    sr, samples = wavfile.read(source / f"{index}.wav")
    assert sr == 24000 and samples.ndim == 1
    samples = np.pad(samples.astype(float) / 32768, sr * 2, mode="reflect")
    layers = [align(samples, t + 2, hz, order, cylinders) for t, hz, order in clips]
    wavfile.write(
        out / (name + ".wav"), 24000, np.int16(np.concatenate(layers) * 32760)
    )
