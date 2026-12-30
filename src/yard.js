import * as T from 'three'
import {group, mesh, box, rod, surface, batch, seeded, canvasMap} from './geometry.js'
import {solids, colors} from './map.js'

const iron = 0x42484a, trim = 0x727879, safety = 0xf3a127, chalk=0xeee6c8
const random = seeded(9764)

// Contact darkening is baked into static vertices. Only nearby faces in front
// of the receiving plane can block its ambient light.
export function shade(geo,origin,tint,scale,nearby) {
  const {position:p,normal:n,uv} = geo.attributes
  const base = new T.Color(tint)
  const values = new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i)+origin.x, y=p.getY(i)+origin.y, z=p.getZ(i)+origin.z
    const nx=Math.round(n.getX(i)), ny=Math.round(n.getY(i)), nz=Math.round(n.getZ(i))
    let occ=ny>.5 ? 0 : .55*Math.exp(-y*1.8)
    for (const b of nearby) {
      if ((nx && (nx>0 ? b.x1<=x+.01 : b.x0>=x-.01)) ||
          (nz && (nz>0 ? b.z1<=z+.01 : b.z0>=z-.01)) ||
          (ny>0 && b.top<=y+.01)) continue
      const dx=Math.max(0,b.x0-x,x-b.x1), dz=Math.max(0,b.z0-z,z-b.z1)
      if(dx>4 || dz>4) continue
      const dy=Math.max(0,y-b.top,b.y-y)
      const d=Math.sqrt(dx*dx+dy*dy+dz*dz)
      occ+=(.42*Math.exp(-d*4.3)+.36*Math.exp(-d*.97))*Math.min(1,b.h*.75)
    }
    const v = Math.max(.13,1-occ)
    values[i*3]=base.r*v
    values[i*3+1]=base.g*v
    values[i*3+2]=base.b*v
    uv.setXY(i,(nx ? -z*nx : nz ? x*nz : x)/scale,(ny ? -z*ny : y)/scale)
  }
  geo.setAttribute('color',new T.BufferAttribute(values,3))
}

export function signMap(label,bg,fg,width=512,height=256) {
  const map=canvasMap(width,height,(c,w,h)=>{
    c.fillStyle=bg
    c.fillRect(0,0,w,h)
    c.fillStyle=fg
    c.font='900 '+h*.81+'px Arial, sans-serif'
    c.textAlign='center'
    c.textBaseline='middle'
    c.fillText(label,w/2,h*.55,w*.89)
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<2200;i++) {
      c.fillStyle='rgba(0,0,0,'+random()*.9+')'
      c.fillRect(random()*w,random()*h,random()*3,random()*4)
    }
  })
  return new T.MeshStandardMaterial({map,transparent:true,roughness:.79,depthWrite:false})
}

