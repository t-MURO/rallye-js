# World stages

**Events → Stage explorer** offers ten road sections in both directions. The collection covers 63.164 km one way. Each course has a separate record and ghost. The original stage IDs and the daily and weekly rotations remain unchanged.

The routes follow real roads. The starts, finishes and junction choices are game selections. These are abbreviated interpretations of rally locations across several eras, with illustrative buildings, vegetation and crowds. The Monte Carlo route crosses the Col de Turini in France. The Australian course uses a short section of Detour Road between the two mapped sections of Mineshaft Road. The map data is for gameplay only.

| Rally | Section | km | Road and visual references |
| --- | --- | ---: | --- |
| Finland | Ouninpohja | 5.816 | [Ouninpohjantie](https://www.openstreetmap.org/way/696250441), including the [bridge](https://www.openstreetmap.org/way/696250440). [Forest and gravel reference](https://www.skoda-storyboard.com/en/lifestyle/ouninpohja-finlands-roller-coaster-stage/). |
| Monaco | Col de Turini | 10.600 | [Route du Col de Turini and Route de Turini](https://www.openstreetmap.org/#map=14/43.97769/7.39145), with buildings at the pass. [Mountain photography](https://www.topgear.com/car-news/motorsport/gallery-monte-carlo-rally-and-its-epic-scenery). |
| New Zealand | Whaanga Coast | 7.672 | [Whaanga Road](https://www.openstreetmap.org/#map=13/-37.877/174.769), going south along the Tasman Sea. [New Zealand Rally Championship](https://nzrallychamps.co.nz/the-25-best-stages-in-nz-rallying-number-1/). |
| Australia | Mineshaft | 4.692 | [Mineshaft Road](https://www.openstreetmap.org/#map=14/-35.364/148.948) near Paddy’s River Road. [Historic jump and forest](https://www.theracetorque.com/2022/05/getting-shafted-at-the-mineshaft/). |
| Greece | Tarzan | 5.740 | [ΕΠ16](https://www.openstreetmap.org/way/472093150) at Zacharaki, near Tarzan’s hut. [Historic Acropolis guide](https://rally2026.historicacropolis.gr/wp-content/uploads/2026/03/Rally_Guide_-EHAR_-2026_ENGLISH_final-1.pdf#page=18). |
| Portugal | Fafe | 4.440 | [Serra da Lameira](https://www.openstreetmap.org/#map=14/41.494/-8.077), via Pereira and Confurco to Pedra Sentada. [Local spectator guide and photographs](https://www.moreiradoreivarzeacova.pt/rally-experience). |
| Japan | Isegami’s Tunnel | 3.328 | [The old tunnel](https://www.openstreetmap.org/way/32837065) on the mountain road, with both portals aligned to the mapped 308 m bore. [Photographs of the old tunnel](https://commons.wikimedia.org/wiki/Category:Old_Isegami_Tunnel). |
| Wales | Sweet Lamb | 5.872 | [Tracks north of the A44](https://www.openstreetmap.org/#map=14/52.442/-3.708) descending towards the [Sweet Lamb complex](https://sweetlambmotorsportcomplex.co.uk/Map-Directions.aspx). [Sweet Lamb and Hafren photos](https://www.flickr.com/photos/petersportmedia/albums/72177720324469185/). |
| Italy | Monte Lerno | 6.188 | [Sardinian gravel roads](https://www.openstreetmap.org/#map=14/40.614/9.182) past Micky’s Jump. [Spectator plan](https://2017.rallyitaliasardegna.com/wp-content/uploads/2017/Gold_guida_area.pdf#page=24) and [onboard footage](https://www.youtube.com/watch?v=wCUE-fDCRV0). |
| Germany | Panzerplatte | 8.816 | A manually traced section of the Baumholder concrete road network. [Rally photographs](https://commons.wikimedia.org/wiki/File:2014_Rallye_Deutschland_by_2eight_DSC3259.jpg) and [ADAC route description](https://www.adac-motorsport.de/adac-rallye-deutschland/news/2019/die-strecken-der-adac-rallye-deutschland-2019-hier-fahren-die-wrc-stars/). |

## How the survey works

[world-surveys.js](../world-surveys.js) holds the adapted data in catalog order. Each record includes its latitude and longitude endpoints, starting terrain elevation in metres, unwrapped heading in units of 0.0001 radians left of north, and grade in units of 0.0001 metres per metre. Stations are four horizontal metres apart. The arrays are directly usable offline with no API keys or map requests.

We followed connected road segments, projected them into local east and north metres and resampled them at one metre. We smoothed abrupt joins and broadened the tightest bends to a minimum driving radius of about 14 m. A low-frequency position correction brings the resulting line back towards the reference road. The game interpolates heading and grade, integrates the horizontal arcs and reverses the survey for the return stage. The finish positions in this build fall within 75 m of the reference endpoints. This check measures endpoint drift only.

We sampled the Mapzen Terrarium elevation tiles at zoom 13 every 14 m, interpolated across the Isegami tunnel and smoothed the ground heights with a 38 m Gaussian filter. The road-grade limit is 17.5%. Tree cover, cliffs and terrain resolution affect the profile. Takeoff lips at Fafe, Monte Lerno and Mineshaft, small bumps, ruts, cliff faces and coastlines are artistic approximations. The exact race-year road widths and jump trajectories have not been surveyed.

## Data attribution and licenses

Road data for the first nine entries © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Those adapted road records in [world-surveys.js](../world-surveys.js) are available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The source geometry came from [Overpass](https://overpass-api.de/) for Finland, Greece, Portugal, Wales and Italy, and the [Protomaps planet archive](https://build.protomaps.com/20251201.pmtiles) dated 1 December 2025 for Monaco, New Zealand, Australia and Japan. The photographs and video above are reference links only.

The German road survey was traced from the [Rhineland-Palatinate DOP20 service](https://www.geoportal.rlp.de/mapbender/php/wms.php?inspire=1&layer_id=61675&withChilds=1&REQUEST=GetCapabilities&SERVICE=WMS). ©GeoBasis-DE / LVermGeoRP (2026), [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0), [www.lvermgeo.rlp.de](https://www.lvermgeo.rlp.de) [Daten bearbeitet].

Terrain comes from [Mapzen terrain tiles on AWS](https://registry.opendata.aws/terrain-tiles/). See [full source credits and license links](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). The applicable credits include the following.

- EU-DEM layers use European Union funded Copernicus data and information.
- Australia terrain data © Commonwealth of Australia (Geoscience Australia) 2017.
- New Zealand terrain data © 2011 Crown copyright, Land Information New Zealand and the New Zealand Government. All rights reserved.
- United Kingdom terrain data © Environment Agency copyright and/or database right 2015. All rights reserved.
- Global SRTM and GMTED2010 elevations are courtesy of the U.S. Geological Survey. ETOPO1 comes from the U.S. National Oceanic and Atmospheric Administration.

## Verification

Run `node --test world-profile.test.js` for coordinate, elevation, projection and record checks. Run `WORLD=1 WEAR=1 GHOSTS=1 npm run roads` to drive all 20 directions in Chrome with dynamic weather, mechanical wear and server-side ghost validation.
