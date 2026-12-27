import { sprite, remap } from './atlas.mjs'

const ink = {
  k:'261e35', d:'392f48', s:'5a4250', m:'8b737d', l:'d9b995', w:'fff3d5',
  g:'637b50', t:'9db345', y:'ffcb51', r:'bf4634', o:'ff823e', e:'ff4538',
  b:'486996', a:'80cdd3', p:'ab68b4', f:'f299cb', i:'d6f8ff', h:'ffffff',
}
const beasts = {
  wolf: `
.......k.....k...............
......kmk...kmk...............
.....kllmkkkmkk..............
....kmmmmmmlmsk.........kkk..
...klmmlmmlmmsskkkkk...kmmmk.
...kmykmmykmssmlllmmkkkmllmsk
..kkkdsmmskssmmmmmmmskmmmskk.
.kllmmmlmlldmmmmmmsmmsmskk...
kkwwwwwwllllmmmmsssssssk.....
kkkkwwwllmmssssssssssdk......
....kwwlmmsddssssssddk.......
.....klmmmdddsddddddk........
......kkkddddddkkkkk.........
.........kkkkkk..............`,
  mink: `
....kk...kk.................
...klskkklsk................
..klmmrrrmrk................
..ksksskskskkk..............
.kllklllkllkrrkkkkkkkk..kkk.
kkwwkkkwwllrrrrrrrmrrkkkrlk.
kllwwwwwllrrrrrrrrrrrrrrsk..
.kkklllrrssssrrssssssdkkk...
....kssssddsssssddddkk......
.....kkkkkkkkkkkkkkk........`,
  crab: `
..kk..k............k..kk..
.kolk.krk........krk.klok.
kollkkork........krokkllok
kooooorak..kk.kk.karoooook
.krrrakk..kwk.kwk..kkarrk.
..kkkorkk.kkk.kkk.kkrokk..
....krkkkoolllloookkkrk...
...kkorkorrrrrrrrrokrokk..
..krkkkrrroooooorrrrkkkrk.
.kokkkkrrraaaaaaaarrrkkkok
.kkkrkkkaallllllaakkrkk.kk
..kok..kkkkkkkkkkkk.kok...
..kk.................kk...`,
  tortoise: `
.........kkkkkkkk.......
.......kktlltttttkk.....
......ktlglgggggttgk....
.....ktgglgkgkgkgttgk...
.....kggggkgggggkgggk...
..kkkkdkgggkkkkkggggdk..
.kttttdkggkgggggkgggdk..
ktwktgtkkkkgggggkkkkkkk.
ktkkgggdkggkkkkkgggkkgtk
kgggggdkgggggggggggggkk.
.kkkkkkllllllllllllllk..
......kssssssssssssssk..
.......kkkkkkkkkkkkkk...`,
  heron: `
........kkkkkk......
......kkiiwwwwkk....
....kkwwkkykdwwwkkk.
..kkkkyyykkkabbbkk..
kkoyyyyyyykakkkkk...
..kkkkkkkkkak.......
..........kwk.......
..........kwk.......
..........kwk.......
..........kwk.......
........kkwak.......
.......kwwak........
......kwwak....kkkk.
......kwaakkkkkwwkkk
......kiwaaaaiiwwbk.
......kwiiaaabbwbk..
.......kwwiiaabkk...
........kkwwakk.....
..........kkk.......
..........kok.......
..........kok.......
..........kok.......
.........kook.......
........kkkkk.......`,
  hawk: `
...........kk.............
..........krkk............
.......kkkorrrkk..........
.....kkwyykkrrrkk.........
....kooykykkwwwrrk........
.....kkkwwwlrrrrrk........
.......kklllmrrak.........
.......klmllrrrak.........
......kllmllrraask........
......kkllllaaasskk.......
........klllaasssssk......
........kkookkkwwsssk.....
.........kkk...kkkkkk.....`,
  moth: `
.........k..k.........
.k......k....k......k.
kfk.....k....k.....kfk
kffkk....kkkk....kkffk
kfpppkk.kykkyk.kkpppfk
kpppffkkkppppkkkffpppk
kppwwpppkddddkpppwwppk
.kpwwpppkppppkpppwwpk.
..kppppkdkyykdkppppk..
...kkkkpkkppkkpkkkk...
..kffppkkkyykkkppffk..
.kfpppk..kppk..kpppfk.
.kpppk....kk....kpppk.
..kkk............kkk..`,
  newt: `
....kkkkk.................k..
...krllork.............kkkok.
..kroooorrkkkkk.......koook..
.krykoooykrlllrkkk..korrrk...
krokroookrrooooorrkkrrrkk....
krrrrrrrraaooooorrrrakk......
.kllllllaaaraaraaakk.........
..kkkkkkssaaaaassk...........
........kkkkkkkkk............`,
}
export function wildlife() {
  const colors = { ...ink, c:'de8351', n:'6a4b46' }
  for (const [name, stamp] of Object.entries(beasts)) {
    const lines = stamp.trim().split(/\s+/)
    const width = Math.max(...lines.map(l => l.length)) + 4
    for (let v = 0; v < 4; v++) {
      const foot = [0,1,0,-1][v], bob = v%2
      sprite(name+v, width, lines.length + (name==='heron' ? 2 : 5), (rect, put) => {
        if (name === 'hawk') {
          const wing = [0,3,7,3][v]
          for (let i=0;i<9;i++) {
            rect(i,wing+i,4,3,colors.k)
            rect(width-i-4,wing+i,4,3,colors.k)
            rect(i+1,wing+i,2,2,colors.m)
            rect(width-i-3,wing+i,2,2,colors.m)
          }
        }
        if (!['hawk','moth','crab','heron'].includes(name)) {
          const stride = name==='newt' ? 2 : 1
          for (const sign of [-1,1]) {
            const x = Math.floor(width*0.46) + sign * (Math.floor(width/5) + foot*stride)
            const y = lines.length - 3 + bob
            rect(x, y-2, 4, 4, ink.k)
            put(x,y+1, 'kssk kssk kddk kkkk',colors)
          }
        }
        const sway = name === 'moth' ? 2 + foot : 2
        put(sway,bob+(name==='hawk'?3:0),stamp,colors)
        if (name === 'heron' && foot) rect(10+foot*2,20,1,5,ink.o)
      })
    }
  }
  // Remap the original three cycles at native resolution for veteran coats.
  const colorsByRank = [
    ['232136','3c4559','647991','88a9c2','bcd6dd','eeffff'],
    ['1c1728','38283b','653448','a24241','ec723b','ffcc69']
  ]
  for(const [i,palette] of colorsByRank.entries()) {
    remap(i ? 'iron' : 'grey', /^(vixen|snake|hog)[0-3]$/, color => {
      const [r,g,b] = [0,2,4].map(k=>parseInt(color.slice(k,k+2),16))
      if (r>240 && g<100) return 'ff4527'
      return palette[Math.min(5,Math.floor((r+g+b)/126))]
    })
  }
  sprite('spike',9,9,(_,put)=>put(0,0,'...kkk... ..ktttk.. .ktwwttk. ktwwttttk ktttttttk ktttttttk .ktttttk. ..ktttk.. ...kkk...',ink))
  sprite('nest',28,21,(rect,put)=>{
    for (let row = 0; row < 10; row++) {
      const w=Math.round(12*Math.sin((row+1)*Math.PI/11))
      rect(14-w,10+row,w*2,1,ink.k)
      rect(15-w,10+row,w*2-2,1,row%2 ? ink.l : ink.s)
    }
    for(const [x,y] of [[4,6],[16,6],[10,3]]) put(x,y,'...kkk.. ..kwwwk. .kwhhwwk .kwhhwwk kwwwwwwk kwwwwllk .kllllk. ..kkkk..',ink)
    put(1,12,'k..llll....ss....ll....sk .sssssllllssllssssllllss. ...ss..sssllllls..sss....',ink)
  })
  sprite('sluice',32,36,(rect,put)=>{
    for(const x of [1,25]) {
      rect(x,5,6,31,ink.k)
      rect(x+1,6,4,27,ink.s)
      rect(x+1,7,2,25,ink.l)
    }
    rect(0,5,32,5,ink.k)
    rect(1,5,30,2,ink.l)
    for(let i=0;i<4;i++){
      rect(7,11+i*5,18,5,ink.d)
      rect(7,11+i*5,18,3,ink.m)
    }
    put(12,0,'..kkkk.. .kyyyyk. kyywwyyk kywkkwyk kywkkwyk kyywwyyk .kyyyyk. ..kkkk..',ink)
    put(11,16,'....i.... ...iai... ..iai.... .iaaai... iaaaaaiii ..iaai... ...ii.... ...i.....',ink)
  })
  sprite('feather',11,13,(_,put)=>put(0,0,'.kkkk...... kiiaakk.... .kiiiaak... .kiiiaiak.. ..kaiaaak.. ...kaaiak.. ....kaiaak. ....kaaiak. .....kkiak. .......kak. ........kk. .........k.',ink))

  // A bronze crest and broken helmet make the phase changes legible even
  // in a still frame. Plates shear off as the dam gives way.
  for (let phase=1; phase<=3; phase++) {
    for (let v=0; v<4; v++) {
      sprite('ridge'+phase+v,30,25,(rect,stamp)=>{
        const up=v%2
        const p={ ...ink, a:'393143', b:'6b5864', l:'bb9670', t:'e4b363', w:'ffe299', e:'fa6138' }
        if(phase===1) stamp(4,5+up,`
......kkkaakk.
.....kbttllabk
....kbtbbaaabk
...kblbaakkak.
..kblaakk..k..
..kwwkk.......
.kkkka........`,p)
        for(let index=0;index<4-phase;index++){
          const x=12+index*4
          stamp(x,3+up+index,'.kk.. kttk. klbbk kbabk kbabk .kak. ..k..',p)
        }
        if(phase>1) stamp(8,6+up,'...e....... ..eo..e... ..e..ee... .eyee.... .e.e.... ..ee.... ...e....',p)
        if(phase===3) {
          stamp(16,3+up,'.e...e.. ..o.o... ...ey..e ..eeoeo. .e.e.... ...e....',p)
          rect(5,10+up,3,1,'ffdb64')
        }
      })
    }
  }
}
