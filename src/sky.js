import * as T from 'three'
import {seeded, mesh} from './geometry.js'

export const sunDir = new T.Vector3(-.78,.74,-.46).normalize()

export async function sky(scene,renderer) {
  const cloud = await new T.TextureLoader().loadAsync(window.riftAssets['art/cloud.webp'])
  cloud.wrapS = cloud.wrapT = T.RepeatWrapping
  const dome = new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false,
    uniforms:{cloud:{value:cloud},sunDir:{value:sunDir},air:{value:new T.Color(1.12,1.25,1.36)},upper:{value:new T.Color(.085,.28,.57)}},
    vertexShader:`
      varying vec3 vDir;
      void main(){
        vDir = position;
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position,1.);
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader:`
      uniform sampler2D cloud;
      uniform vec3 sunDir,air,upper;
      varying vec3 vDir;
      void main(){
        vec3 ray = normalize(vDir);
        float h = max(ray.y,0.);
        float sun = max(dot(ray,sunDir),0.);
        vec3 horizon = air;
        vec3 sky = mix(horizon, upper, 1.-exp(-h*4.2));
        vec2 uv = ray.xz/(h+.055)*.16;
        float n = texture2D(cloud,uv).r;
        float detail = texture2D(cloud,uv*3.1).r;
        float c = smoothstep(.47,.77,n+.11*detail);
        float flank = texture2D(cloud,uv+.019*sunDir.xz).r;
        vec3 vapour = mix(vec3(.49,.64,.8),vec3(2.45,2.32,2.15),
          clamp(.72+1.8*(n-flank)-.55*c+.27*detail,0.,1.));
        sky = mix(sky,vapour*air*.8,c*smoothstep(.018,.16,h));
        sky += vec3(1.,.82,.55)*(.32*pow(sun,6.) + 1.8*pow(sun,80.) + 9.*pow(sun,1200.) + 42.*smoothstep(.99989,.99997,sun));
        if(ray.y<0.) sky=mix(horizon,vec3(.22,.19,.16),smoothstep(0.,.16,-ray.y));
        gl_FragColor=vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const skybox = mesh(scene,new T.SphereGeometry(1,24,12),dome)
  skybox.frustumCulled = false
  skybox.renderOrder = -100
  const bake = new T.Scene()
  bake.add(skybox.clone())
  const pmrem = new T.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(bake,.025,.1,100,{size:128}).texture
  scene.environmentIntensity = .47
  pmrem.dispose()
  scene.fog = new T.FogExp2(0xd1dce2,.0095)
  const sun = new T.DirectionalLight(0xffe0b3,4.15)
  sun.position.copy(sunDir).multiplyScalar(80)
  scene.add(sun,new T.HemisphereLight(0xe1efff,0xc2a17e,.43))
  Object.assign(sun.shadow.camera,{left:-41,right:41,top:41,bottom:-41,near:5,far:145})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = .025
  sun.shadow.bias = -.00012
  sun.shadow.radius = 2
  sun.castShadow = true
  const hemi=scene.children.find(o=>o.isHemisphereLight)
  const palettes={
    yard:[[-.78,.74,-.46],[1.12,1.25,1.36],[.085,.28,.57],0xd1dce2,.0095,0xffe0b3,4.15,.47,.43],
    sky:[[.81,.39,-.57],[1.68,.75,.49],[.086,.132,.33],0xc2a9ac,.008,0xffc48b,4.9,.49,.57],
    dock:[[-.39,1,.15],[.43,.73,1.17],[.021,.085,.18],0x7799ad,.013,0xcaeaff,4.4,.59,.62],
    sand:[[-.78,.95,-.57],[1.78,1.28,.81],[.072,.39,.65],0xe4c499,.011,0xffdfae,4.52,.58,.65]
  }
  sun.userData.apply=id=>{
    const [dir,air,upper,fog,density,light,intensity,env,fill]=palettes[id]
    sunDir.set(...dir).normalize()
    sun.position.copy(sunDir).multiplyScalar(80)
    sun.color.setHex(light)
    sun.intensity=intensity
    scene.fog.color.setHex(fog)
    scene.fog.density=density
    scene.environmentIntensity=env
    hemi.intensity=fill
    hemi.color.setHex(id==='dock'?0xaad8ff:0xe1efff)
    dome.uniforms.air.value.setRGB(...air)
    dome.uniforms.upper.value.setRGB(...upper)
    renderer.shadowMap.needsUpdate=true
  }
  return sun
}

export function ridges(scene,mat) {
  const random = seeded(217)
  for (let band=0;band<3;band++) {
    const count=425, layers=21
    const points=[], colors=[], uv=[], indices=[]
    const radius=[49,84,124][band]
    const offsets = Array.from({length:count},()=>random()-.5)
    const dark = new T.Color([0x796e62,0x828891,0xa5b4be][band])
    const bright = new T.Color([0xc0ae91,0xd6cac0,0xffffff][band])
    for (let i=0;i<=count;i++) {
      const a=i/count*Math.PI*2
      const rough = offsets[i%count]
      const amplitude = .48+.23*Math.sin(7*a+band*5)+.19*Math.sin(15*a+band)+.075*Math.cos(31*a)+.14*rough
      const peak = (band===0?5:13)+[18,34,56][band]*amplitude
      for (let j=0;j<=layers;j++) {
        const t=j/layers
        const r=radius+(t*t+.23*t)*radius*.24+Math.sin(22*a)*2.6+rough*4+random()*1.65
        const y=-5+(peak+5)*t+.8*random()
        points.push(Math.sin(a)*r,y,Math.cos(a)*r)
        uv.push(i/9,y/11)
        const shade=dark.clone().lerp(bright,.3*t+.25*random()+.3*amplitude)
        if (band>0 && y>31+6*Math.sin(a*10)+random()*6) shade.multiplyScalar(2.3)
        colors.push(shade.r,shade.g,shade.b)
        if (j<layers && i<count) {
          const k=i*(layers+1)+j
          indices.push(k,k+1,k+layers+1,k+1,k+layers+2,k+layers+1)
        }
      }
    }
    const g = new T.BufferGeometry()
    for(const [key,arr,stride] of [['position',points,3],['uv',uv,2],['color',colors,3]]) {
      g.setAttribute(key,new T.Float32BufferAttribute(arr,stride))
    }
    g.setIndex(indices)
    const facets = g.toNonIndexed()
    facets.computeVertexNormals()
    mesh(scene,facets,mat.stone)
  }
}
