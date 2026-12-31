# Map data

Scripts in `scripts/`, results in `out/`. Everything follows the contract in `docs/ARCHITECTURE.md`, in local metres.
To rebuild: `python data/scripts/fetch.py`, `build_core.py`, `build_rest.py` (Python 3.12 with the packages in
`requirements.txt`). Raw downloads go to `raw/` (about 1.7 GB, not in git; about 8 minutes).

## Sources and required attribution
| source | used for | licence | attribution |
|---|---|---|---|
| 3DBAG (release with reference date 2026-12-14) | buildings in 3D | CC BY 4.0 | **© 3DBAG by tudelft3d and 3DGI**, with a link to https://docs.3dbag.nl/en/copyright/ and a note that the data was modified |
| Municipality of Groningen, open data | trees, street lamps | CC BY 4.0 | **Trees and lighting: Gemeente Groningen (CC BY 4.0), adapted** |
| BGT via PDOK | water, streets, bridge decks, jetties | CC0 | not required |
| AHN4 via PDOK (surveyed 2020-2022) | ground level, height of bridge decks | CC0 | not required |
| BAG via PDOK (Kadaster) | addresses, year built, moorings | public domain | not required |
| National Road Database via PDOK (Rijkswaterstaat) | street names | CC0 | not required |

The two lines in bold must be visible in the game (3DBAG asks for bottom right on a map).

## Good to know
- Outside the canal ring the map covers everything between the Hereweg, the Europaweg and the Helperweg (`EUROPAPARK` in
  `scripts/area.py`, drawn on the aerial photo). `reach.json` passes that outline on to the game, so the walking area follows it.
- **The N7 motorway** has been in a trench with three tunnel roofs since 2024. BGT knows that, but the height data (2020-2022)
  still shows the old embankment and the building pit. Inside `WERK` the heights are therefore thrown away and the ground
  runs on from edge to edge. The depth of the road (`N7_WEG`) is measured in the pit and at the viaduct over the Europaweg;
  the slope in between is an estimate. `reach.json` holds the open trench, the closed area around it and the tunnel roofs.
- The Hereweg viaduct over the railway is missing from the ground model; its height comes from the road surface in the DSM
  (`HEREWEG`). In the game it is a bank, not a viaduct, so the track does not run on under it.
- The railway is in `surfaces.json` as `rail`, but the game does not draw rails yet. You can walk across it.
- `water.json` holds the canal first, then the ponds that are large enough to skate on.
- The deck of the Van Julsinghabrug is raised in the game (`OPGETILD` in `scripts/build_core.py`): the real one is too low to
  duck under and there is no room to walk around it.
- The ice is at NAP +0.53 m, the target level of the Eemskanaal water system. It is one continuous surface under all bridges.
- `bridges.json` has extra fields: `headroom` (metres between ice and underside), `endsY` (road height at both ends),
  `clearanceSource` and `deckSource`. The headroom is a choice of the game, not a measurement (see
  `scripts/build_core.py`). **A 1.8 m skater does not fit under many bridges**: see `headroom`.
- Visserbrug and Kattenbrug have no deck in BGT; their shape is derived from AHN.
- The GLB tiles use `KHR_mesh_quantization` for the normals (Three.js reads that as is). Attribute names become lower case
  in Three.js: `_building`, `_surface`. Y is height in NAP.
- `buildings.json`: `src: "extrusie"` means a block from the BAG outline, because 3DBAG has no model. Underground garages
  are left out.
- `surfaces.json` is cut per 200 m tile (field `tile`), otherwise triangulation is slow. Extra kinds: `motorway` (the N7 in
  its trench, for the 2D map), `yard` (yards and courtyards) and `ice-far` (water beyond the barriers: draw at `iceY`, not skateable).
- Extra files: `walkable.json` (ground and bridge decks without buildings), `ground.json` (outline of all ground),
  `addresses.json` (`{ street: [[house number, postcode, x, z, index in buildings.json or -1 for a mooring], ...] }`).
- `streets.json` also has names of waters: `kind: "water"`, a single point instead of a line.
- `trees.json` and `lamps.json` have `y` (ground level). Lamp kinds: `mast`, `wall` (on a facade), `span` (hung above the
  street). Tree heights are the middle of the municipality's height class.
- `obstacles.json`: `boat` is an official mooring from BAG with the height from AHN, so the place is right but the shape
  is a block.
- Where water, bridges or buildings hide the ground, the height is filled in from the surroundings.