export function yard(scene,m) {
  const city = group(scene)
  const details = group(scene)
  const paint=(g,color,...args)=>{
    const b=box(g,m.paint,...args)
    b.userData.tint=color
    return b
  }
  const bar=(g,color,...args)=>{
    const r=rod(g,m.paint,...args)
    r.userData.tint=color
    return r
  }
  const panels={
    digits:signMap('04','transparent','#f6ebd2',512,400),
    station:signMap('RIFT  /  HYDRO','#183948','#f2eace',1024,190),
    caution:signMap('⚠  HIGH VOLTAGE','#efab23','#171d20',512,100),
    bay:signMap('BAY  07','transparent','#f2efe1',512,135),
    freight:signMap('▰  A X I S','transparent','#fff6df',512,130),
    serial:signMap('RXU   038   455   7','transparent','#ede6d0',512,80),
    arrow:signMap('➜','transparent','#f6eee0'),
    lanes:signMap('KEEP   CLEAR','transparent','#f8c867',1024,192)
  }
  const stripes = new T.MeshStandardMaterial({map:canvasMap(512,64,(c,w,h)=>{
    c.fillStyle='#222525'
    c.fillRect(0,0,w,h)
    c.fillStyle='#f7aa21'
    c.transform(1,0,-.65,1,0,0)
    for(let i=0;i<w+64;i+=64)c.fillRect(i,0,32,h)
    c.globalCompositeOperation='destination-out'
    for (let i=0;i<1800;i++)c.fillRect(random()*w,random()*h,random()*4,2)
  }),transparent:true})
  const floor = new T.PlaneGeometry(50,62,200,248).rotateX(-Math.PI/2)
  shade(floor,new T.Vector3(),0xffffff,8,solids)
  mesh(city,floor,m.grit)
  for (const b of solids) {
    const {x,z,y,w,h,d,kind,tint}=b
    const metal=kind==='container'||kind==='crate'
    const geo=new T.BoxGeometry(w,h,d,Math.ceil(w*2),Math.ceil(h*2),Math.ceil(d*2))
    const p=new T.Vector3(x,y+h/2,z)
    const nearby = solids.filter(other=>other!==b && Math.abs(other.x-x)<(other.w+w)/2+4 && Math.abs(other.z-z)<(other.d+d)/2+4)
    shade(geo,p,tint ?? (metal ? 0x958364 : 0xffffff),metal ? 3.4 : 6,nearby)
    mesh(city,geo,metal ? m.alloy : m.cast,p.x,p.y,p.z)
    const g = group(details,x,y,z)
    if(kind==='container') container(g,b)
    if(kind==='tower' || kind==='plant') plant(g,b)
    if(kind==='wall') wall(g,b)
    if(kind==='crate') crate(g,b)
    if(kind==='barrier') barrier(g,b)
  }

  function faces(g,b,fn) {
    for(let i=0;i<4;i++) {
      const pivot=group(g)
      pivot.rotation.y = i*Math.PI/2
      const face=group(pivot,0,0,(i%2 ? b.w:b.d)*.5)
      fn(face,i%2 ? b.d:b.w,i)
    }
  }
  function container(g,b) {
    const h=b.h
    faces(g,b,(f,w,i)=>{
      const edge=new T.Color(b.tint).multiplyScalar(.72)
      for(const y of [.08,h-.08])paint(f,edge,0,y,.035,w,.16,.095)
      for(const s of [-1,1]) paint(f,edge,s*(w/2-.088),h/2,.04,.155,h,.12)
      if(w>4) {
        for(let x=-w/2+.32;x<w/2-.16;x+=.31)paint(f,edge,x,h/2,.017,.129,h-.32,.052)
        surface(f,panels.freight,-w*.14,1.44,.093,3.3,.83)
        surface(f,panels.serial,w*.32,2.13,.094,1.27,.21)
      } else {
        paint(f,iron,0,h/2,.027,.05,h,.06)
        for(const x of [-1.04,-.3,.3,1.04]) {
          bar(f,trim,[x,.18,.08],[x,h-.18,.08],.03)
          for(const y of [.29,.89,2.25])paint(f,iron,x,y,.085,.12,.062,.091)
          paint(f,trim,x+.11,.89,.13,.29,.038,.036)
        }
        surface(f,panels.serial,.68,1.83,.125,1.16,.19)
        surface(f,panels.caution,-.68,1.27,.127,.63,.13)
      }
    })
  }
  function crate(g,b) {
    faces(g,b,(f,w,i)=>{
      for (const y of [.09,b.h-.09])paint(f,iron,0,y,.027,w,.16,.07)
      for (const s of [-1,1]) {
        paint(f,iron,s*(w/2-.11),b.h/2,.028,.17,b.h,.078)
        paint(f,trim,s*w*.26,b.h/2,.027,.055,b.h,.08)
        paint(f,safety,s*(w/2-.11),b.h-.17,.075,.12,.13,.02)
      }
      if(i%2===0)surface(f,panels.serial,0,b.h*.52,.06,.82,.15)
    })
    for(const s of [-1,1])paint(g,trim,s*b.w*.26,b.h,0,.055,.04,b.d)
  }
  function barrier(g,b) {
    if (b.d>b.w) g.rotation.y=Math.PI/2
    const w=Math.max(b.w,b.d)
    for (const s of [-1,1]) {
      paint(g,0x888782,0,.135,s*.411,w,.27,.12)
      surface(g,stripes,0,.84,s*.43,w-.1,.28,s>0?0:Math.PI)
      for(const a of [-1,1])paint(g,iron,w*.31*a,.13,s*.48,.29,.175,.02)
    }
  }
  function railing(f,w,y,z) {
    const spans=Math.ceil(w/1.6)
    for(let i=0;i<=spans;i++)bar(f,safety,[w*(i/spans-.5),y,z],[w*(i/spans-.5),y+1,z],.026,6)
    for(const h of [.51,1])bar(f,safety,[-w/2,y+h,z],[w/2,y+h,z],.031,6)
  }
  function lamp(f,x,y) {
    paint(f,iron,x,y,.18,1.13,.18,.35)
    box(f,m.light,x,y-.06,.365,.95,.076,.016)
  }
  function wall(g,b) {
    if(b.d>b.w)g.rotation.y=Math.PI/2
    if(b.z>0||b.x>0)g.rotation.y+=Math.PI
    const w=Math.max(b.w,b.d), h=b.h
    for(let i=-w/2+1;i<w/2;i+=5)paint(g,0x787775,i,h/2,1.02,.32,h,.23)
    paint(g,iron,0,h-.06,1,w,.2,.43)
    for(const y of [2.1,2.31])paint(g,0xb26a31,0,y,1.04,w,.095,.07)
    railing(g,w,h,1)
    if(!b.x) {
      paint(g,iron,0,2.13,1.18,7,4.26,.19)
      for(let y=.2;y<4.05;y+=.19)paint(g,trim,0,y,1.3,6.43,.154,.08)
      surface(g,panels.station,0,5.12,1.26,6,1.1)
      for(const s of [-1,1])lamp(g,s*3.9,4.31)
    }
  }
  function utilities(f,w,h) {
    // Ceramic insulators, cable trays, connection boxes and exposed conduit.
    const anchor=w/2-.71
    for(let k=0;k<3;k++) {
      const x=anchor-k*.106
      bar(f,iron,[x,.03,.104],[x,h-.21,.104],.036,7)
      for(const y of [.69,1.94,3.85])bar(f,trim,[x,y,.104],[x,y+.083,.104],.052,7)
    }
    paint(f,iron,anchor-.14,1.53,.16,.64,.97,.23)
    paint(f,trim,anchor-.14,1.53,.29,.592,.92,.044)
    for(let i=0;i<6;i++)paint(f,iron,anchor-.14,1.21+i*.035,.322,.4,.015,.02)
    surface(f,panels.caution,anchor-.14,1.73,.32,.46,.1)
    for(let i=0;i<2;i++){
      const y=h-2.96-i*.13
      const bend=new T.CatmullRomCurve3([
        new T.Vector3(anchor,y+.32,.185),new T.Vector3(anchor-.64,y+.04,.22),
        new T.Vector3(-.43,y-.27+.12*i,.265),new T.Vector3(-w/2+.22,y+.1,.24)])
      const lead=mesh(f,new T.TubeGeometry(bend,22,.021,5,false),m.paint)
      lead.userData.tint=0x202325
    }
    for(let i=0;i<3;i++) {
      const x=-w/2+.58+i*.46
      paint(f,0x3d4140,x,.76,.18,.093,1.49,.14)
      paint(f,safety,x,.88,.19,.101,.36,.149)
      paint(f,iron,x,.09,.175,.21,.16,.32)
    }
  }
  const drainMap=canvasMap(512,128,(c,w,h)=>{
    c.fillStyle='#242223'; c.fillRect(0,0,w,h)
    c.fillStyle='#65615b'
    for(let i=0;i<512;i+=16)c.fillRect(i,3,5,122)
    for(const j of [2,60,120])c.fillRect(0,j,w,7)
    for(let i=0;i<17000;i++){
      c.fillStyle=random()>.5?'#15130f78':'#917d6355'
      c.fillRect(random()*w,random()*h,3,3)
    }
  })
  const drain=new T.MeshStandardMaterial({map:drainMap,metalness:.6,roughness:.62})
  for(const s of [-1,1]) {
    for(let i=0;i<24;i++){
      const g=surface(details,drain,s*3.32,.013,-24+i*2,1.98,.31)
      g.rotation.set(-Math.PI/2,0,Math.PI/2)
    }
  }

  function plant(g,b) {
    const tall=b.kind==='tower', h=b.h
    faces(g,b,(f,w,i)=>{
      paint(f,iron,0,h-.1,.04,w+.14,.22,.27)
      paint(f,0x565858,0,.31,.025,w,.62,.05)
      for(const s of [-1,1])paint(f,trim,s*(w/2-.12),h/2,.06,.22,h,.15)
      if(!tall) utilities(f,w,h)
      if (tall) {
        paint(f,0xad522d,0,7.31,.025,w-.35,4.2,.046)
        surface(f,panels.digits,0,7.35,.068,4.48,3.5)
        paint(f,iron,0,9.96,.18,w+.4,.22,.52)
        railing(f,w,10.05,.36)
        box(f,m.glass,0,10.93,.042,w-.42,1.4,.1)
        for(let x=-w/2+.23;x<w/2;x+=.93)paint(f,iron,x,10.93,.108,.063,1.48,.09)
        for(let j=0;j<2;j++) {
          const x=j*.31-w/2+.46
          bar(f,j===0?iron:0x99432c,[x,.24,.163],[x,h,.163],.12,10)
          for(let y=.9;y<h;y+=2.25)bar(f,trim,[x,y,.163],[x,y+.091,.163],.147,10)
        }
      } else {
        box(f,m.glass,0,h-1.23,.033,w-.46,1.63,.07)
        for(let x=.29-w/2;x<w/2;x+=.84)paint(f,iron,x,h-1.23,.081,.061,1.66,.083)
        for(const y of [h-1.99,h-1.33,h-.46])paint(f,iron,0,y,.08,w-.36,.068,.09)
        paint(f,0x365e68,0,h-2.42,.022,w-.36,.68,.056)
        if(i%2===0)surface(f,panels.bay,0,h-2.42,.064,2,.55)
      }
      if (i%2===0) {
        paint(f,iron,.32,1.29,.04,2.29,2.58,.12)
        for(let y=.15;y<2.45;y+=.15)paint(f,0x565c5d,.32,y,.116,2.04,.13,.061)
        lamp(f,.32,2.69)
        surface(f,panels.caution,.32,1.55,.16,1.1,.22)
        surface(f,panels.arrow,-1.51,1.58,.084,.95,.62)
      } else {
        paint(f,iron,0,1.79,.075,2.53,1.53,.16)
        for(let j=0;j<11;j++)paint(f,trim,0,1.14+j*.13,.154,2.32,.057,.12).rotation.x=.3
      }
    })
    paint(g,trim,0,h+.48,0,3.4,.96,2.6)
    for (const s of [-1,1])bar(g,iron,[s*.94,h+.92,0],[s*.94,h+1.06,0],.6,12)
    if(tall) {
      bar(g,iron,[0,h,0],[0,h+5.65,0],.084)
      for(let j=0;j<5;j++)paint(g,trim,0,h+2.5+j*.6,0,1.4-j*.18,.04,.07)
      box(g,m.light,0,h+5.68,0,.13,.18,.13)
    }
  }
  infrastructure()
  function infrastructure() {
    for (const side of [-1,1]) {
      const base=group(details)
      if(side===-1)base.rotation.y=Math.PI
      // Suspended service pipes and braced supports.
      for (const x of [-17,-9,6,16]) {
        paint(base,iron,x,4,-30.8,.45,8,.5)
        bar(base,iron,[x,5.6,-30.7],[x+2,7.8,-30.7],.131)
      }
      for(const y of [8,8.78]) {
        bar(base,y===8?0x934529:trim,[-26,y,-30.8],[26,y,-30.8],.36,12)
        for(let x=-25;x<=25;x+=3)bar(base,iron,[x,y,-30.8],[x+.16,y,-30.8],.414,12)
      }
      // Substation stacks.
      for(const x of [-21,-17]) {
        bar(base,0x999896,[x,0,-34],[x,20,-34],1,16,.74)
        for(let i=0;i<3;i++)bar(base,0xb84426,[x,13+i*2.5,-34],[x,14.2+i*2.5,-34],.85-i*.024,16)
        bar(base,iron,[x,19.94,-34],[x,20.24,-34],.83,16)
      }
      for(let j=0;j<3;j++) {
        const path=[]
        for(let i=0;i<=24;i++) {
          const t=i/24
          path.push(new T.Vector3(-20+30*t,9.6+3*t-Math.sin(t*Math.PI)*(3+.47*j),-20+24*t+.36*j))
        }
        const wire=mesh(base,new T.TubeGeometry(new T.CatmullRomCurve3(path),32,.028,5,false),m.paint)
        wire.userData.tint=0x202321
      }
    }
    const crane=group(details,-18,0,-16)
    crane.rotation.y=-.24
    const ochre=0xe4952b
    for(const z of [-.96,.96])for (const x of [-.96,.96])
      paint(crane,ochre,x,8.4,z,.2,16.8,.2)
    for(let i=0;i<8;i++) {
      for(let k=0;k<4;k++){
        const f=group(crane,0,2*i,0)
        f.rotation.y=k*Math.PI/2
        bar(f,ochre,[-1,0,1],[1,2,1],.089,5)
        bar(f,ochre,[-1,0,1],[1,0,1],.082,5)
      }
    }
    for(const z of [-.82,.82]) {
      for (const y of [15.8,17.2])paint(crane,ochre,4.5,y,z,27,.18,.18)
      for(let i=-9;i<18;i++)bar(crane,ochre,[i,15.8+Math.abs(i%2)*1.4,z],[i+1,15.8+Math.abs((i+1)%2)*1.4,z],.066,5)
      bar(crane,iron,[0,21,z],[-8,17.2,z],.04)
      bar(crane,iron,[0,21,z],[15,17.2,z],.04)
      bar(crane,ochre,[0,17.2,z],[0,21,z],.116)
    }
    paint(crane,iron,-7,15.4,0,3.2,2.4,2.3)
    paint(crane,ochre,1.9,15,0,2.2,2.4,1.9)
    box(crane,m.glass,1.95,15.27,0,2.23,1.25,1.96)
    for(const x of [11,11.4])bar(crane,iron,[x,16,0],[x,8,0],.035)
    paint(crane,ochre,11.2,8,0,.69,.81,.4)
  }

  const roadMat = new T.MeshStandardMaterial({map:canvasMap(1024,32,(c,w,h)=>{
    c.fillStyle='#f7b23c'
    c.fillRect(0,0,w,h)
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<2900;i++)c.fillRect(random()*w,random()*h,random()*3+1,random()*3)
  }),transparent:true,depthWrite:false})
  for(const s of [-1,1]) {
    for(const x of [3.06,14.96]) {
      const stripe=surface(details,roadMat,x*s,.009,0,57,.13)
      stripe.rotation.set(-Math.PI/2,0,Math.PI/2)
    }
    surface(details,panels.lanes,0,.012,17*s,4,.87).rotation.set(-Math.PI/2,0,s===1?0:Math.PI)
    for(let j=0;j<7;j++){
      const stripe=surface(details,roadMat,s*(10+j*.69),.012,16*s,1.45,.21)
      stripe.rotation.set(-Math.PI/2,0,1.13)
    }
  }
  // Grass tufts, pebbles and loose debris collect at the feet of structures.
  for(const b of solids) {
    for(let i=0;i<(b.d+b.w)*2;i++) {
      const edge=random()>.5, s=random()>.5?1:-1
      const x=b.x+(edge?s*(b.w/2+random()*.46):(random()-.5)*b.w)
      const z=b.z+(!edge?s*(b.d/2+random()*.46):(random()-.5)*b.d)
      const r=.018+random()**3*.11
      const rock=mesh(details,new T.DodecahedronGeometry(r,0),m.paint,x,.005,z)
      rock.scale.y=.32
      rock.userData.tint=random()>.5?0x8b8374:0x57534b
      if(random()<.052)for(let a=0;a<4;a++){
        const h=.08+random()*.29
        const blade=mesh(details,new T.ConeGeometry(.019,h,3),m.paint,x+random()*.24,h*.32,z+random()*.25)
        blade.rotation.set(random()-.5,random()*3,random()-.5)
        blade.userData.tint=random()>.6?0x998144:0x615f37
      }
    }
  }
  batch(city)
  batch(details)
}
