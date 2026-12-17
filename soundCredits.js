const recordings = [
  [
    "Subaru_Impreza_STI_with_modified_exhaust_-_engine_and_exhaust_sound_(YouTube_7c4BSSRq3bo).opus",
    "Great Explorer",
    "Subaru Impreza STI · modified exhaust",
    "by",
  ],
  [
    "Audi_Sport_Quattro_S1_(1985).ogg",
    "Edvvc",
    "1985 Audi Sport Quattro S1",
    "by-sa",
  ],
  [
    "Mitsubishi_Lancer_Evolution_VI_-_engine_and_exhaust_sound_(YouTube_p2UANOqploM).opus",
    "prone",
    "Mitsubishi Lancer Evolution VI",
    "by",
  ],
  [
    "Subaru_WRX_STI_with_Tomei_exhaust_-_engine_and_exhaust_sound_(YouTube_t9X874j-g1E).opus",
    "Light Heart Media",
    "Subaru WRX STI · Tomei exhaust",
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
  "<p>Recordings from Wikimedia Commons were excerpted, filtered, pitch-aligned and looped. Each adapted sample bank retains its listed license. Subaru samples represent similar exhaust setups.</p>" +
  "<p>The eleven additional cars use synthesized firing pulses, exhaust harmonics and induction sounds.</p></details>";

export const radioCredits = `<details><summary>Co-driver recordings &amp; licenses</summary>
<p>Numbers, “long” and “caution” © 2009 Bernadette Perrin-Riou and Mary Maury, WimsEdu. <a target="_blank" rel="noopener" href="https://fsi-languages.yojik.eu/audiocollections/audiocollections.html#eng-wims-mary">English words and numbers</a> · <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by/3.0/us/">CC BY 3.0 US</a>.</p>
<p>Directions and hazards © 2004–2007 Dvortygirl (Betsy Megas), <a target="_blank" rel="noopener" href="https://fsi-languages.yojik.eu/audiocollections/audiocollections.html#eng-wcp-us">Wikimedia Commons pronunciation collection</a> packaged by Nicolas Vion. <a target="_blank" rel="noopener" href="https://commons.wikimedia.org/wiki/File:En-us-jump.ogg">“Jump”</a> by TreeMama. These recordings and the combined voice bank are distributed under <a target="_blank" rel="noopener" href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. Excerpts were trimmed, time-compressed, filtered, levelled and combined for in-game calls.</p></details>`;
