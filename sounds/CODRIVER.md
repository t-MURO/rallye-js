# Recorded co-driver

The adapted mono bank `codriver.wav` and cue sheet `calls.json` are distributed under [Creative Commons Attribution-ShareAlike 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/). The recordings are excerpts of individual spoken words, edited and combined for the game. The speakers have no affiliation with the project.

## Recordings

- English words and numerals © 2009 Bernadette Perrin-Riou and Mary Maury, Association WimsEdu. Collection authors Bernadette Perrin-Riou, Csilla Ducrocq and Mary Maury. Spoken by Mary Maury. [Words](https://fsi-languages.yojik.eu/audiocollections/detailled/eng-wims-mary/readme.txt) and [numerals](https://fsi-languages.yojik.eu/audiocollections/detailled/eng-wims-mary-num/readme.txt) are used under [CC BY 3.0 US](https://creativecommons.org/licenses/by/3.0/us/).
- [Wikimedia Commons pronunciation collection](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html#eng-wcp-us) © 2004–2007 Dvortygirl (Betsy Megas). SWAC package © 2007 Nicolas Vion. The [archive](https://fsi-languages.yojik.eu/audiocollections/detailled/eng-wcp-us/readme.txt) lists CC BY 2.0 and the metadata lists ShareAlike. The adapted bank uses [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), also listed on [Commons](https://commons.wikimedia.org/wiki/File:En-us-right.ogg).
- [En-us-jump.ogg](https://commons.wikimedia.org/wiki/File:En-us-jump.ogg) © 2007 TreeMama, recorded as Neskaya, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).

The display identifies the hazard. The intercom uses “top” for a crest, “railroad” for a crossing, “dark” for a tunnel and “tight” before the new corner grade. “Ice” is excerpted from “ice cream”. Other words follow the display text.

## Reproducing the sound bank

Download the FLAC archives from [the SWAC mirror](https://fsi-languages.yojik.eu/audiocollections/audiocollections.html) and extract them into a temporary source directory with the following layout.

| Source | Folder or file |
| --- | --- |
| eng-wims-mary | words/flac |
| eng-wims-mary-num | nums/flac |
| eng-wcp-us | wcp/flac |
| Wikimedia Commons jump | En-us-jump.ogg |

Keep each index.tags.txt with its recordings. With Python 3, NumPy, SciPy and FFmpeg installed, run `python design/codriver.py /path/to/source` from the repository root. This trims silence and unrelated sounds, shortens long takes, band-limits the signal, applies compression and edge fades, and joins the clips at 24 kHz. The script prints each cue and source name. File lengths may vary across FFmpeg versions, so always regenerate both files together.

## Source manifest

| Cue | Source file |
| --- | --- |
| 1 | `eng-83dcefb7.flac` |
| 2 | `eng-1ad5be0d.flac` |
| 3 | `eng-6dd28e9b.flac` |
| 4 | `eng-f3b61b38.flac` |
| 5 | `eng-84b12bae.flac` |
| 6 | `eng-1db87a14.flac` |
| 30 | `eng-936b4763.flac` |
| 50 | `eng-c531e0e5.flac` |
| 80 | `eng-709f9ea8.flac` |
| 100 | `eng-237750ea.flac` |
| 150 | `eng-5e00a4af.flac` |
| 200 | `eng-2131eeb3.flac` |
| left | `En-us-left.flac` |
| right | `En-us-right.flac` |
| hairpin | `En-us-hairpin.flac` |
| into | `En-us-into.flac` |
| rock | `En-us-rock.flac` |
| don't | `En-us-don_t.flac` |
| cut | `En-us-cut.flac` |
| water | `En-us-water.flac` |
| bridge | `En-us-bridge.flac` |
| village | `En-us-village.flac` |
| to | `En-us-to.flac` |
| finish | `En-us-finish.flac` |
| ice | `En-us-ice_cream.flac` |
| crossing | `En-us-railroad.flac` |
| tunnel | `En-us-dark.flac` |
| crest | `En-us-top.flac` |
| tightens | `En-us-tight.flac` |
| long | `eng-3b97a968.flac` |
| caution | `eng-3e9cc615.flac` |
| jump | `En-us-jump.ogg` |
