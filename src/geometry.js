import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0
    return seed/4294967296
  }
}

export function group(parent,x=0,y=0,z=0) {
  const g = new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}

export function mesh(parent,geo,mat,x=0,y=0,z=0) {
  const m = new T.Mesh(geo,mat)
  m.position.set(x,y,z)
  parent.add(m)
  return m
}

export function box(g,mat,x,y,z,w,h,d,round=0) {
  const geo = round ? new RoundedBoxGeometry(w,h,d,1,round) : new T.BoxGeometry(w,h,d)
  return mesh(g,geo,mat,x,y,z)
}

export function rod(g,mat,start,end,radius,segments=8,top=radius) {
  const a = new T.Vector3(...start), b = new T.Vector3(...end)
  const axis = b.clone().sub(a)
  const p = a.lerp(b,.5)
  const m = mesh(g,new T.CylinderGeometry(top,radius,axis.length(),segments),mat,p.x,p.y,p.z)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize())
  return m
}

export function surface(g,mat,x,y,z,w,h,angle=0) {
  const p = mesh(g,new T.PlaneGeometry(w,h),mat,x,y,z)
  p.rotation.y = angle
  return p
}

export function canvasMap(width,height,paint) {
  const c = document.createElement('canvas')
  c.width = width
  c.height = height
  paint(c.getContext('2d'),width,height)
  const texture = new T.CanvasTexture(c)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

// Collapse static subassemblies to one draw per material while retaining local pivots.
export function batch(root,shadow=true) {
  root.updateWorldMatrix(true,true)
  const inv = root.matrixWorld.clone().invert()
  const bins = new Map()
  root.traverse(m => {
    if (!m.isMesh) return
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld))
    if (m.material.vertexColors && !geo.attributes.color) {
      const tint = new T.Color(m.userData.tint ?? 0xffffff)
      const data = new Float32Array(geo.attributes.position.count*3)
      for (let i=0;i<data.length;i+=3) tint.toArray(data,i)
      geo.setAttribute('color',new T.BufferAttribute(data,3))
    }
    if (!bins.has(m.material)) bins.set(m.material,[])
    bins.get(m.material).push(geo)
    m.geometry.dispose()
  })
  root.clear()
  for (const [material,geometries] of bins) {
    const part = mesh(root,mergeGeometries(geometries),material)
    part.castShadow = shadow && !material.transparent && !material.isMeshBasicMaterial
    part.receiveShadow = true
    for(const geo of geometries) geo.dispose()
  }
  return root
}

export async function materials() {
  const loader = new T.TextureLoader()
  const library = {}
  await Promise.all(['grit','alloy','cast','stone'].map(async key => {
    const [map,normalMap] = await Promise.all(['','-n'].map(suffix => loader.loadAsync(window.riftAssets['art/'+key+suffix+'.webp'])))
    map.colorSpace = T.SRGBColorSpace
    for (const t of [map,normalMap]) {
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = key==='grit' ? 8 : 4
    }
    // Blue stores microsurface roughness. Reconstruct tangent-space Z from XY.
    const mat = new T.MeshStandardMaterial({map,normalMap,vertexColors:true,
      metalness:key==='alloy' ? .31 : .025})
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'vec3 packedMat = texture2D(normalMap,vNormalMapUv).rgb; float roughnessFactor = clamp(roughness * packedMat.b,.105,1.);')
        .replace('#include <normal_fragment_maps>', `
          vec2 slope = (packedMat.xy*2.-1.)*normalScale;
          normal = normalize(tbn * vec3(slope,sqrt(max(.05,1.-dot(slope,slope)))));`)
    }
    library[key] = mat
  }))
  library.paint = new T.MeshStandardMaterial({vertexColors:true,roughness:.63,metalness:.18})
  library.glass = new T.MeshStandardMaterial({color:0x284051,metalness:.53,roughness:.15})
  library.light = new T.MeshBasicMaterial({color:new T.Color(5,3.4,1.7)})
  return library
}
