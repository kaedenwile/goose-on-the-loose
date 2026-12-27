# Goose on the Loose

## Low Water

Run `yarn dev` and open the local URL. The Summit Boar has dammed the river.
Get water back to the pond before the brood hatches. Defeat the boar at the
Summit or clear all four spillway battles marked on the map.

On a phone, drag the left stick to move and aim. Hold Strike to repeat attacks
while moving. Dash follows your aim, Honk reflects shots, and Volley unlocks
after six clears. Tap Map to pause, check the routes or return to the title.
You can rotate between portrait and landscape during a run.

| Key | Action |
| --- | --- |
| Enter | Start or continue a run. Press N on the title screen for a fresh run. |
| WASD or arrows | Move and aim |
| Space | Wing strike. Hold to repeat. A nearby enemy sets the strike direction. |
| Shift | Dash through attacks in the current or last movement direction. |
| E | Honk to stun enemies, break a tortoise’s guard and reflect shots. |
| Q | Fire a fan of feathers after six clears. |
| M or Esc | Pause and view all 20 areas. Gold exits are open. Red exits are locked. |
| R | Retry after defeat or start over after winning. |

Clear two, four and six distinct areas to open the next stretches of river.
Those milestones also unlock full swimming speed, damaging dashes and feather
volleys respectively. Each clear restores up to two hearts. Every third clear
adds one heart to your maximum. The browser saves your checkpoint on area
changes and clears. Continue restores completed areas and starts you at the
entrance to your last area.

Watch for red attack marks. Silver and iron foxes chain lunges, adders fire
wider volleys and boars scatter shots on impact. The Summit Boar changes
attacks twice as its health falls. Dodge its charge and strike during recovery.

## Making park art

Use Node 22.15+ and Yarn 4. Edit [park.mjs](assets/park.mjs) or its imported sprite modules, then run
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
| `x` `h` `b` `Z` | Fox, adder, boar, Summit Boar |
| `q` `j` `c` `u` | Wolf, mink, crab, tortoise |
| `i` `k` `n` `z` | Heron, hawk, moth, newt |
| `~` `:` `!` | Ice, peat, embers |
| `.` `;` `,` | Paving, leaf litter, shingle |
| `&` | Spillway structure |

The north-to-south order in [world.ts](src/world.ts) sets the field map
layout and access thresholds. Keep arrivals on open terrain next to the
corresponding gate. [regions.mjs](assets/regions.mjs) draws the regional
tiles and props. [combat.mjs](assets/combat.mjs) and [wildlife.mjs](assets/wildlife.mjs)
draw the enemies, variants and combat icons.
