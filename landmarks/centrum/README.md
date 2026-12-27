# Landmarks in the centre

`index.ts` provides `landmarks` following the contract in `../../docs/ARCHITECTURE.md`. Everything is built in code with
`kit.ts` and `parts.ts`: no separate models or photo textures. The textures (stone, brick, slate) are drawn on a canvas.

Model axes: +z is the street facade or south side, `rotationY` turns the building into place.

## Sources
- Floor plans and building ids: BAG via PDOK (Kadaster, public domain).
- Heights: AHN DSM and DTM 0.5 m via PDOK (Rijkswaterstaat, CC0).
- Photos on Wikimedia Commons were only looked at to compare shape and colour. Nothing from them is in the models.
