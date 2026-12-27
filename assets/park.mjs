import { headwaters } from './headwaters.mjs'
import { regionArt } from './regions.mjs'
import { wildlife } from './wildlife.mjs'
import { combatSprites } from './combat.mjs'
import './edges.mjs'
import './swim.mjs'
import { sprite, save } from './atlas.mjs'

let seed = 375
function roll(n) {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return Math.floor(seed / 4294967296 * n)
}

const grass = '98cf68'
const leaf = { d:'26564a', s:'38764d', m:'52974b', l:'77b94e', h:'a7d75e', y:'d7ea77' }
const wood = { k:'493443', b:'75433a', r:'ab5d3d', t:'dd904d', l:'ffd884', w:'fff5cf' }
const blade = { g:'68ad57', l:'c5e874', d:'478e53' }

for (let v = 0; v < 12; v++) {
  sprite('grass' + v, 16, 16, (rect, stamp) => {
    rect(0, 0, 16, 16, grass)
    for (let i = 0; i < 5; i++) {
      const x = roll(14), y = roll(15)
      rect(x, y, 1 + roll(3), 1, i % 2 ? '89c560' : 'a9d969')
      rect(x + 1, y + 1, 1, 1, i % 2 ? '89c560' : 'a9d969')
    }
    if (v < 8) stamp(roll(12), roll(13), v % 2 ? '.l... g.g.l .ggg.' : '...l. .l.g. .gg..', blade)
  })
}

for (let v = 0; v < 4; v++) {
  sprite('stone' + v, 16, 16, (rect, stamp) => {
    rect(0, 0, 16, 16, '414456')
    for (let row = 0; row < 3; row++) {
      const y = [0, 5, 11][row]
      const split = row === 1 ? 4 + roll(3) : 9 + roll(3)
      for (const [x, w] of [[0, split], [split, 16 - split]]) {
        rect(x, y, w - 1, 4, row === 0 ? 'acb3a3' : '828797')
        rect(x, y, w - 2, 1, row === 0 ? 'dcd8b4' : 'a7acb1')
        rect(x + 1, y + 3, w - 2, 1, '63677e')
        rect(x + 1 + roll(w - 3), y + 1, 1, 1, '93999a')
      }
    }
    if (v !== 0) stamp(roll(9), 0, 'llhlllm .mlms.l .sm.l.. ..l.m.. ....s..', leaf)
  })
  for (const deep of [false, true]) {
    sprite((deep ? 'deep' : 'water') + v, 16, 16, (rect, stamp) => {
      rect(0, 0, 16, 16, deep ? '28639b' : '3db3bf')
      rect(roll(10), roll(5), 5, 1, deep ? '3176aa' : '55c8c7')
      rect(roll(12), 8 + roll(6), 4, 1, deep ? '215b92' : '34a5b6')
      stamp(roll(9), 4 + roll(8), '.aa...a ...aaa.', {a:deep ? '4286b8' : '76ddd2'})
    })
  }
  sprite('spark' + v, 16, 16, (_, stamp) => {
    stamp(4, 4, ['..w.. www.. ..w..', '.wwww.. .....ww', '...ww..', '.'][v], {w:'d2fff0'})
  })

}

const flowers = { ...blade, w:'fff9d4', o:'ffad37', p:'ff6972', b:'ac485b', v:'9464b6' }
const plants = {
  daisies: '...w...... ..wow..... ...w....w. .g.d...wow ..gd.g..w. ..gdd..dg. ...dggdg..',
  poppies: '......p.. .pp..pop. popp..b.g .bb..gdg. ..d.ggd.. g.dg.ddg. .gddgd...',
  lupine: '..w.... ..v..w. .vv..v. .vv.vv. g.d.vv. .gdgd.g ..dddgg',
  tuft: '...l..l.. l..g.lg.g .g.dg.gg. ..gdgg...',
  reeds: '......o..... ..o...b..... ..b...b...g. ..b.g.d..g.. l.d.g.d.gl.g .gdgd.dgg.g. .gdddgdgdg.. ...ddddd....',
  lily: '...gggg... ..glllg... .gllll.gd. .ggllgggd. ..dggggd.. ...dddd...',
  bloom: '....w.w... ...wwwww.. ..gwwowwg. .gllwwwggd .ggllggggd ..dggggdd. ...dddd...',
  mushrooms: '...ppp.... ..pwpwp... .pppppp..p .bbbbb..po ...ww...bb .g.ww.g.w. ..ggdggg..',
  pebbles: '..aaa.... .allla... .asssa.aa ..ddd.assd'
}
for (const [name, art] of Object.entries(plants)) {
  sprite(name, 16, 16, (_, stamp) => stamp(3, 5, art, {
    ...flowers, a:'838880', s:'a8aa92', l:name === 'pebbles' ? 'ded6ae' : blade.l,
    ...(name === 'reeds' && {b:'884332'})
  }))
}

