import { sprite } from './atlas.mjs'

const fur = {
  k:'342338', s:'673744', a:'a34635', r:'cf572f', o:'ef8032', l:'ffae46',
  f:'f2c584', w:'fff6d7', h:'ffffff', t:'86634c', n:'503845', m:'b48150',
  b:'37334a', g:'54506a', d:'292539', v:'847788', e:'ff4741', y:'ffdf4a'
}

// In each pose the front and back paws move in opposition.
function legs(stamp, x, y, gap, phase, palette) {
  const swing = [0, 2, 0, -2][phase]
  for (const side of [-1, 1]) {
    const base = side < 0 ? x : x + gap
    const foot = base + side * swing
    stamp(base, y, 'knnk knnk kkkk', palette)
    stamp(foot, y + (side * swing > 0 ? 1 : 2), 'knnk kkkk', palette)
  }
}

export function combatSprites() {
  for (let phase = 0; phase < 4; phase++) {
    const up = phase % 2
    sprite('vixen' + phase, 30, 19, (_, stamp) => {
      legs(stamp, 8, 14, 10, phase, fur)
      stamp(0, up, `
....k......k..................
...krk....krk.............kk..
...kwrkkkkrwk............khwk.
...klroooorkk...........khwwk.
..klooooolook..........kwwwwk.
..kookoookookkkkkkkkkkkloork..
.kwwkwoookwwroolllooooooork...
.kwwwooolwwwroooolooooooak....
kkwwwwrwwwwwroooooooooork.....
kkwwwwwwwwffrrrrrrrrrrak......
..kkkwwwfffrrrrraaaaakk.......
.....kwwwwffrrraaaassk........
......kwwwfffffaaaassk........
.......kkksssssssskkk.........
..........kkkkkkkk............`, fur)
    })

    sprite('snake' + phase, 20, 19, (_, stamp) => {
      const colors = { ...fur, a:'245248', r:'47834a', o:'82b849', l:'bfdf5c' }
      stamp(1, 8, `
................kk.
...............klk.
..............krak.
.....kkkkkkkkkrrk..
..kkklllooorrrakk..
.korrroooaaarrrrok.
krokkkaaaaaakkraark
kraarrrrrrrrrraaaak
.kaaaaaaaaaaaaaaak.
..kkkkkkkkkkkkkkk..`, colors)
      stamp(2 + [0, 1, 2, 1][phase], 1 + up, `
..kkkkkkk....
.kllllllok...
klooooooork..
koykrooykrk..
krokrrororak.
.krrrrraaak..
..kfflffak...
...klllak....
...klffak....
...klllak....
..kroooaak...`, colors)
      if (phase === 2) stamp(0, 7, 'c.c .cc ..cc', { c:'ff4660' })
    })

    for (const chief of [false, true]) {
      const colors = chief ? { ...fur, t:'908695', m:'675e71', r:'4b465e', a:'39364c', s:'262336' }
        : { ...fur, t:'cc9462', m:'9e624c', r:'7a4541', a:'5a3641' }
      sprite((chief ? 'tusk' : 'hog') + phase, 30, 23, (_, stamp) => {
        legs(stamp, 8, 18, 13, phase, colors)
        stamp(0, up, `
.............k...k............
.........k.kkmkkkmkkk.........
........kmmmtttttttttkkk......
......kkmtttmmmmmmmmmmttk.....
....kkmtttmmmmmrrrmmmmmmmk....
...kkkmmmrkkrrrrrrrrrrrmmrk.kk
...krkkrrkmmkrrrrrrrrrrrrakkak
...krrmrrkrkkrrmrmrrmrrrraakk.
..krrrrrrrkkrrrrmrrmmrrrraak..
..krrkkrrrrrrrrrrrrrrrraaaak..
..kakyekrrrrrrraaaaaaaaasssk..
.kkasskkkkrrraaaaaaasssassk...
kfffffkmrrrraaaaasssssssssk...
kpppppkwaaaaassssssssssssk....
kpkpkpkkwwwwkaasssssssssk.....
kpppppkakwwkaassskkkksssk.....
.kkkkkasakkssskkk....kkk......
.....kkkkkkkkk................`, { ...colors, p:'d68365' })
        if (chief) stamp(3, 9 + up, '.........kwk .........kwk ........kwfk ........kwfk .......kwwk. .....kkwwfk. ...kkwwwfk.. ..kwwffkk... ...kkkk.....', colors)
      })
    }
  }
  sprite('life', 11, 10, (_, stamp) => stamp(0, 0, `
.kkkk.kkkk.
kwwcckcccck
kwccccccack
kcccccccaak
kcccccccaak
.kccccaaak.
..kccaaak..
...kaaak...
....kak....
.....k.....`, { k:'39283b', w:'ffecad', c:'ff5c56', a:'cb3345' }))
  sprite('seeker', 9, 9, (_, stamp) => stamp(0, 0, `
....k....
...klk...
..klplk..
.klpwplk.
klpwwwplk
.kvpwpvk.
..kvpvk..
...kvk...
....k....`, { k:'29154c', l:'dcbdff', p:'8431ff', w:'fffaff', v:'5622c2' }))
  sprite('venom', 7, 7, (_, stamp) => stamp(0, 0, '.kkkkk. kllloom klwwlok kllyook koooork korrrrk .kkkkk.', { ...fur, m:'492d51', o:'b44997', l:'fa84c4', r:'8e3b81' }))
  sprite('heartDrop', 11, 10, (_, stamp) => stamp(0, 0, '.kkkk.kkkk. kwwcckcccck kwccccccack kcccccccaak kcccccccaak .kccccaaak. ..kccaaak.. ...kaaak... ....kak.... .....k.....', { k:'fff3c5', w:'ffedcf', c:'ef4943', a:'bd3548' }))
}
