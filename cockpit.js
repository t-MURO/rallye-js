export const cockpit = `<svg id="cabin" viewBox="0 0 1200 700" preserveAspectRatio="none">
<defs>
<linearGradient id="dash" x2="0" y2="1"><stop stop-color="#404651"/><stop offset="0.35" stop-color="#161b22"/><stop offset="1" stop-color="#06080d"/></linearGradient>
<linearGradient id="rim" x2="0" y2="1"><stop stop-color="#35393d"/><stop offset=".5" stop-color="#151517"/><stop offset="1" stop-color="#08090c"/></linearGradient>
</defs>
<path d="M0 0H1200V48Q600 10 0 48Z" fill="#141820"/>
<path d="M0 0H65L4 460 180 560H0ZM1200 0H1135L1195 460 1040 560H1200Z" fill="#1a1b22"/>
<path d="M0 540L80 486 Q600 450 1120 486L1200 540" id="hood"/>
<path d="M0 503Q600 450 1200 503V700H0Z" fill="url(#dash)"/>
<path d="M0 555H1200M800 575H1170M800 588H1170" stroke="#424751" stroke-width="4"/>
<path d="M230 700L270 545Q280 499 333 499H595Q646 499 655 545L696 700" fill="#080b11" stroke="#343940" stroke-width="8"/>
<rect x="370" y="546" width="180" height="90" rx="8" fill="#1b3435" stroke="#2b3038" stroke-width="5"/>
<text id="digital" x="460" y="606" text-anchor="middle" fill="#adffdf" font-family="monospace" font-size="54">0</text>
<g id="wheel">
<circle cx="460" cy="685" r="189" fill="none" stroke="#08090a" stroke-width="42"/>
<circle cx="460" cy="685" r="189" fill="none" stroke="url(#rim)" stroke-width="35"/>
<path d="M270 632L460 665 650 632 643 666 526 690 490 770H430L394 690 277 666Z" fill="#30333a" stroke="#080b10" stroke-width="6"/>
<circle cx="460" cy="685" r="48" fill="#14171d" stroke="#41434a" stroke-width="4"/>
<path d="M460 476V515" stroke="#ffc42a" stroke-width="16"/>
</g></svg>`;