function arch(rect, stamp, down) {
  const start = down ? 8 : 10
  rect(0, start, 16, 14, 'edbb73')
  for (let j = start + 2; j < start + 14; j += 4) rect(0, j, 16, 1, 'd19259')
  stamp(0, down ? 9 : 0, `
..kkkkkkkkkkkk..
.kllllllllllllk.
klttrrrrrrrrrtbk
krrbbbbbbbbbbbrk
kbk..........kbk
klk..........ktk
ktk..........krk
ktk..........krk
krk..........krk
krk..........krk
krk..........krk
kbk..........kbk
kbk..........kbk
kbk..........kbk
kkk..........kkk`, wood)
}
sprite('gateUp', 16, 24, (rect, stamp) => arch(rect, stamp, false))

sprite('sign', 16, 18, (_, stamp) => stamp(0, 0, `
......kkkk......
.kkkkkllltkkkk..
.kllllllttttttk.
.kttttwwtttttttk
.ktttttwwttttttk
.kttwwwwwwtrrrk.
.krrrttwwrrrrk..
.krrrrwwrrrrk...
.kkkkkkkkkkk....
......ktrk......
......ktrk......
......krbk......
......krbk......
......kbbk......
......kkkk......`, wood))

sprite('bench', 32, 24, (_, stamp) => stamp(1, 2, `
...kk....................kk...
.kkkkkkkkkkkkkkkkkkkkkkkkkkkk.
.kllllllllllllllllllllllllllk.
.ktrtttttttttrtttttttttttrrtk.
.kbbbbbbbbbbbbbbbbbbbbbbbbbbk.
..kkk....................kkk..
.kttttttttttttttttttttttttttk.
.krrrrrrrrrrrbbrrrrrrrrrrrrrk.
.kkkkkkkkkkkkkkkkkkkkkkkkkkkk.
..kkk....................kkk..
.kllllllllllllllllllllllllllk.
kttttttttttttttttttrtttttttttk
krrrrrrrrrrrrrrrrrrrrrrrrrrrrk
kttttttttttttttttttttttttttttk
kbbbbbbbbbbbbbbbbbbbbbbbbbbbbk
kkkkkkkkkkkkkkkkkkkkkkkkkkkkkk
..kbk....................kbk..
..kkk....................kkk..`, wood))

function crown(rect, x, y, radius, colors) {
  // Overlap stepped leaf clusters, lighting them from the upper left.
  const shades = [colors.h, colors.l, colors.m, colors.s, colors.d]
  for (let row = -radius; row <= radius; row++) {
    const span = Math.round(Math.sqrt(radius * radius - row * row))
    for (let col = -span; col <= span; col++) {
      const light = (row + col * 0.45) / radius
      const index = Math.floor(2.25 + light * 1.9 + roll(3) * 0.18)
      rect(x + col, y + row, 1, 1, shades[Math.max(0, Math.min(4, index))])
    }
  }
  for (let i = 0; i < radius; i++) {
    const u = x + roll(radius + 1) - Math.ceil(radius * 0.7)
    const v = y + roll(radius) - radius + 1
    rect(u, v, 2, 1, i % 2 ? colors.h : colors.l)
    rect(u - 1, v + 1, 1, 1, colors.h)
  }
}

