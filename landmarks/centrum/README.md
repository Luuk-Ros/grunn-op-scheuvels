# Herkenningspunten binnenstad

`index.ts` levert `landmarks` volgens het contract in `../../docs/ARCHITECTUUR.md`. Alles wordt in code opgebouwd met `kit.ts` en `parts.ts`:
geen losse modellen of fototexturen. De texturen (natuursteen, baksteen, leien) worden op een canvas getekend.

Modelassen: +z is de straatgevel of zuidkant, `rotationY` draait het gebouw op zijn plek.

## Bronnen
- Plattegrond en pand-id's: BAG via PDOK (Kadaster, publiek domein).
- Hoogtes: AHN DSM en DTM 0,5 m via PDOK (Rijkswaterstaat, CC0).
- Foto's op Wikimedia Commons zijn alleen bekeken om vorm en kleur te vergelijken. Er zit niets van in de modellen.
