# Goose on the Loose

Run `yarn dev` and open the local URL. Move with WASD and hold Space to honk.

## Making park art

Use Node 22.15+ and Yarn 4. Edit [assets/park.mjs](assets/park.mjs), then run
`yarn art` and refresh the game. The build also regenerates the art.

- Draw a sprite with `sprite(name, width, height, (rect, stamp) => { ... })`.
  Coordinates are whole pixels, measured from the upper left. Use six-digit
  hex colors without a leading hash. A stamp maps one character to one color,
  with dots for transparency and spaces or line breaks between rows.
- Terrain is 16×16. Larger props align to the bottom center of their tile.
  The seed keeps variations stable. The compiler packs the sprites into
  [park.png](public/tilemaps/park.png) and writes [frame coordinates](src/park.ts).
  Commit both generated files with the source.
- Assign a character to a prop in [map.ts](src/map.ts). Set its terrain,
  speed and collision there. Add upright props to the depth-sorted set in
  [scenery.ts](src/scenery.ts).
- [edges.mjs](assets/edges.mjs) draws 8×8 corners and edge profiles. The game
  mirrors them to match side and diagonal neighbors. Keep both ends of each
  profile at zero so adjacent variants meet.
- [swim.mjs](assets/swim.mjs) draws the idle ripples and paddling wake.
  [goose.ts](src/goose.ts) crops the poses at the waterline and mirrors the
  bird and water together. The footprint uses horizontal and vertical radii
  in tile units.

## Painting levels

Use one character per cell in `public/levels/*.txt`. Keep spaces and the
coordinates after `===` intact. Door destinations are zero-based column, row.

| Characters | Meaning |
| --- | --- |
| `*` `$` `0–9` | Goose start, person spawn, gate |
| `G` `S` `W` `D` | Grass, stone, shallow water, deep water |
| `T` `A` `H` `R` | Oak, maple, bush, berry bush |
| `B` `L` `>` | Bench, lantern, sign |
| `f` `p` `v` `m` | White, red and purple flowers, mushrooms |
| `r` `o` `l` | Reeds, water blossom, lily pad |
| Space, backtick | Solid woods, hidden passage |
