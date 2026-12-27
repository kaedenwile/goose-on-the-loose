import { sprite, remap } from './atlas.mjs'

// Each row is ground / bright / half-tone / shadow / rim / shallows / pool / depths / wall / trim / accent.
const inks = {
  coast: 'edc785 fff0bb daac70 a46c53 8f5e4d 55cdb8 2892a0 236087 886051 e6ae76 ff8457',
  fen:   '739779 b7cb75 5e846d 3e6054 373e4c 32968e 215e6f 19374c 4e5152 9da27a f9bb59',
  vale:  'cf9a54 ffe291 b77d45 905247 713750 59988a 346f79 294863 744d56 ce9660 ee5036',
  keep:  '939ca2 d7d3b6 768692 546175 3e394e 399aa4 356489 263458 554858 af9582 f4ba5b',
  snow:  'd3e6f2 f7ffff b1d2e5 819fc6 52628a 74c5da 467ab0 324878 536081 b7d5ed 45928d',
  ash:   '666073 978799 534d61 40394c 2d263c bd604f 873f4a 48263e 483240 977077 ffad55',
}

export function regionArt() {
  for (const [zone, row] of Object.entries(inks)) {
    const [base, light, mid, low, edge, wet, pool, abyss, wall, cap, hot] = row.split(' ')
    const p = { b:base, l:light, m:mid, d:low, k:edge, s:wet, w:pool, a:abyss, c:cap, t:hot, r:wall, h:'fff4d2' }
    for (let v = 0; v < 6; v++) {
      sprite(zone + 'land' + v, 16, 16, (rect, stamp) => {
        rect(0,0,16,16,base)
        const x = (v*7)%10, y = (v*3)%8
        if (zone === 'coast') {
          stamp(x,y,'..llll.. ll....mm',p)
          stamp(9-x,9,'..lll. ll...m',p)
          if (v===2) stamp(8,9,'.ht. hhtt .dd.',p)
        }
        if (zone === 'fen') {
          stamp(x,y,'..l..m. d.m.dm. .dddm..',p)
          stamp(8-x,10,'..mmmmm mmddd..',p)
          if (v===4) stamp(2,7,'.tt. thtt .mm. ..d.',p)
        }
        if (zone === 'vale') {
          stamp(x,y,'...mm. .mm..m',p)
          stamp(8-x,10,'.l..t. ll.tt. .mmm..',p)
          if (v===0 || v===5) stamp(1,3,'t..m .tt. .md.',p)
        }
        if (zone === 'keep') {
          for (let j=0; j<16; j+=8) {
            rect(0,j,16,1,mid)
            rect(0,j+1,15,1,light)
            rect((v*3+j)%16,j,1,8,mid)
          }
          stamp(x,y+1,'..ml. ..m.. .mm.. m..m.',p)
          if (v===0) stamp(9,10,'..cc. .ctc. .mc..',p)
        }
        if (zone === 'snow') {
          stamp(x,y,'....ll llll.. .mm...',p)
          stamp(9-x,11,'..mmml mmm...',p)
          if (v===2) stamp(3,7,'..l.. .lhl. ..l..',p)
        }
        if (zone === 'ash') {
          stamp(x,y,'...dll .dd... d..d.. ....d.',p)
          stamp(9-x,11,'..ll. .dd.. d...d',p)
          if (v===3) stamp(3,1,'...r. ..rt. ..r.. .rd.. .r...',p)
        }
      })
    }
    for (let v = 0; v < 4; v++) {
      for (const deep of [false,true]) {
        sprite(zone + (deep ? 'deep' : 'water') + v,16,16,(rect,stamp)=>{
          rect(0,0,16,16,deep ? abyss : wet)
          const sea = deep ? pool : 'adf7ee'
          rect(v*3, 2+v,4,1,sea)
          rect(10-v*2,10+v,6,1,deep ? pool : wet)
          if(zone==='ash') stamp(4,7,'..tt... tt..th. ...tt..',p)
          if(zone==='snow') stamp(3,7,'...hll.. .lllll.. ..ll....',p)
          if(zone==='fen') stamp(8,9,'..mm.. .msmm. .dddm.',p)
          if(zone==='coast' || zone==='vale' || zone==='keep')
            rect(10-v*2,11,4,1,deep ? pool : '8bd6cf')
        })
      }
      sprite(zone+'stone'+v,16,16,(rect,stamp)=>{
        rect(0,0,16,16,edge)
        const heights = zone === 'keep' ? [6,5,5] : [5,6,5]
        let y=0
        for (const h of heights) {
          const split=4+(y*3+v*5)%9
          for (const [x,w] of [[0,split],[split,16-split]]) {
            rect(x,y,w-1,h-1,wall)
            rect(x,y,w-2,h-3,low)
            rect(x+1,y,w-3,1,cap)
          }
          y+=h
        }
        if (zone === 'snow') stamp(0,0,'llllllllllllllll bbblllbbbbbbbbll .b..b...b.....b.',p)
        else if (zone === 'coast') stamp(1,0,'...ll.. .clccl. .rrdd..',p)
        else if (v===0) stamp(3,2,'..c.. .ctc. ..c..',p)
      })
    }
    // Special surfaces are painted on top of the local ground.
    sprite(zone+'patch',16,16,(rect,stamp)=>{
      if (zone==='snow') {
        rect(0,0,16,16,'91cce3')
        stamp(0,0,`
......llll...w..
.....ll.........
....ll..........
...ll...........
..ll...........l
..l.......m...ll
.......mmm...ll.
......m.....ll..
.....m.....ll...
....m.....ll....
...m.....ll.....
........ll...l..
.......ll..lll..
......ll...ll...
.....ll.........
....ll..........`,p)
      }
      else if (zone==='vale') {
        rect(1,2,14,12,low)
        rect(0,4,16,8,mid)
        for(let j=0;j<6;j++) stamp((j*7)%12,2+(j*5)%10,'.ll. tttt .md.',p)
      } else if (zone==='keep') {
        rect(1,1,14,14,edge)
        rect(2,2,12,12,low)
        stamp(3,3,'....tt.... ...t..t... ..t.tt.t.. .t.t..t.t. t.t....t.t t.t....t.t .t.t..t.t. ..t.tt.t.. ...t..t... ....tt....',p)
      } else if(zone==='ash') {
        rect(0,2,16,12,edge)
        rect(1,0,14,16,edge)
        stamp(0,1,'...rt...r....... ....tr..rt...... ....tr...tr..... .....t..rt...... ......trt....... ...r...t........ ...tr.rt.....rr. ....tthr....rt.. ...rt..tt..tt... ..rt....tttt.... ..r.....tr...... ........tr...... .......rt....... ......rt........',p)
      } else if (zone==='coast') {
        stamp(0,3,'....cc......cc.. ..cccccccccccc.. .llllllbbbbbbbc. ................ ..lll..lllll.... ....llllll...... ......ccccc..ll. ...bblllllll.... ..llll.....llll.',p)
      } else {
        stamp(0,2,'.mm..mmm...mmm.. mmdmmmmmmmmmmmm. mddddrrddddddmmm .drrrddddrrrddd. dddrrrddddddddd. dddddddrrddddddd ddddrddddrrrddd. .dddddrrrdddddd. ..mmmdddrrdddm.. ..mmmmmmmdmmm...',p)
      }
    })

    sprite(zone+'tree', 40, 49, (rect,stamp)=>{
      const green = { ...p, k:'283246', d:'305459', m:'397065', l:'5c9974', u:'81bb74' }
      if(zone==='vale') Object.assign(green,{ d:'883544',m:'c45135',l:'ef8335',u:'ffc14c' })
      if(zone==='fen') Object.assign(green,{ d:'1c4145',m:'236059',l:'3d8a6b',u:'90b968' })
      if(zone==='snow') Object.assign(green,{ d:'3b516d',m:'447889',l:'a2ceda',u:'f2ffff' })
      if(zone==='ash') Object.assign(green,{ d:'3f3247',m:'7a3841',l:'c4513b',u:'ff9848' })
      rect(16,20,8,26,edge)
      rect(18,25,3,20,'905442')
      rect(12,44,16,2,edge)
      rect(9,46,21,1,edge)
      if(zone==='keep' || zone==='ash') {
        for (let i=0;i<4;i++) {
          const y=34-i*9
          rect(11,y,18,10,edge)
          rect(13,y,13,9,wall)
          rect(14,y,3,8,cap)
          rect(19,y,3,8,low)
          rect(11,y,18,1,cap)
        }
        rect(8,3,24,5,edge)
        rect(9,3,22,2,cap)
        rect(7,43,26,4,wall)
        rect(8,43,24,1,cap)
        stamp(16,16,'...tt... ..thht.. .tthhtt. ttthhttt .tthhtt. ..thht.. ...tt...',p)
      } else {
        for (let tier=0;tier<4;tier++) {
          const half=18-tier*3, base=40-tier*8
          for(let j=0;j<14;j++){
            const span = 2 + Math.floor(j*(half-2)/13)
            for(let x=-span;x<=span;x++){
              const serration = (x*x+3*tier+41)%5
              const color = j < 5 || (j<7 && x<0) ? 'u' : j < 9 ? 'l' : j<12 ? 'm' :'d'
              rect(20+x,base-13+j-Math.floor(serration/3),1,1,green[color])
            }
          }
        }
        if (zone==='coast') {
          for(let i=0;i<13;i++) {
            const x=(i*7)%28+6,y=19+i%4*5
            rect(x,y,2,3,'f18f47')
            rect(x,y,2,1,'ffdf7e')
          }
        }
      }
    })
    sprite(zone+'detail', 16, 16, (_,stamp)=>{
      const plants = {
        coast:'......hh... ..l..hch... .lhl.hch... ..c..ccc... ....rr.....',
        fen:'.....t.... ..t..t..l. ..r..d.lm. .ld..d.m.l l.md.dmm.m .mddddm.m. ..dmdmdd..',
        vale:'...ttt.... ..thhtt... .tttttt..t .rrrrrr.tt ...hh...rr ..lhhl..h. .mmddmmmmd',
        keep:'..ll.... .lbbll.. .ccmdc.. ..dd..cl ...m.dd.',
        snow:'....l.... ..lll.... ..cll..l. .wccl.ll. .wwwwccc. ..dddddd.',
        ash:'.....t.... ..r.tht... .rt.rhr..r .tr.rtr.rt .trrrtrrrr ..kkkkkkk.'
      }
      stamp(3,6,plants[zone],p)
    })
    // Preserve the existing edge masks and neighboring tile alignment.
    remap(zone, /^(bank|grove|drop|quay|footing|forest|bush|berries|oak|maple|bench|lantern|shadow)/, (color,name) => {
      if (color === '98cf68') return base
      if (name.startsWith('bank')) {
        if (color==='75aa51') return mid
        if (color==='91633d') return low
        if (color==='f3cc80') return cap
        if (color==='b5edcb') return light
      }
      const rgb = [0,2,4].map(i=>parseInt(color.slice(i,i+2),16))
      const value = (rgb[0]+2*rgb[1]+rgb[2])/4
      const palette = name==='forest' || name.startsWith('grove')
        ? ['192336',edge,wall,low] : [edge,wall,low,mid,cap,light]
      return palette[Math.min(palette.length-1,Math.floor(value/ (name==='forest'||name.startsWith('grove') ? 28 : 44)))]
    })
  }
}
