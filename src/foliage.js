import * as T from 'three'
import {seeded,canvasMap,mesh} from './geometry.js'
import {solids} from './map.js'

// Branch and needle silhouettes share a single atlas and a single draw call.
export function foliage(scene) {
  const rand=seeded(777)
  const atlas=canvasMap(2048,1024,(c)=>{
    for(let tree=0;tree<3;tree++) {
      c.save()
      c.translate(256+tree*512,0)
      c.fillStyle='#453831'
      c.beginPath();c.moveTo(-10,1024);c.lineTo(10,1024);c.lineTo(0,15);c.fill()
      for(let i=0;i<212;i++){
        const t=1-i/218, y=850*t+12
        const s=i%2===0 ? 1:-1
        const reach=(.32+.65*rand())*(20+224*t**.75)*s
        const slant=(rand()-.33)*.49
        const light=rand()>.58
        c.strokeStyle=light?'#48533d':'#1d302a'
        c.lineWidth=4
        c.beginPath();c.moveTo(0,y);c.lineTo(reach,y+Math.abs(reach)*slant);c.stroke()
        for(let j=0;j<48;j++) {
          const k=rand()
          const u=k*reach,v=y+Math.abs(u)*slant+Math.sin(k*Math.PI)*16
          c.strokeStyle=light ? (rand()>.5?'#66724b':'#394937'):(rand()>.6?'#344431':'#142923')
          c.lineWidth=rand()*3+1
          c.beginPath()
          c.moveTo(u,v)
          c.lineTo(u+s*(rand()*16+3),v-rand()*39)
          c.lineTo(u+s*4,v+rand()*15)
          c.stroke()
        }
      }
      c.restore()
    }
    c.save()
    c.translate(1792,1020)
    for(let i=0;i<170;i++) {
      const k=rand()-.5, end=k*439, h=(1-Math.abs(k)*1.3)*(.25+.7*rand())*1030
      c.fillStyle=['#847341','#968859','#5d5d34','#b9a669'][Math.floor(rand()*4)]
      c.beginPath()
      c.moveTo(end*.38,0)
      c.quadraticCurveTo(end*.6,-h*.85,end,-h)
      c.quadraticCurveTo(end*.6+7,-h*.9,end*.38+11,0)
      c.fill()
    }
    c.restore()
  })
  const vertices=[],uv=[],indices=[],tints=[]
  function slice(x,y,z,w,h,angle,tile,value){
    const ox=Math.cos(angle)*w/2,oz=Math.sin(angle)*w/2
    const i=vertices.length/3
    vertices.push(x-ox,y,z-oz,x+ox,y,z+oz,x+ox,y+h,z+oz,x-ox,y+h,z-oz)
    uv.push(tile*.25+.001,0,tile*.25+.249,0,tile*.25+.249,1,tile*.25+.001,1)
    indices.push(i,i+1,i+2,i,i+2,i+3)
    for(let k=0;k<4;k++){
      const m=value*(k>1?1:.22)
      tints.push(m,m,m)
    }
  }
  for(let i=0;i<510;i++){
    const a=rand()*Math.PI*2,r=39+rand()*17
    const x=Math.sin(a)*r,z=Math.cos(a)*r
    if(Math.abs(z)<31&&Math.abs(x)<26) continue
    const y=rand()*4,h=6+rand()*12
    slice(x,y,z,h*.55,h,-a,Math.floor(rand()*3),.42+rand()*.9)
  }
  for(const b of solids) {
    if(b.kind==='barrier' || b.kind==='crate') continue
    for(let i=0;i<(b.w+b.d)*.78;i++) {
      const edge=rand()>.5,s=rand()>.5?1:-1
      const x=b.x+(edge ? s*(b.w/2+rand()*.24):(rand()-.5)*b.w)
      const z=b.z+(!edge ? s*(b.d/2+rand()*.24):(rand()-.5)*b.d)
      const h=.13+rand()**2*.51
      for(let k=0;k<2;k++)slice(x,0,z,h*1.4,h,rand()*3.14,3,.5+rand())
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(tints,3))
  geo.setIndex(indices)
  const plants=mesh(scene,geo,new T.MeshBasicMaterial({map:atlas,vertexColors:true,alphaTest:.44,side:T.DoubleSide}))
  plants.castShadow=true
}
