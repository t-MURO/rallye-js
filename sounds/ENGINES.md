# Rallye JS engine recordings

Five sections from each recording were high-pass and low-pass filtered, pitch tracked, resampled, aligned, crossfaded and levelled. Each mono WAV contains five loops of 60 four-stroke cycles. The adapted WAVs retain the respective Creative Commons licenses below. Each link opens the original attribution and source information on Wikimedia Commons. A model match does not establish a specific chassis, individual driver or rally tune.

| File | Car in the game | Recording | Match | Author | License |
| --- | --- | --- | --- | --- | --- |
| `impreza.wav` | 1997 Impreza WRC | [Impreza STI with modified exhaust](https://commons.wikimedia.org/wiki/File:Subaru_Impreza_STI_with_modified_exhaust_-_engine_and_exhaust_sound_(YouTube_7c4BSSRq3bo).opus) | Representative | Great Explorer | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `quattro.wav` | Sport quattro S1 | [1985 Audi Sport Quattro S1](https://commons.wikimedia.org/wiki/File:Audi_Sport_Quattro_S1_(1985).ogg) | Same model | Edvvc | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| `evo.wav` | Lancer Evolution VI | [Mitsubishi Lancer Evolution VI](https://commons.wikimedia.org/wiki/File:Mitsubishi_Lancer_Evolution_VI_-_engine_and_exhaust_sound_(YouTube_p2UANOqploM).opus) | Same model | prone | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `wrx.wav` | WRX STI | [Subaru WRX STI with Tomei exhaust](https://commons.wikimedia.org/wiki/File:Subaru_WRX_STI_with_Tomei_exhaust_-_engine_and_exhaust_sound_(YouTube_t9X874j-g1E).opus) | Representative | Light Heart Media | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `stratos.wav` | Lancia Stratos HF | [Alfa Romeo GTV6](https://commons.wikimedia.org/wiki/File:Alfa_Romeo_GTV6_-_engine_and_exhaust_sound_(YouTube_kX2PYswTWdg).opus) | Representative V6 | Doppia Frizione | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `037.wav` | Lancia 037 | [Lancia Delta Integrale](https://commons.wikimedia.org/wiki/File:Lancia_Delta_Integrale_-_engine_and_exhaust_sound_(YouTube_sZjyzjk3m9E).opus) | Representative four-cylinder with modeled blower | Lancia Thema Semiz | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `205.wav` | Peugeot 205 T16 Evo 2 | [1985 Renault 5 Maxi Turbo](https://commons.wikimedia.org/wiki/File:Renault_5_Maxi_Turbo_(1985).ogg) | Representative mid-engine Group B turbo | Edvvc | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| `rs200.wav` | Ford RS200 | [Ford RS200](https://commons.wikimedia.org/wiki/File:Ford_RS200.ogg) | Same model | Edvvc | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| `s4.wav` | Lancia Delta S4 | [Lancia Delta](https://commons.wikimedia.org/wiki/File:Lancia_Delta_-_engine_and_exhaust_sound_(YouTube_blG_Rw61e-g).opus) | Representative four-cylinder with modeled twincharging | Lancia Thema Semiz | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `integrale.wav` | Lancia Delta HF Integrale | [Lancia Delta Integrale](https://commons.wikimedia.org/wiki/File:Lancia_Delta_Integrale_-_engine_and_exhaust_sound_(YouTube_0qq7MZ00ipI).opus) | Same model family | Grzegorz Kalinecki | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `celica.wav` | 1993 Celica GT-Four | [1992 Toyota WRC Celica ST185 GT-Four](https://commons.wikimedia.org/wiki/File:Toyota_WRC_Celica_ST185_GT-Four_(1992).ogg) | Same generation, different season | Edvvc | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| `escort.wav` | Escort RS Cosworth | [Ford Sierra RS Cosworth, tuned](https://commons.wikimedia.org/wiki/File:Ford_Sierra_RS_Cosworth_(tuned,_about_600_hp)_-_engine_and_exhaust_sound_(YouTube_7e3q50wwmNE).opus) | Representative Cosworth turbo | hggi.car | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `206.wav` | Peugeot 206 WRC | [Peugeot 406 Turbo with HKS blow-off valve](https://commons.wikimedia.org/wiki/File:Peugeot_406_Turbo_(turbocharged,_HKS_blow-off_valve)_-_engine_and_exhaust_sound_(YouTube_kx0Tvu4_K04).opus) | Representative Peugeot turbo | nick7100 | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |
| `focus.wav` | 2002 Focus RS WRC | [2010 Ford Focus RS WRC](https://commons.wikimedia.org/wiki/File:Ford_Focus_RS_WRC_(2010).ogg) | Different generation | Edvvc | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| `xsara.wav` | Citroën Xsara WRC | [Citroën DS3](https://commons.wikimedia.org/wiki/File:Citroën_DS3_-_engine_and_exhaust_sound_(YouTube_YBz3iIgtiuw).opus) | Representative Citroën four-cylinder | Calvin MotorSport | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) |

## How the mix works

The recorded exhaust follows the simulated crankshaft. Individual collector pulses and a blower harmonic add detail to the historic cars. Intake pulses use the number of cylinders, including the five-cylinder Quattro. The gearbox responds to road speed, selected ratio and final drive. Tire slip, lock setting, suspension movement and the loose material under each wheel affect differential whine, interior rattles and stone strikes. Reflections use four stereo delays, crossfaded for woodland, villages and tunnels. These layers are creative interpretations. The intercom stays dry.

## Rebuilding the eleven new banks

Use the sources from the eleven rows starting with the Stratos. In order, number the recordings 4 through 14. Convert each source to mono signed 16-bit PCM at 24 kHz with ffmpeg, for example `ffmpeg -i recording.opus -ar 24000 -ac 1 4.wav`. Run `python3 design/rally-engines.py /path/to/converted-files` with NumPy and SciPy installed. The original four banks are unchanged.

Run `npm run audio` for offline renders of the interior and exterior of each car, and `npm run radio` after rebuilding the standalone HTML to check the voice and engine mix together.
