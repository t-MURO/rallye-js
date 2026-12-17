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
  "<p>Recordings from Wikimedia Commons were excerpted, filtered, pitch-aligned and looped. Each adapted sample bank retains its listed license. Subaru samples represent similar exhaust setups.</p></details>";
