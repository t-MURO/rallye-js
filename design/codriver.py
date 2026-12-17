"""Rebuild the intercom bank. See sounds/CODRIVER.md for sources and licenses."""
import json
from pathlib import Path
import re
import subprocess
import sys
import wave

import numpy as np
from scipy import signal
from scipy.ndimage import uniform_filter1d

source = Path(sys.argv[1])
out = Path(__file__).resolve().parents[1] / "sounds"
rate = 24000


def archive(name):
    folder = source / name / "flac"
    tags = (folder / "index.tags.txt").read_text()
    return {text: folder / filename for filename, text in
            re.findall(r"\[([^\]]+\.flac)\][^\[]*?SWAC_TEXT=([^\n]+)", tags)}


words = archive("words")
numbers = archive("nums")
spoken = archive("wcp")
entries = {str(n): numbers[str(n)] for n in (1, 2, 3, 4, 5, 6, 30, 50, 80, 100, 150, 200)}
entries.update({w: spoken[w] for w in
                "left right hairpin into rock don't cut water bridge village to finish".split()})
entries.update({
    "ice": spoken["ice cream"], "crossing": spoken["railroad"],
    "tunnel": spoken["dark"], "crest": spoken["top"],
    "tightens": spoken["tight"], "long": words["long"],
    "caution": words["caution"], "jump": source / "En-us-jump.ogg"
})


def convert(args, data=None):
    raw = subprocess.check_output(["ffmpeg", "-loglevel", "error", *args,
                                   "-ar", str(rate), "-ac", "1", "-f", "f32le", "-"], input=data)
    return np.frombuffer(raw, dtype="<f4").astype(float)


def crop(x):
    rms = np.sqrt(np.maximum(0, uniform_filter1d(x * x, size=144)))
    peaks, = np.where(rms > rms.max() * .056)
    return x[max(0, peaks[0] - 580):peaks[-1] + 800]


def intercom(word, path):
    x = convert(["-i", str(path)])
    if word == "ice":
        x = x[:int(.379 * rate)]
    if word == "jump":
        x = x[:int(.77 * rate)]
    x = crop(x - np.mean(x))
    # Preserve consonants on very short words. Use time stretching to keep
    # numbers short enough for closely-spaced bends without raising pitch.
    target = .46 if word in ("100", "150", "200", "hairpin", "crossing", "tunnel") else .30
    tempo = np.clip(len(x) / rate / target, 1, 1.88)
    x = convert(["-ar", str(rate), "-ac", "1", "-f", "f32le", "-i", "-",
                 "-af", f"atempo={tempo}"], x.astype("<f4").tobytes())
    x = crop(x)
    band = signal.butter(3, [195, 5750], btype="bandpass", fs=rate, output="sos")
    x = signal.sosfilt(band, x)
    envelope = np.sqrt(np.maximum(0, uniform_filter1d(x * x, size=480)))
    x /= max(.0001, np.sqrt(np.mean(x*x)))
    x /= (envelope / envelope.max() + .10) ** .34
    x = .76 * np.tanh(.28 * x)
    x[:120] *= np.linspace(0, 1, 120)
    x[-192:] *= np.linspace(1, 0, 192)
    return x


cues = {}
with wave.open(str(out / "codriver.wav"), "wb") as file:
    file.setparams((1, 2, rate, 0, "NONE", "NONE"))
    for word, path in entries.items():
        clip = intercom(word, path)
        cues[word] = [file.tell(), len(clip)]
        print(word, path.name, round(len(clip)/rate, 3), round(np.sqrt(np.mean(clip**2)), 3))
        file.writeframes(np.rint(32767 * clip).astype("<i2").tobytes())
        file.writeframes(bytes(480))
(out / "calls.json").write_text(json.dumps(cues, indent=2) + "\n")
