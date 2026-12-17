# Cockpit reference notes

Original game geometry based on period, auction and homologation photographs. Dashboard shape, switches, instruments, colours and wheel proportions vary by chassis, season and crew. Instrument layouts are playable reconstructions. The references do not establish an exact build configuration.

- [Lancia Stratos HF](https://www.acs.ch/media/docs/sezioni/ticino/Lancia-Stratos-HF.pdf#page=3) — 1975 Group 4 instruments and silver three-spoke wheel. The navigator’s paired stopwatches draw on a [separate Stratos feature](https://porschecarshistory.com/wp-content/old/lib/magazines/octane/2018/2018-07.pdf#page=151).
- [Lancia 037](https://www.kitsdefibra.com/pdf/ficha-homologacion-fia-lancia-037-rally-grupo-b-numero-210.pdf#page=15) — 1983 Group B black fascia and round gauges. Cockpit proportions from homologation photos.
- [Peugeot 205 T16 Evo 2](https://historicdb.fia.com/sites/default/files/car_attachment/1611151201/homologation_form_number_262_group_b.pdf#page=38) — B-262 race fascia with a flat instrument board. Three-spoke column and exposed tunnel.
- [Ford RS200](https://fordheritagevaultmedia.com/api/links/c29a9048c4864d89915b29f4f39330e4/uuid/e651ea7abdf04a509ce9a37bef589747/access#page=3) — Grey fascia and red wheel derive from Ford’s RS200 brochure. Rally gauges, switchgear and competition trim are approximations.
- [Lancia Delta S4](https://commons.wikimedia.org/wiki/File%3A1985_Lancia_Delta_S4_%28ex-Toivonen%29%2C_dashboard_-_Greenwich_2021.jpg) — Ex-Toivonen cockpit. The [S4 Evoluzione profile](https://www.supercars.net/blog/all-brands/lancia/lancia-delta-s4-guide/) describes the 10,000 rpm scale and horizontal two-spoke wheel.
- [Lancia Delta HF Integrale](https://historicdb.fia.com/sites/default/files/car_attachment/1601056201/homologation_form_number_5355_group_a.pdf#page=38) — Group A body and cabin layout. Additional gauge placement and competition controls are interpretive.
- [Toyota Celica GT-Four](https://meridianae.wordpress.com/wp-content/uploads/2019/10/c1c68-9db37-s-25339-0-1.pdf#page=283) — Ex-Auriol Celica gallery. The game uses an ST185 competition analogue panel and an X-Trac gear selector.
- [Ford Escort RS Cosworth](https://historicdb.fia.com/sites/default/files/car_attachment/1731517201/homologation_form_number_5466_group_a.pdf#page=18) — Group A homologation cockpit. Additional race instruments and the seven-speed gate are interpreted.
- [Peugeot 206 WRC](https://www.gazette-drouot.com/telechargement/catalogue?venteId=122343#page=85) — Competition cockpit. Black wheel with a yellow witness mark, central instrument display and switches.
- [Ford Focus RS WRC](https://schaltkulisse.com/wp-content/uploads/2025/07/Ford-FocusRSWRC03-2003-expose.pdf#page=5) — Reference from 2003, used for the instrument pod, cage and button wheel. The 2002 X-Trac joystick follows the [transmission description](https://tech-racingcars.wikidot.com/ford-focus-mk-i-rs-wrc02).
- [Citroën Xsara WRC](https://historicdb.fia.com/sites/default/files/car_attachment/1600884601/homologation_form_number_5626_group_n.pdf#page=91) — Homologated competition dashboard, tunnel and console. Detail readouts and control legends are estimates.

## Regeneration

The car index in `historic_specs.py` matches the garage order. Run the Blender build from the project root using a Python installation with `bpy`. For example, this command builds the Stratos and the 037 in an inspection directory.

```sh
python design/historic_build.py --out /tmp/rallye-inspect --blend 4 5
```

The editable Blender scene includes static scales, hands, labels and display numerals in the **Bench printing** collection. The exporter omits that collection. In the game, live dial faces, warning lamps, odometers and LCDs take their positions from the matching JSON file. Always rebuild and replace the GLB and JSON together.

The driver and co-driver instruments use stage time and distance, engine speed, road speed and gear where fitted. Boost reflects normalized compressor load. Oil pressure, temperature and voltage are estimates derived from engine speed, load and aggregate damage. The gauges, switches and labels illustrate representative equipment. Individual fuel circuits, fuse states and accessory switches are decorative.

## Checks

Run `node --test historic-cabins.test.js` to check the mesh pivots against their settings, confirm that lever grips are in reach and verify dial ranges and bezel spacing. Run `npm run instruments` to render each car in Chrome by day and night. The browser check tests the road and main instrument at nine combinations of seat height and reach. It also checks the centre of every additional historic dial and warning light with the seat at its default position and the wheel centred.

For a visual review, supply a screenshot directory with `SHOTS=/tmp/rallye-cockpits npm run instruments`.
