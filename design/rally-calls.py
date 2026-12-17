"""Trim the CC BY 4.0 recording credited in sounds/CODRIVER.md with ffmpeg.
Pass the original performance as argv[1]. No speech generation is involved.
"""

from pathlib import Path
import json
import subprocess
import sys
import wave

import numpy as np

rate = 24000
out = Path(__file__).resolve().parents[1] / "sounds"
raw = subprocess.check_output(
    [
        "ffmpeg",
        "-loglevel",
        "error",
        "-i",
        sys.argv[1],
        "-ac",
        "1",
        "-ar",
        str(rate),
        "-f",
        "f32le",
        "-",
    ]
)
audio = np.frombuffer(raw, dtype="<f4").astype(float)
# Times are in seconds. Use each continuous performance including its link
# word so that the stress of "into four left" is preserved.
bounds = {
    "left 1": (11.20, 11.75),
    "into left 1": (12.82, 13.54),
    "right 1": (16.72, 17.22),
    "into right 1": (18.29, 19.06),
    "left 2": (22.17, 22.67),
    "into left 2": (23.57, 24.33),
    "right 2": (27.32, 27.83),
    "into right 2": (28.86, 29.64),
    "left 3": (33.01, 33.64),
    "into left 3": (34.45, 35.28),
    "right 3": (38.10, 38.75),
    "into right 3": (39.69, 40.50),
    "left 4": (43.58, 44.15),
    "into left 4": (45.08, 45.90),
    "right 4": (49.07, 49.68),
    "into right 4": (50.48, 51.30),
    "left 5": (54.55, 55.20),
    "into left 5": (56.01, 56.85),
    "right 5": (60.62, 61.27),
    "into right 5": (62.12, 62.95),
    "crest": (77.56, 78.02),
    "into crest": (79.43, 80.10),
    "jump": (87.08, 87.41),
    "into jump": (88.29, 88.92),
    "caution": (97.85, 98.30),
    "don't cut": (103.05, 103.67),
    "50": (107.45, 107.87),
    "80": (110.56, 110.93),
    "100": (112.41, 112.94),
    "150": (117.74, 118.31),
    "200": (123.44, 124),
    "hairpin left": (149.60, 150.30),
    "into hairpin left": (151.25, 152.26),
    "hairpin right": (158.23, 158.96),
    "into hairpin right": (159.99, 160.93),
    "to finish": (177.19, 177.67),
    "tightens": (68.97, 69.52),
    # The countdown supplies the exit grade after "tightens".
    "5": (0.23, 0.73),
    "4": (1.19, 1.67),
    "3": (2.23, 2.75),
    "2": (3.38, 3.81),
    "1": (4.42, 4.78),
}
# Mid-take edits use exact boundaries without the usual silence padding.
# Take "six" from "sixty", the directions from the grade-five takes,
# and the link from "into one left". All are the same performer.
excerpts = {
    "6": (108.45, 108.823),
    "left": (54.855, 55.26),
    "right": (60.941, 61.33),
    "into": (12.78, 13.052),
}
sheet = {}
with wave.open(str(out / "rally-calls.wav"), "wb") as bank:
    bank.setparams((1, 2, rate, 0, "NONE", "NONE"))
    padded = {key: (a - 0.04, b + 0.06) for key, (a, b) in bounds.items()}
    for phrase, (start, end) in (padded | excerpts).items():
        clip = audio[round(rate * start) : round(rate * end)].copy()
        clip -= clip.mean()
        clip = 0.81 * np.tanh(0.33 * clip / np.std(clip))
        clip[:120] *= np.linspace(0, 1, 120)
        clip[-192:] *= np.linspace(1, 0, 192)
        sheet[phrase] = [bank.tell(), len(clip)]
        bank.writeframes(np.rint(32767 * clip).astype("<i2").tobytes())
        bank.writeframes(bytes(480))
(out / "rally-calls.json").write_text(json.dumps(sheet, indent=2) + "\n")
