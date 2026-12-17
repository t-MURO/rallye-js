# Historic rally cars

The eleven cars in [historic/](historic/) are editable Blender scenes. Each contains the body, running gear, [cockpit](HISTORIC_CABINS.md), a studio and six inspection cameras. The cars use original geometry and hand-positioned graphics. The silhouettes, markings, sponsor lettering, number plates and removable lighting approximate period competition configurations. Details varied between chassis and events.

## Inspect a car

Open a scene in Blender 4.3. The default camera shows the front three-quarter view. The **Inspection studio** collection also contains **Rear three quarter**, **Side elevation**, **Driver eye**, **Dashboard** and **Steering wheel and gauges**. Select a camera in the Outliner and press Ctrl+Numpad 0 to use it. Render with F12.

Toggle **LightPod** in the Outliner to inspect the detachable night equipment. In the game the stage conditions determine whether the crew fits the pod. This collection includes the Celica's raised lamps and the 037's split brackets. The Stratos carries its four lamps permanently. The engine can switch the bulbs on and off independently of the hardware.

The wheel assemblies, steering wheel, shifter and handbrake have named pivot empties. Rotate a pivot to inspect its complete assembly. The individual objects remain editable. Changes made directly in a saved scene need to be carried back into the generator to survive a rebuild.

## Rebuild

Run from the repository root. Generation uses Python 3.11 and Blender's Python module. It needs no external car assets, fonts or texture files.

```sh
python3.11 -m venv /tmp/rallye-blender
/tmp/rallye-blender/bin/python -m pip install bpy==4.3.0
/tmp/rallye-blender/bin/python design/historic_build.py --out /tmp/rallye-inspect --blend 4 5
```

The example writes the Stratos and 037 to an inspection directory. Omit the indices to generate all cars. Use `--exterior-only` for temporary body studies. Those exports lack the playable cabin and its JSON.

To replace all game assets and editable scenes together, run the following commands. The first command overwrites files with matching names.

```sh
/tmp/rallye-blender/bin/python design/historic_build.py --out models/historic --blend-dir design/historic
node --test footprint.test.js historic-exteriors.test.js historic-cabins.test.js hands.test.js
npm run previews
```

## Model structure

- [Dimensions](historic_specs.py) are in metres. Blender uses +X right, +Y forward and +Z up. The origin lies on the ground halfway between the axles. glTF converts each point to `(x, z, -y)`. The driver eye and mirror anchors share this frame with the body.
- [Body stations](historic_body.py) set the shoulder, bonnet, wheel openings, glazing and roof. The [wheels](historic_wheels.py) sit in four independent collections named `TireFL`, `TireFR`, `TireRL` and `TireRR`. The two front wheels steer independently.
- [Trim](historic_trim.py), [Group B](historic_group_b.py), [Group A](historic_group_a.py), [WRC](historic_wrc.py) and [Stratos](historic_details.py) define body-specific lamp clusters, inlets and aerodynamic parts. [Night equipment](historic_pods.py) shares the `Lamp reflector` material with the main headlights. Tail lamps use `BrakeLens`.
- [Livery](historic_livery.py) clips side graphics to the body triangles, then projects lettering onto the panel surfaces. The game hides `Glazing` and `Glass_decals` from the driver camera so exterior markings and wipers stay clear of the cockpit view.
- The [exporter](historic_build.py) saves each editable scene before batching the game meshes by collection. It preserves control pivots and skips collections marked `source_only`, including studio lighting and static instrument printing. Keep the GLB and cockpit JSON together.

## Visual and dimensional references

The photographs and drawings below informed proportions and details. The models do not embed images or meshes from those sources.

| Game index | Car | Reference details |
| --- | --- | --- |
| 4 | Lancia Stratos HF | [Wraparound screen, wheel arches and lamp bank](https://commons.wikimedia.org/wiki/Category%3ALancia_Stratos_Alitalia_in_rallying) and [Alitalia graphics](https://www.pubblimais.com/en/esecuzioni-grafiche/lancia-stratos-alitalia) |
| 5 | Lancia 037 | [Proportions](https://www.ultimatecarpage.com/spec/247/Lancia-037-Rally.html), [rear clamshell and driving lamp arrangements](https://commons.wikimedia.org/wiki/Category%3ALancia_037) |
| 6 | Peugeot 205 T16 Evo 2 | [Dimensions](https://www.juwra.com/peugeot_205t16e2.html), [quarter intakes and rear wing](https://commons.wikimedia.org/wiki/Category%3APeugeot_205_Turbo_16), [optional light pods](https://rallybodykits.com/peugeot-205-turbo-16-body-kits.html) |
| 7 | Ford RS200 | [Front fairings, rear ducts and arch shapes](https://commons.wikimedia.org/wiki/Category%3AFord_RS200), [lamp pod](https://racecarsdirect.com/Advert/Details/120384/ford-rs200-front-light-pod-and-cover) |
| 8 | Lancia Delta S4 | [Dimensions](https://www.ultimatecarpage.com/spec/249/Lancia-Delta-S4-Group-B.html), [side scoops and roof vents](https://commons.wikimedia.org/wiki/Category%3ALancia_Delta_S4) |
| 9 | Lancia Delta HF Integrale | [Squared arches, upright hatch and spoiler](https://commons.wikimedia.org/wiki/Category%3ALancia_Delta_HF_Integrale) |
| 10 | Toyota Celica GT-Four | [ST185 body](https://media.toyota.co.uk/toyota-celica-gt-four-st185/), [Group A dimensions](https://www.turbocelica.nl/grpaspecifications.htm) |
| 11 | Ford Escort RS Cosworth | [Homologation drawings](https://historicdb.fia.com/sites/default/files/car_attachment/1731517201/homologation_form_number_5466_group_a.pdf), [two-level rear wing](https://commons.wikimedia.org/wiki/Category%3AFord_Escort_RS_Cosworth) |
| 12 | Peugeot 206 WRC | [Short nose and swept lamps](https://commons.wikimedia.org/wiki/Category%3APeugeot_206_WRC), [2000 markings](https://cdn.simba-dickie-group.de/downloads/300024226/300024226_Peugeot_206_WRC.pdf#page=1) |
| 13 | Ford Focus RS WRC | [2002 specifications](https://www.ultimatecarpage.com/spec/1211/Ford-Focus-RS-WRC-02.html), [rear pillar lamps and rally bodywork](https://commons.wikimedia.org/wiki/Category%3AFord_Focus_WRC) |
| 14 | Citroën Xsara WRC | [Rear glass, spoiler and team colours](https://commons.wikimedia.org/wiki/Category%3ACitro%C3%ABn_Xsara_WRC), [competition photographs](https://www.hhrally.com/wp-content/uploads/2024/09/RallyNewsletter04.pdf#page=4) |
