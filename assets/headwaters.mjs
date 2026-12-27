import { sprite } from './atlas.mjs'

// Low sun, exposed floodplain, a single closed cut in the dam.
export function headwaters() {
  const ramp = ['393659','624877','986083','d37a7a','f19a73','ffb679','ffcf8a','ffdc99']
  const rock = ['bb7074','98566b','694561','4e405d','3f3952','302e49','21243b','14192d']
  let state = 477
  function rand(n) {
    state = (Math.imul(state,1664525)+1013904223)>>>0
    return Math.floor(n*state/4294967296)
  }
  sprite('headwaters',416,234,(rect,stamp)=>{
    for(let i=0;i<8;i++) rect(0,i*16,416,20,ramp[i])
    for (let i=0;i<55;i++) {
      const x=rand(416), y=rand(96)
      rect(x,y,rand(38)+8,1,ramp[Math.min(7,Math.floor(y/16)+1)])
    }
    for(let j=-35;j<=35;j++) {
      const span=Math.round(Math.sqrt(35*35-j*j))
      rect(308-span,79+j,span*2,1,j<10?'fff3bc':'ffe697')
    }
    for (let i=0;i<13;i++) {
      const x=rand(180)+220, y=rand(78)+11
      const w=rand(25)+6
      rect(x,y,w,2,'ffa978')
      rect(x+8,y-2,w/2|0,2,'ffa978')
      rect(x-4,y+2,w+11,1,'ffdf9b')
    }
    function peaks(points, color, snow) {
      let jitter=0
      for(let j=1;j<points.length;j++){
        const [x,y]=points[j-1], [end,b]=points[j]
        for(let i=x;i<end;i++){
          jitter=Math.max(-3,Math.min(3,jitter+rand(3)-1))
          const top=Math.round(y+(b-y)*(i-x)/(end-x))+jitter
          rect(i,top,1,210-top,color)
          if(snow && top<94) {
            rect(i,top,1,Math.max(1,Math.floor((94-top)*0.5)+rand(4)),b>y?'eb937d':'ffd59c')
            if(rand(5)===0) rect(i,top+10,1,4,'eda08a')
          }
        }
      }
    }
    peaks([[0,93],[69,47],[118,91],[168,65],[215,108],[259,57],[268,62],[304,20],[315,41],[322,36],[375,106],[416,58]],rock[0],true)
    peaks([[0,77],[80,66],[159,103],[204,77],[252,114],[294,91],[342,113],[404,54],[416,74]],rock[1])
    peaks([[0,80],[122,91],[167,73],[245,123],[272,128],[335,112],[416,72]],rock[2])
    // Reservoir and gatehouse built into the ridge.
    rect(196,123,189,48,'da7866')
    for(let i=0;i<130;i++) rect(208+rand(169),124+rand(37),rand(14)+1,1,rand(2)?'fca274':'96566b')
    for(let i=0;i<19;i++){
      const x=229+i*7,y=135-Math.abs(i-9)
      rect(x,y,8,30,rock[5])
      rect(x,y,8,1,rock[0])
      rect(x,y+2,6,25,rock[3])
    }
    for(const x of [252,278,298,326]){
      rect(x,111,10,45,rock[5])
      rect(x+1,111,3,42,rock[2])
      rect(x-1,110,12,3,rock[4])
      rect(x-1,109,12,1,rock[0])
      for(let i=0;i<4;i++)rect(x+i*3-1,106,2,3,rock[4])
      rect(x+4,113,2,4,'ffb461')
    }
    rect(288,123,10,32,rock[7])
    for(let i=0;i<6;i++)rect(288,130+i*4,10,1,rock[1])
    rect(0,154,416,80,'8f5867')
    for(let i=0;i<110;i++)rect(100+rand(316),155+rand(47),1+rand(25),1,'d27c68')
    // Trace the last trickle back down the valley.
    for(let y=0;y<58;y++) {
      const x=Math.round(293 + Math.sin(y*0.16)*y*.73 - y*.5)
      const w=1+Math.floor(y/2)
      rect(x-w,154+y,w*2,1,'57465c')
      rect(x-w,154+y,w*2-2,1,'ef9176')
      if(y%3===0)rect(x,154+y,w+3,1,'ffd58e')
    }
    function fir(x,y,h,color) {
      rect(x-1,y-h,3,h,color)
      for(let i=0;i<h*0.86;i++){
        const w=Math.floor((0.5+((i*5/h)%1)*0.5)*i*0.33)
        rect(x-w,y-h+i,w*2+1,1,color)
      }
    }
    for(let pass=0;pass<3;pass++){
      for(let x=0;x<416;x++){
        const y=Math.round(164+pass*22-Math.abs(x-298)*0.38+Math.sin(x/19)*6)
        rect(x,y,1,234-y,rock[4+pass])
        if(!rand(4))fir(x,y+5,4+rand(6+Math.floor(Math.abs(x-298)/6)),rock[4+pass])
      }
    }
    for(let i=0;i<120;i++) {
      const x=rand(416), y=222-rand(19)-Math.floor(Math.abs(285-x)*0.13)
      rect(x,y,2,36,rock[7])
      rect(x-1,y+4,1,13,rock[7])
    }
    rect(0,221,416,16,rock[7])
    for(const [x,y] of [[240,38],[227,31],[254,29],[334,59],[355,47],[373,56]]) {
      stamp(x,y,'kk......kk ..kk..kk.. ....kk....',{k:rock[4]})
    }
    // A lone Canada goose, looking up the valley.
    stamp(215,158,`
.........................kkkk...
........................kwwkkk..
........................kkwkkokk
........................kwwkk...
........................kkwk....
........................kkwk....
........................kkwk....
........................kkwk....
........................kkwk....
.......................kkwwk....
..........kkkkkkkkkkkkkkwwwk....
....kkkkkknnnnmmnnnnnnkwwwwk....
.kkknnnnnnmmmmnnnnnnssswwwwk....
kkknnnnnnsssssssssssssswwwwk....
...kkkwwwwwwwwmmmmmmmllwwwk.....
.....kkwwwwmmmnnnnnnnnllwk......
.......kkknnnnnnnnnnkkkkk.......
.........kkkkkkkkkkkk...........
............kk...kk.............
............kk...kk.............
...........kk....kk.............
..........kk.....kk.............
........kkkk...kkkk.............
`, {k:'1b1a30', w:'ffe1a0',o:'ef985e',l:'c08774',m:'966772',s:'45314b',n:'66435a'})
    // Stepped silhouettes soften the fade at the left edge.
    for(let x=0;x<225;x++){
      const h=Math.floor(20+Math.sin(x/30)*6+(202-x)*0.35)
      rect(x,234-h,1,h,rock[7])
    }
  })
}
