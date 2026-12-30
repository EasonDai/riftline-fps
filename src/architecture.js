import * as T from 'three'
import {group,mesh,box,rod,surface,batch,seeded,canvasMap} from './geometry.js'
import {shade,signMap} from './yard.js'

const iron=0x323d46,zinc=0x89959d,amber=0xf5ab39,teal=0x206375,wood=0x794329

export function architecture(root,m,level) {
  const rand=seeded(4971)
  const {solids,id}=level
  const desert=id==='sand',city=id==='sky'
  const geo=group(root),detail=group(root),distance=group(root)
  const whiteLight=new T.MeshBasicMaterial({color:new T.Color(1.7,2.4,3.8)})
  const blue=new T.MeshBasicMaterial({color:new T.Color(.07,1.34,2.96)})
  const red=new T.MeshBasicMaterial({color:new T.Color(4,.18,.04)})
  const tile=signMap(city?'AURORA':'DOCK  06','#102f3b','#f2e7cb',1024,211)
  const symbol=signMap('▲','transparent','#f7a940',256,256)
  const numeral=signMap(city?'82':'06','transparent','#ece9d2',512,448)
  const warning=signMap('⚠  CAUTION','#f8b239','#171d20',512,97)
  const banner=signMap('  ▰   NORTHSTAR','transparent','#f6efd6',1024,200)
  const arrows=signMap('❯  ❯  ❯','transparent','#ffb544',512,190)
  function paint(g,color,...args) {
    const b=box(g,m.paint,...args)
    b.userData.tint=color
    return b
  }
  function line(g,color,a,b,r=.04,n=7,top=r){
    const t=rod(g,m.paint,a,b,r,n,top)
    t.userData.tint=color
    return t
  }
  function pipe(g,points,r,color) {
    const b=mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),26,r,7,false),m.paint)
    b.userData.tint=color
    return b
  }
  function faces(g,b,fn) {
    for(let i=0;i<4;i++) {
      const pivot=group(g)
      pivot.rotation.y=i*Math.PI/2
      fn(group(pivot,0,0,(i%2?b.w:b.d)/2),i%2?b.d:b.w,i)
    }
  }
  function panel(g,b) {
    const {w,h,d}=b
    faces(g,b,(f,width,i)=>{
      if(b.kind==='container'){
        for(let x=-width/2+.24;x<width/2-.16;x+=.32)paint(f,b.tint,x,h/2,.016,.166,h-.18,.063)
        if(width>4)surface(f,banner,-.25,h/2,.079,4.61,.91)
        else for(const x of [-.97,-.19,.19,.97])line(f,zinc,[x,.14,.08],[x,h-.14,.08],.034)
      }
      for(const y of [.071,h-.071])paint(f,iron,0,y,.024,width,.14,.065)
      for(const s of [-1,1]){
        paint(f,iron,s*(width/2-.064),h/2,.026,.13,h,.078)
        for(const y of [.17,h-.17])paint(f,desert?wood:amber,s*(width/2-.07),y,.065,.114,.11,.015)
      }
      if(b.kind==='vent'){
        paint(f,iron,0,h*.5,.029,width-.32,h*.67,.061)
        for(let y=.26*h;y<h*.8;y+=.1)paint(f,zinc,0,y,.065,width-.43,.04,.063).rotation.x=.33
      }
      if(b.kind==='crate'){
        for(const v of [-1,1]) {
          const slat=paint(f,desert?wood:iron,0,h*.5,.022,.081,Math.hypot(width-.22,h-.22),.06)
          slat.rotation.z=Math.atan2(width-.22,h-.22)*v
        }
        if(!desert&&i%2===0)surface(f,warning,0,h*.68,.086,.79,.162)
      }
    })
    if(b.kind==='vent')for(const s of [-1,1]){
      const x=s*w*.234,r=Math.min(d*.34,w*.19)
      line(g,iron,[x,h,0],[x,h+.044,0],r,18)
      for(let j=0;j<7;j++)paint(g,zinc,x,h+.051,0,r*1.98,.016,.028).rotation.y=j*Math.PI/7
    }
  }

  const sandPalette=[0xffd69a,0xe6a66f,0xf6c48c,0xcc865e,0xffe6be,0xe3b486]
  const glaze=new T.MeshStandardMaterial({roughness:.48,map:canvasMap(1024,128,(c,w,h)=>{
    c.fillStyle='#13606d';c.fillRect(0,0,w,h)
    c.fillStyle='#dab86d'
    for(const y of [6,17,105,117])c.fillRect(0,y,w,4)
    for(let i=0;i<16;i++){
      c.save();c.translate(i*64+32,64)
      for(let j=0;j<2;j++){c.rotate(Math.PI/4);c.fillRect(-21,-21,42,42)}
      c.fillStyle='#225159';c.fillRect(-13,-13,26,26)
      c.restore()
    }
  })})
  function villa(g,b) {
    const {h}=b
    faces(g,b,(f,w,i)=>{
      paint(f,0xd39865,0,h-.19,.06,w+.18,.29,.26)
      paint(f,0xb68457,0,.25,.034,w,.46,.095)
      if(w<2.1)return
      surface(f,glaze,0,h-.49,.033,w-.08,.29)
      for(let j=0;j<w/1.26;j++)paint(f,wood,-w/2+.3+j*1.26,h-.35,.145,.146,.126,.316)
      const n=Math.max(1,Math.floor(w/2.5))
      for(let j=0;j<n;j++){
        const x=-w/2+(j+.5)*w/n
        const large=i%2===0&&j===0
        const y=large?1.32:1.75,hh=large?2.48:1.24,ww=large?1.51:1.07
        paint(f,0x431f15,x,y,.041,ww+.2,hh+.14,.094)
        paint(f,rand()>.42?teal:0x77412b,x,y,.088,ww,hh,.066)
        const arr=large?9:5
        for(let k=0;k<arr;k++)paint(f,0x392f21,x+(k/(arr-1)-.5)*ww*.93,y,.13,.022,hh,.032)
        for(const s of [-1,1])paint(f,0x29251f,x,y+s*hh*.31,.142,ww,.073,.04)
        if(hh<2)paint(f,0xad7550,x,y-hh*.53,.149,ww+.36,.117,.298)
        if(h>4.5){
          const cy=h-1.6
          paint(f,wood,x,cy,.084,1.27,1.39,.16)
          paint(f,0x211c18,x,cy,.159,1.07,1.22,.04)
          for(let k=-3;k<=3;k++)paint(f,0xa2734c,x+k*.143,cy,.184,.038,1.19,.044)
          paint(f,wood,x,cy-.65,.24,1.33,.102,.41)
        }
      }
      if(w>5&&h>4&&i%2===0){
        const shade=group(f,0,3.38,.05)
        shade.rotation.x=.24
        for(let k=0;k<14;k++) {
          const x=(k-6.5)*w/15,color=k%2?0xa13d23:0xefe0b3
          paint(shade,color,x,0,.79,w/15,.035,1.59)
          paint(shade,color,x,-.11,1.57,w/15,.21,.058)
        }
        for(const s of [-1,1])line(f,wood,[s*w*.442,2.5,.04],[s*w*.442,3.02,1.51],.043)
      }
    })
  }
  function core(g,b) {
    faces(g,b,(f,w)=>{
      for(let j=0;j<w/.42;j++)paint(f,iron,j*.42-w/2,.5*b.h,.038,.057,b.h,.089)
      for(const h of [0,3.2,6.4]) {
        paint(f,0x273b4d,0,h+1.36,.06,w-.3,2.72,.085)
        const col=h===0?amber:teal
        paint(f,col,0,h+1.37,.103,w-.44,1.86,.037)
        surface(f,numeral,0,h+1.39,.136,1.89,1.64)
        box(f,whiteLight,0,h+2.55,.09,w-.46,.041,.092)
        surface(f,tile,0,h+.25,.13,1.78,.31)
      }
    })
    for(let j=0;j<3;j++){
      const x=j*.92-1
      line(g,iron,[x,b.h,0],[x,b.h+2+j,0],.065)
      box(g,red,x,b.h+2+j,0,.138,.138,.138)
    }
  }
  const floor=new T.PlaneGeometry(50,62,162,200).rotateX(-Math.PI/2)
  shade(floor,new T.Vector3(),desert?0xffdda2:city?0xc2c4cd:0xa7b0b4,desert?5.4:city?7:8,solids)
  mesh(geo,floor,desert?m.stone:city?m.cast:m.grit)
  for(const b of solids){
    const {x,z,y,w,h,d,kind}=b
    const center=new T.Vector3(x,y+h/2,z)
    const shape=new T.BoxGeometry(w,h,d,Math.ceil(w*1.45),Math.ceil(h*1.33),Math.ceil(d*1.45))
    const near=solids.filter(o=>o!==b&&Math.abs(o.x-x)<(o.w+w)/2+4&&Math.abs(o.z-z)<(o.d+d)/2+4&&o.y<b.top+4&&o.top>b.y-4)
    const color=b.tint??(desert?sandPalette[Math.floor(rand()*6)]:kind==='crate'?0xaf9161:kind==='deck'?0xa4adbb:kind==='core'?0x48576a:0xb8c3ce)
    shade(shape,center,color,kind==='stair'?2.8:5.7,near)
    const metal=['vent','core','container','crate','post','stair'].includes(kind)
    mesh(geo,shape,kind==='screen'?m.glass:metal&&!desert?m.alloy:m.cast,center.x,center.y,center.z)
    const g=group(detail,x,y,z)
    if(kind==='villa')villa(g,b)
    if(kind==='core')core(g,b)
    if(['vent','crate','container'].includes(kind))panel(g,b)
    if(kind==='screen')for(const s of [-1,1])paint(g,iron,s*(w/2-.056),h/2,s*(d/2-.056),.114,h,.114)
    if(kind==='stair'){
      for(const s of [-1,1])paint(g,desert?wood:amber,0,h+.002,s*.23,w,.009,.038)
    }
    if(kind==='deck'){
      for(const s of [-1,1]){
        paint(g,desert?0xaf7144:iron,0,h*.5,s*d/2,w,.14,.062)
        paint(g,desert?0xaf7144:iron,s*w/2,h*.5,0,.062,.14,d)
      }
    }
    if(kind==='rail'){
      paint(g,desert?0x9b6946:iron,0,h-.047,0,w+.047,.096,d+.047)
      if(!desert)for(const s of [-1,1]){
        if(w>d)paint(g,amber,0,h-.182,s*d*.5,w,.062,.022)
        else paint(g,amber,s*w*.5,h-.182,0,.022,.062,d)
      }
    }
    if(kind==='post'){
      for(const k of [.1,h-.1])paint(g,desert?0xbc7949:iron,0,k,0,w+.152,.205,d+.152)
      if(!desert)for(const k of [.55,.79])paint(g,amber,0,k,0,w+.032,.13,d+.032)
    }
    if(kind==='arch'){
      for(const s of [-1,1]){
        surface(g,glaze,0,1.53,s*.69,w,.31,s===1?0:Math.PI)
        for(let j=0;j<10;j++) {
          const a=j*.17
          paint(g,0xd89865,s*(2.61+Math.sin(a)*1.37),-1.32+1.35*Math.cos(a),0,.317,.35,1.45).rotation.z=-s*a
        }
      }
    }
    if(kind==='boundary'){
      if(d>w)g.rotation.y=Math.PI/2
      if(z>0||x>0)g.rotation.y+=Math.PI
      const length=Math.max(w,d)
      if(desert){
        for(let j=0;j<length;j+=4){
          paint(g,0xc3895c,j-length/2,h*.5,1.08,.67,h+.65,.359)
          paint(g,0xc3895c,j-length/2+.99,h+.29,.5,1.45,.616,1.55)
        }
        surface(g,glaze,0,h-.18,1.026,length,.37)
      }else if(city){
        paint(g,iron,0,h-.14,1.04,length,.28,.18)
        for(let j=0;j<length;j+=4) {
          paint(g,iron,j-length/2,h/2,1.031,.15,h,.17)
          box(g,blue,j-length/2+2,h-.13,1.14,3.58,.042,.022)
        }
      }else hangarWall(g,length)
    }
  }
  for(const stair of level.stairs){
    const {x,y,z,dir}=stair
    const arrow=surface(detail,arrows,x,y+.015,z-dir*1.21,1.39,.88)
    arrow.rotation.set(-Math.PI/2,0,-dir*Math.PI/2)
    for(const s of [-1,1]){
      const xx=x+s*1.255
      line(detail,desert?wood:iron,[xx,y-.08,z],[xx,y+3.12,z+8*dir],.101)
      // Thin handrails mark the edges of each flight without closing off the landings.
      for(let j=1;j<=7;j+=2)line(detail,desert?wood:iron,[xx,y+.4*j,z+dir*j],[xx,y+.4*j+.94,z+dir*j],.029)
      line(detail,desert?wood:amber,[xx,y+1.34,z+dir],[xx,y+3.74,z+7*dir],.038)
    }
  }
  if(city)skyline()
  else if(desert)oldTown()
  else hangar()
  batch(geo)
  batch(detail)
  batch(distance,false)

  function skyline() {
    // Layered city blocks with lit window groups and rooftop mechanical floors.
    const windows=canvasMap(512,1024,(c,w,h)=>{
      c.fillStyle='#202c3c';c.fillRect(0,0,w,h)
      for(let j=0;j<48;j++){
        const hot=rand()<.16
        for(let i=0;i<16;i++){
          const lit=rand()<(hot?.66:.15)
          c.fillStyle=lit?['#f5ba79','#e7e2ca','#a9d8ea'][Math.floor(rand()*3)]:['#314355','#435769','#283e52','#283343'][Math.floor(rand()*4)]
          c.fillRect(i*32+2,21*j+2,29,16)
          if(lit){c.fillStyle='#54443a';c.fillRect(i*32+9,21*j+5,2,13)}
        }
        c.fillStyle='#182a32';c.fillRect(0,21*j+18,w,2)
      }
    })
    const facade=new T.MeshBasicMaterial({map:windows,vertexColors:true})
    for(let i=0;i<142;i++) {
      const a=i/142*Math.PI*2,r=43+rand()*74
      const x=Math.cos(a)*r,z=Math.sin(a)*r
      const h=12+rand()**1.7*49,w=6+rand()*11
      const b=box(distance,facade,x,h/2-9,z,w,h+18,w*.84)
      b.userData.tint=rand()>.5?0x93bded:0xffdbc9
      paint(distance,iron,x,h+.14,z,w+.14,.3,w*.84+.14)
      if(rand()<.54){
        paint(distance,iron,x,h+1.3,z,w*.65,2.55,w*.56)
        line(distance,zinc,[x,h+2,z],[x,h+7,z],.085)
        box(distance,red,x,h+7,z,.24,.31,.24)
      }
    }
    const pad=canvasMap(512,512,c=>{
      c.lineWidth=13;c.strokeStyle='#e8e3cc'
      c.beginPath();c.arc(256,256,241,0,Math.PI*2);c.stroke()
      c.fillStyle='#f7b73e';c.font='bold 320px Arial';c.textAlign='center';c.fillText('H',256,371)
    })
    const marking=new T.MeshStandardMaterial({map:pad,transparent:true})
    for (const s of [-1,1]){
      surface(detail,marking,15*s,.019,9*s,10,10).rotation.x=-Math.PI/2
      for(let j=0;j<18;j++){
        const a=j*Math.PI/9
        box(detail,blue,15*s+Math.cos(a)*5.07,.041,9*s+Math.sin(a)*5.07,.096,.067,.096)
      }
      for(let i=0;i<7;i++){
        paint(detail,iron,0,3.208,s*(.57+1.53*i),3.49,.018,.033)
        box(detail,whiteLight,1.55*s,3.228,s*(.57+1.53*i),.086,.024,.72)
      }
      for(let i=0;i<3;i++) {
        const x=-(13.4+i*.49)*s
        line(detail,iron,[x,9.59,21*s],[x,13+i,21*s],.065)
        box(detail,red,x,13+i,21*s,.13,.16,.13)
      }
    }
  }
  function hangarWall(g,w) {
    for(let j=-w/2;j<w/2;j+=5){
      paint(g,iron,j,5.64,1,.41,11.3,.51)
      paint(g,teal,j+2.5,2.82,1.025,4.9,5.63,.068)
      paint(g,amber,j+2.5,5.54,1.061,4.9,.127,.072)
      paint(g,iron,j+2.5,8.48,1.046,4.67,3.4,.09)
      for(let k=0;k<5;k++)for(let q=0;q<2;q++){
        box(g,rand()<.26?whiteLight:m.glass,j+.76+k*.873,7.77+q*1.42,1.11,.808,1.35,.04)
      }
      for(let k=0;k<2;k++)paint(g,iron,j+2.5,1.04+k*.52,1.13,5,.125,.27)
    }
    surface(g,tile,0,4.6,1.39,7.7,1.38)
    for(let s of [-1,1])surface(g,numeral,s*12.5,3.57,1.28,3.74,3.41)
  }
  function hangar(){
    for(let z=-30;z<=30;z+=6){
      for(const y of [10.46,11.9])paint(detail,iron,0,y,z,48,.23,.26)
      for(let j=-24;j<24;j+=2){
        line(detail,iron,[j,10.48,z],[j+1,11.8,z],.084)
        line(detail,iron,[j+1,11.8,z],[j+2,10.48,z],.084)
      }
      for(const x of [-18,-7,7,18]){
        line(detail,iron,[x,10.45,z],[x,9.89,z],.057)
        line(detail,iron,[x,9.73,z],[x,10.09,z],.49,12,.163)
        rod(detail,m.light,[x,9.68,z],[x,9.73,z],.426,14)
      }
    }
    for(let s of [-1,1]){
      paint(detail,0x536273,s*16,12.19,0,16,.22,61)
      for(let j=0;j<4;j++)paint(detail,iron,s*(2+j*2),12.1,0,.14,.15,60)
      for(const x of [20.8,21.44,22.07])line(detail,x===21.44?amber:iron,[s*x,8,-30],[s*x,8,30],.26,12)
      for(let z=-25;z<=25;z+=4.5)paint(detail,amber,s*9.39,.012,z,.15,.024,3.7)
      for(const x of [-9,-3,3,9])box(detail,blue,x,5.94,1.96*s,4.98,.072,.113)
      const c=group(detail,0,0,s*14)
      paint(c,amber,0,9.7,0,39,.63,1.04)
      paint(c,iron,s*4.5,9.55,0,2.59,1.08,1.44)
      for(const x of [-.38,.38])line(c,iron,[s*4.5+x,9.32,0],[s*4.5+x,6,0],.039)
      paint(c,amber,s*4.5,6,0,.96,.8,.41)
      surface(c,warning,s*4.5,6,.22,.85,.19)
    }
  }
  function oldTown(){
    const palm=canvasMap(512,256,(c)=>{
      c.strokeStyle='#788633';c.lineWidth=6;c.beginPath();c.moveTo(0,182);c.quadraticCurveTo(270,-68,512,186);c.stroke()
      for(let i=0;i<156;i++){
        const t=i/156,x=t*512,y=182-490*t*(1-t)
        c.strokeStyle=['#505f22','#88933a','#404f1a','#65762c'][Math.floor(rand()*4)]
        c.lineWidth=2+rand()*4
        c.beginPath();c.moveTo(x,y);c.lineTo(x+45*rand(),y+Math.sin(t*3.1)*(36+rand()*113));c.stroke()
      }
    })
    const foliage=new T.MeshStandardMaterial({map:palm,alphaTest:.42,side:T.DoubleSide})
    for(let j=0;j<50;j++){
      const a=Math.PI*2*j/50,r=34+rand()*9
      const x=r*Math.cos(a),z=r*Math.sin(a),h=5+rand()*10
      const color=sandPalette[Math.floor(rand()*6)]
      paint(distance,color,x,h/2,z,7,h,7)
      paint(distance,0x9d6943,x,h-.18,z,7.45,.37,7.45)
      if(j%4===0){
        const dome=mesh(distance,new T.SphereGeometry(3.21,22,12,0,Math.PI*2,0,Math.PI/2),m.paint,x,h,z)
        dome.userData.tint=j%8?teal:0xc99753
        line(distance,amber,[x,h+2.92,z],[x,h+4.49,z],.078)
      }
      if(j%7===0){
        line(distance,color,[x,h,z],[x,h+9,z],1.29,12,1.14)
        line(distance,wood,[x,h+7,z],[x,h+7.61,z],1.57,12)
        line(distance,teal,[x,h+9,z],[x,h+12,z],1.43,12,.066)
      }
    }
    for(const [x,z] of [[-18,18],[18,-18],[9,17],[-9,-17],[21,11],[-21,-11],[23,28],[-23,-28],[-23,0],[23,0]]){
      const h=9+rand()*3
      line(detail,wood,[x,0,z],[x-.58,h,z],.32,9,.166)
      for(let i=0;i<21;i++){
        const stem=group(detail,x-.58,h,z)
        stem.rotation.y=i/21*Math.PI*2
        stem.rotation.z=rand()*.84-.51
        const frond=surface(stem,foliage,1.81,.46,0,3.75,1.89)
        frond.rotation.x=(rand()-.5)*.8
      }
    }
    for(let s of [-1,1]) {
      pipe(detail,[[-14,8,12*s],[-2,5.62,13*s],[11,8.15,16*s]],.021,wood)
      for(let i=0;i<21;i++){
        const x=i-12
        const f=paint(detail,[teal,0xa42f20,0xffcd74][i%3],x,5.39+.015*(x+2)**2,s*(13+x*.16),.58,.66,.021)
        f.rotation.z=Math.sin(i)*.1
      }
      for(let i=-1;i<=1;i++) {
        const z=2.5*s
        line(detail,wood,[i*2.7,3.53,z],[i*2.7,3.06,z],.024)
        line(detail,0x542a18,[i*2.7,2.66,z],[i*2.7,3.08,z],.174,7,.096)
        rod(detail,m.light,[i*2.7,2.73,z],[i*2.7,2.99,z],.144,7)
      }
    }
    line(detail,teal,[0,.9,0],[0,1.07,0],1.37,16)
    line(detail,0xb27b43,[0,1,0],[0,1.47,0],.38,12,.17)
  }
}
