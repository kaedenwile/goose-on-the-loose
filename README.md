# Goose on the Loose

## Low Water

Run `yarn dev` and open the local URL. The Summit Boar has dammed the river.
Ring the four crossing bells and open all four tributary chests. Both gates
to the Summit require those eight objectives. Defeat the Summit Boar to
break the dam and restore the pond.

Each tributary fills one stud on the river gates, in any order. The first
lifts the seals on all four crossings, which also require Wing edge. The
second opens West Face and Long Pass, the third opens Split Tor, and the
fourth lifts the Summit seal. Bell crests mark crossing locks and wings mark
ability locks. A red padlock shows the gate is shut. Approach it to see what
you need. Newly opened routes sparkle until you visit.

On a phone, drag the left stick to move and aim. Hold Strike to repeat attacks
while moving. Use opens chests and rings bells. Ability buttons appear as you
learn their abilities. Tap Map to pause, check the routes or return to the title.
You can rotate between portrait and landscape during a run.

| Key | Action |
| --- | --- |
| Enter | Start or continue a run. Press N on the title screen for a fresh run. |
| WASD or arrows | Move and aim |
| Space | Wing strike. Hold to repeat. A nearby enemy sets the strike direction. |
| Shift | Dash after opening the chest in Narrows. |
| E | Use a chest, seal or bell. Honk stuns nearby enemies. Reflect adds projectile reflection. |
| F | Splash while swimming. Hits every enemy within 2.8 tiles with a clear path for two damage. |
| Q | Fire a fan of feathers when you open the Old Ramparts chest. |
| M or Map | Pause and open the field map. Only areas you have entered appear. |
| R | Retry after defeat or start over after winning. |

## Keys and rewards

In a room with a chest, the last enemy drops a gold key. Walk over it, then use E
beside that room’s chest. The goose carries the key overhead until you spend it.
The map marks fallen keys. When the chest opens, the reward rises and fades,
leaving a glow.
Each key stays with its room, even across trips and reloads. Continue
restores your run at the last entrance.

- Goose Pond gives Skim for full swimming speed and access to the midlands.
- Stone Ford gives Wing edge for dash attacks, the crossings and the mill.
- Old Ramparts gives Flight feathers for ranged attacks.
- The four tributary chests start the flow at their sluices. Other chests
  grant permanent hearts or restore health.

Watch for red attack marks. Silver and iron foxes chain lunges, adders fire
wider volleys and boars scatter shots on impact. The Summit Boar changes
attacks twice as its health falls. Dodge its charge and strike during recovery.

## Skills and the flooded south

If you reach an upgrade chest early, it shows the missing move and keeps
your key. The map lists the prerequisites. You can always use E for chests,
bells and switches.

- Dash in Narrows comes before the dash attack at Stone Ford.
  The dash attack comes before Flight feathers.
- Honk at West Court stuns nearby foes. Reflect in The Riptide
  adds projectile reflection to the same honk.
- The swimming path is Skim, Splash, Surge, then Dive.

The south gate in the Riptide leads to fifteen connected swimming rooms.
Clear Moon Lagoon for Splash, then swim west to The Upwelling for Surge.
Skim and repeated dashes lose ground against the westward rapids. With
Surge, head east through Needle Race to claim Dive at Coral Shelf. Dive
opens the dark channels into ten more rooms and the two eastern crossings.
Broodfish call pairs of small fry. Take out the parent to stop the calls,
then use Splash to clear a group. Summoned fry cannot drop free hearts.

A crowned guardian protects each tributary. Watch for its ring attack at
half health and finish the pack to earn the chest key. The four crossings
still lead to the original Summit fight.

## Field map

The field map follows your route through 42 rooms. A white square marks
your position. Numbers show how many tributaries a gate needs. Red locks
mark other requirements. Green outlines mark unlocked gates you have yet
to enter. Gold marks unexplored exits and teal links visited rooms. The map fits the explored
area as you travel and tracks opened chests and raised bridges. A fresh run starts with just the pond.

Five rooms offer a river chart after combat. Walk over the parchment to
collect it. Each chart marks an unopened tributary with a blue drop on the
map. The surrounding room stays hidden until you enter it. The drop disappears
when you open the tributary.

## The Riptide

With Skim, take the south gate from South Shore or the Delta. White
wakes show the current. The upper lane runs east and the lower one runs west.
Pike charge swimmers and spit water at targets on land. Sidestep the red
aim line or honk to reflect the shot.

Foxes, wolves and boars lunge across the bank. Dodge out of the red arc.
If you fire feathers across the bank from farther away, they kick stones
back at you. Tortoises also stay on land. Minks and adders swim but
need footing to start attacks. Crabs and herons wade at half speed. Newts and pike
can attack in the water.

## Required crossings

Head north from Oak Hollow, River Bend, Low Banks and The Quarry.
Ring the two numbered seals in order with E. Each sits on a side deck,
so leave time for the return dash. A fall resets both seals. Fire vents
cost a heart when they flare. Dash across gaps at the brass edges. Dodge the swinging weights, rising
presses, rotating vanes and furnace vents. At Frost Ferry, the current pushes you straight south.
Swim sideways to get back on a deck. Press E at the far bell to lower a permanent return bridge.

## Old Mill

Follow the north path in River Bend and take the east gate. Use
Wing edge to dash through the rope. The wheel and gates are
already moving when you arrive. Follow a passing paddle, dash the upper
gap as the teeth lift. Use E on the central brass wheel, then head down for the lower
gap. Every miss sends you back to the rope.

Press E by the bell to lower the bridge to the vault. Its golden egg adds two permanent hearts. Press E
again to race. The timer runs from cutting the rope to ringing the bell,
including misses. R restarts and Escape exits. Your best time is saved in
this browser. Append `?mill` to the local URL to practice with Wing edge
without changing the campaign save.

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
| `G` `S` `W` `D` | Grass, stone, shallow water, deep water (Dive required for deep water) |
| `T` `A` `H` `R` | Oak, maple, bush, berry bush |
| `B` `L` `>` | Bench, lantern, sign |
| `f` `p` `v` `m` | White, red and purple flowers, mushrooms |
| `r` `o` `l` | Reeds, water blossom, lily pad |
| Space | Solid woods |
| `x` `h` `b` `Z` | Fox, adder, boar, Summit Boar |
| `q` `j` `c` `u` | Wolf, mink, crab, tortoise |
| `i` `k` `n` `z` | Heron, hawk, moth, newt |
| `a` | Pike in shallow water |
| `y` `w` | Broodfish and fry |
| `Y` | Named tributary guardian assigned in `world.ts` |
| `<` | Strong westward current. Surge allows swimming against it. |
| `E` `V` | Eastward and westward currents |
| `~` `:` `!` | Ice, peat, embers |
| `.` `;` `,` | Paving, leaf litter, shingle |
| `C` | Room chest |
| `?` | River chart after combat. Set its tributary in `charts` in `src/world.ts`. |
| `&` | Spillway structure |

Each campaign tile takes one unit of field-map space. Use leading spaces
for cutouts around neighboring rooms. Put each gate on an exposed edge
with a matching gate one step beyond it in the next room. Each path points
to the open tile just inside the matching gate. The loader checks the
connections and rejects overlaps. Set access thresholds separately in
[world.ts](src/world.ts).

[regions.mjs](assets/regions.mjs) draws the regional
tiles and props. [combat.mjs](assets/combat.mjs) and [wildlife.mjs](assets/wildlife.mjs)
draw the enemies, variants and combat icons.