const autumn = { d:'78424a', s:'ac5140', m:'dc703b', l:'f29f41', h:'ffcb55' }
for (const [name, colors] of [['oak',leaf], ['maple',autumn]]) {
  sprite(name, 48, 52, (rect, stamp) => {
    stamp(12, 28, `
.........kbbrtrk.....kk.
...kk....kbbrtrk...kkbk.
...kbkk..kbbrtrk.kkbrk..
....kbrkkkbbrtrkkbrbk...
.....kbrbbbbrtrbrrbk....
......kkbrbrrtrbbkk.....
........kbbrtrbbk.......
.........kbrtrbk........
.........kbrtrbk........
.........kbrtrbk........
........kbrttrbk........
........kbrtrrbk........
.......kbrttrrbbk.......
.....kkbrrtrbrrbbkk.....
...kkbrrrbrrbbrrbbbk....
..kkkkkkbrrbkkkkkkkkk...
.......kbbk.............`, wood)
    for (const [x,y,r] of [[24,25,14],[12,27,9],[35,26,10],[15,17,11],[33,15,10],[23,11,10],[7,23,6],[26,24,9],[16,20,6],[36,22,6],[21,10,6]]) {
      crown(rect,x,y,r,colors)
    }
  })
}
for (const name of ['bush','berries']) {
  sprite(name, 20, 16, (rect) => {
    crown(rect, 6, 9, 6, leaf)
    crown(rect, 14, 10, 5, leaf)
    crown(rect, 10, 6, 5, leaf)
    if (name === 'berries') {
      for (const [x,y] of [[4,8],[9,4],[13,10],[16,7],[7,11]]) {
        rect(x,y,2,2,'bc3b48')
        rect(x,y,1,1,'ff9e73')
      }
    }
  })
}
sprite('lantern', 16, 32, (_, stamp) => stamp(2, 0, `
.....kk.....
....kllk....
....kttk....
...kkkkkk...
..kssssddk..
.kssmmssddk.
kkkkkkkkkkkk
.kwwwwllltk.
.kwwwwllltk.
.kwwwwllltk.
.ktlllltttk.
..kkkkkkkk..
...kddddk...
....kmkk....
....kmkk....
....kmkk....
....kmkk....
....kmkk....
....kmkk....
....kmkk....
....kmkk....
....kmkk....
....kmkk....
....kmkk....
....kmkk....
...ksmdkk...
...ksmdkk...
..kssdddkk..
..kkkkkkkk..`, {...wood,...leaf}))
sprite('shadow', 16, 6, (rect) => {
  rect(3,0,10,6,'243249')
  rect(1,1,14,4,'243249')
  rect(0,2,16,2,'243249')
})
// Wrap crowns around the texture so the woods tile seamlessly beyond the map.
sprite('forest', 64, 64, (rect) => {
  rect(0, 0, 64, 64, '182e3c')
  const shade = {d:'172e3c', s:'1c3c46', m:'214d50', l:'285957', h:'326958'}
  function wrap(x, y, w, h, color) {
    for (let i = 0; i < w; i++) rect((x+i+64)%64, (y+64)%64, 1, h, color)
  }
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 12) {
      const cx = x + roll(8), cy = y + roll(6), r = 6 + roll(5)
      crown(wrap, cx, cy, r, shade)
    }
  }
})
combatSprites()
regionArt()
wildlife()
headwaters()
// Touch controls use the same native pixels and palette as the game.
const controls = {
  wing: `..........k..
.........kwk.
......kkkwwk.
....kkwwwwwk.
..kkwwwwwwkk.
.kwwwwwwkksk.
kwwwwwkkssk..
kwwwwwwwwk...
.kwwwkkksk...
..kkwsssk....
....kkkk.....`,
  rush: `kk....kk.....
kwk...kwk....
kwwk..kwwk...
.kwwk..kwwk..
..kwwk..kwwk.
...kwwk..kwwk
..kssk..kssk.
.kssk..kssk..
kssk..kssk...
ksk...ksk....
kk....kk.....`,
  call: `...........w.
....kkk..w..w
...kwwwk..w.w
...kwkwk..w..
...kwwwkaaa..
...kwwk.....w
...kwwk..w..w
.kkkwwk...w..
kwwwwwk......
.kssssk......
..kkkk.......`,
  chart: `....kk....kk.
.kkkwwkkkkwwk
kwwwsswwwwssk
kwawsswwwwssk
kwwwsswwawssk
kwwwsswwwwssk
kwwwsswwwwssk
kwawsswwwwssk
kwwwsskkkkssk
.kkkkk....kk.`
}
for (const [name, drawing] of Object.entries(controls)) {
  sprite(name, 13, 11, (_, stamp) => stamp(0, 0, drawing, {k:'212139',w:'fff4d4',s:'98b4ca',a:'ff923c'}))
}

sprite('gateDown', 16, 24, (rect, stamp) => arch(rect, stamp, true))

// Recess the opening behind the posts and run the boards into the room.
const sideGate = [
  '...kkkkk........',
  '..klllllk.......',
  '.klttttrkk......',
  'kltrrrrbkklkkkkk',
  'ktbbbbbrkllttttk',
  'krkkkrrbkrrrrrbk',
  'kbknnkbrkkkkkkkk',
  'kbknnkbktttltttl',
  'kbknnkbkdddldddl',
  'kbknnkbkdddsddds',
  'kbknnkbkdddsddds',
  'kbknnkbkdddsddds',
  'kbknnkbkdddsddds',
  'kbknnkbkdddsddds',
  'kbknnkbkdddsddds',
  'kbknnkbkdddsddds',
  'kbknnkbkdddsddds',
  'kkknnkbkdddsddds',
  'kllkkklkkkklkkkk',
  'kttllllltllllllk',
  'krrtttttkrrtrrrk',
  'kbbrrrrbkbbbbbbk',
  'kbbbbbbrkkkkkkkk',
  '.kkkkkkk........',
]
for (const side of ['Left', 'Right']) {
  sprite('gate' + side, 16, 24, (_, stamp) => {
    const rows = side === 'Left' ? sideGate : sideGate.map(row => [...row].reverse().join(''))
    stamp(0, 0, rows.join(' '), { ...wood, n:'27233b', d:'edbb73', s:'d19259' })
  })
}

let arrow = [
  '...kk...',
  '..kwwk..',
  '.kwffwk.',
  'kwffffwk',
  'kkkffkkk',
  '..kffk..',
  '..kffk..',
  '..kkkk..',
]
for (const direction of ['Up', 'Right', 'Down', 'Left']) {
  for (const cleared of [false, true]) {
    sprite((cleared ? 'clearArrow' : 'arrow') + direction, 8, 8, (_, stamp) => {
      stamp(0, 0, arrow.join(' '), cleared
        ? { k:'143e38', w:'adffaf', f:'35e979' }
        : { k:wood.k, w:wood.w, f:wood.l })
    })
  }
  arrow = arrow.map((_, i) => arrow.map(row => row[i]).reverse().join(''))
}
save()
