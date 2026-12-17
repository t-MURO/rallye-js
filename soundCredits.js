const recordings = [
  [
    "Subaru_Impreza_STI_with_modified_exhaust_-_engine_and_exhaust_sound_(YouTube_7c4BSSRq3bo).opus",
    "Great Explorer",
    "1997 Impreza WRC · Impreza STI with modified exhaust (representative)",
    "by",
  ],
  [
    "Audi_Sport_Quattro_S1_(1985).ogg",
    "Edvvc",
    "Sport quattro S1 · 1985 Audi Sport Quattro S1 (same model)",
    "by-sa",
  ],
  [
    "Mitsubishi_Lancer_Evolution_VI_-_engine_and_exhaust_sound_(YouTube_p2UANOqploM).opus",
    "prone",
    "Lancer Evolution VI · Mitsubishi Lancer Evolution VI (same model)",
    "by",
  ],
  [
    "Subaru_WRX_STI_with_Tomei_exhaust_-_engine_and_exhaust_sound_(YouTube_t9X874j-g1E).opus",
    "Light Heart Media",
    "WRX STI · Subaru WRX STI with Tomei exhaust (representative)",
    "by",
  ],
  [
    "Alfa_Romeo_GTV6_-_engine_and_exhaust_sound_(YouTube_kX2PYswTWdg).opus",
    "Doppia Frizione",
    "Lancia Stratos HF · Alfa Romeo GTV6 (representative v6)",
    "by",
  ],
  [
    "Lancia_Delta_Integrale_-_engine_and_exhaust_sound_(YouTube_sZjyzjk3m9E).opus",
    "Lancia Thema Semiz",
    "Lancia 037 · Lancia Delta Integrale (representative four-cylinder with modeled blower)",
    "by",
  ],
  [
    "Renault_5_Maxi_Turbo_(1985).ogg",
    "Edvvc",
    "Peugeot 205 T16 Evo 2 · 1985 Renault 5 Maxi Turbo (representative mid-engine group b turbo)",
    "by-sa",
  ],
  ["Ford_RS200.ogg", "Edvvc", "Ford RS200 · Ford RS200 (same model)", "by-sa"],
  [
    "Lancia_Delta_-_engine_and_exhaust_sound_(YouTube_blG_Rw61e-g).opus",
    "Lancia Thema Semiz",
    "Lancia Delta S4 · Lancia Delta (representative four-cylinder with modeled twincharging)",
    "by",
  ],
  [
    "Lancia_Delta_Integrale_-_engine_and_exhaust_sound_(YouTube_0qq7MZ00ipI).opus",
    "Grzegorz Kalinecki",
    "Lancia Delta HF Integrale · Lancia Delta Integrale (same model family)",
    "by",
  ],
  [
    "Toyota_WRC_Celica_ST185_GT-Four_(1992).ogg",
    "Edvvc",
    "1993 Celica GT-Four · 1992 Toyota WRC Celica ST185 GT-Four (same generation, different season)",
    "by-sa",
  ],
  [
    "Ford_Sierra_RS_Cosworth_(tuned,_about_600_hp)_-_engine_and_exhaust_sound_(YouTube_7e3q50wwmNE).opus",
    "hggi.car",
    "Escort RS Cosworth · Ford Sierra RS Cosworth, tuned (representative cosworth turbo)",
    "by",
  ],
  [
    "Peugeot_406_Turbo_(turbocharged,_HKS_blow-off_valve)_-_engine_and_exhaust_sound_(YouTube_kx0Tvu4_K04).opus",
    "nick7100",
    "Peugeot 206 WRC · Peugeot 406 Turbo with HKS blow-off valve (representative peugeot turbo)",
    "by",
  ],
  [
    "Ford_Focus_RS_WRC_(2010).ogg",
    "Edvvc",
    "2002 Focus RS WRC · 2010 Ford Focus RS WRC (different generation)",
    "by-sa",
  ],
  [
    "Citroën_DS3_-_engine_and_exhaust_sound_(YouTube_YBz3iIgtiuw).opus",
    "Calvin MotorSport",
    "Citroën Xsara WRC · Citroën DS3 (representative citroën four-cylinder)",
    "by",
  ],
];
export const soundCredits =
  "<details><summary>Engine recordings &amp; licenses</summary>" +
  recordings
    .map(
      ([file, author, title, license]) =>
        `<p><a target="_blank" rel="noopener" href="https://commons.wikimedia.org/wiki/File:${file}">${title}</a> by ${author} · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/${license}/3.0/">CC ${license.toUpperCase()} 3.0</a></p>`,
    )
    .join("") +
  "<p>Recordings from Wikimedia Commons were excerpted, filtered, pitch-aligned and looped. Each adapted sample bank retains its listed license.</p>" +
  "<p>Collector pulses, blower sound, intake, gears and differential noise are modeled alongside recorded engine audio.</p></details>";

export const radioCredits = `<details><summary>Co-driver recordings &amp; licenses</summary>
<p><a target="_blank" rel="noopener" href="https://freesound.org/people/SentientMattress/sounds/833028/">Rally Co-Driver Pacenote Cues</a> by SentientMattress, 2025 · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Rally calls were trimmed, resampled, levelled and assembled into a separate phrase bank. The following word recordings cover additional instructions.</p>
<p>Numbers, “long” and “caution” © 2009 Bernadette Perrin-Riou and Mary Maury, WimsEdu. <a target="_blank" rel="noopener" href="https://fsi-languages.yojik.eu/audiocollections/audiocollections.html#eng-wims-mary">English words and numbers</a> · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by/3.0/us/">CC BY 3.0 US</a>.</p>
<p>Directions and hazards © 2004–2007 Dvortygirl (Betsy Megas), <a target="_blank" rel="noopener" href="https://fsi-languages.yojik.eu/audiocollections/audiocollections.html#eng-wcp-us">Wikimedia Commons pronunciation collection</a> packaged by Nicolas Vion. <a target="_blank" rel="noopener" href="https://commons.wikimedia.org/wiki/File:En-us-jump.ogg">“Jump”</a> by TreeMama. These recordings and the combined voice bank are distributed under <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. Excerpts were trimmed, time-compressed, filtered, levelled and combined for in-game calls.</p></details>`;
