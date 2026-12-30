import * as T from 'three'

export async function weather(library) {
  const stains=await new T.TextureLoader().loadAsync(window.riftAssets['art/weather.webp'])
  stains.wrapS=stains.wrapT=T.RepeatWrapping
  stains.anisotropy=4
  library.glass.color.setHex(0x304552)
  library.glass.metalness=.76
  library.glass.roughness=.19
  for(const key of ['paint','glass','cast','alloy','grit']) {
    const mat=library[key]
    const compile=mat.onBeforeCompile
    mat.customProgramCacheKey=()=>key+'-weather'
    mat.onBeforeCompile=shader=>{
      compile(shader)
      shader.uniforms.weatherMap={value:stains}
      shader.vertexShader='varying vec3 vSite; varying vec3 vFace; varying vec2 vLocal;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>',`#include <begin_vertex>
        vSite = position;
        vFace = normal;
        vLocal = uv;`)
      shader.fragmentShader=`#define SURFACE_${key}
        varying vec3 vSite;
        varying vec3 vFace;
        varying vec2 vLocal;
        uniform sampler2D weatherMap;
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 face=abs(vFace);
        vec2 proj=face.y>.76 ? vSite.xz : vec2(face.x>.72?vSite.z:vSite.x,vSite.y);
        vec3 wear=texture2D(weatherMap,proj*.216).rgb;
        vec3 macro=texture2D(weatherMap,proj*.058+vec2(.19,.4)).rgb;
        float drips=max(0.,wear.g+macro.g*.61-.83);
        float ground=1.-smoothstep(-.14,.33+.87*macro.r,vSite.y+.26*(wear.r-.5));
        float rust=smoothstep(.8,1.,wear.b+macro.b*.48-.09);
        #ifdef SURFACE_grit
          diffuseColor.rgb *= .63+.49*macro.r;
        #else
          diffuseColor.rgb *= (.78+.43*wear.r)*(.94+.22*macro.r-.66*drips);
          diffuseColor.rgb *= 1.-.61*ground;
          diffuseColor.rgb *= 1.-vec3(.16,.29,.42)*rust;
        #endif
        #ifdef SURFACE_cast
          diffuseColor.rgb *= 1.-.49*drips;
          diffuseColor.rgb += vec3(.045,.034,.021)*smoothstep(.68,.91,wear.b)*macro.g;
        #endif
        #ifdef SURFACE_paint
          vec2 edgeUv = min(vLocal,1.-vLocal)/max(fwidth(vLocal),vec2(.0001));
          float edge = 1.-smoothstep(.0,1.5,min(edgeUv.x,edgeUv.y));
          float chip = smoothstep(.92,1.04,wear.b+.28*wear.r+edge*.16);
          diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.12,.085,.065),chip*.8);
          diffuseColor.rgb *= .68+.49*wear.r+.3*edge;
          diffuseColor.rgb += vec3(.11,.105,.1)*edge*wear.b;
        #endif
        #ifdef SURFACE_glass
          vec2 pane=floor(proj*vec2(1.17,1.4));
          diffuseColor.rgb *= .56+.88*fract(sin(dot(pane,vec2(2.71,6.18)))*847.5);
        #endif
      `).replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        #ifdef SURFACE_paint
          roughnessFactor=clamp(.35+.43*wear.r+.14*drips,.25,.9);
          metalnessFactor=.31+.42*edge;
        #endif
        #ifdef SURFACE_glass
          roughnessFactor=.09+.23*wear.r+.22*drips;
        #endif
      `)
    }
  }
}

// A small mirrored camera pass supplies parallax-correct reflections only to wet asphalt.
export function wetRoad(scene,renderer,mat) {
  const target = new T.WebGLRenderTarget(512,320,{type:T.HalfFloatType})
  const reflected=new T.PerspectiveCamera()
  const matrix=new T.Matrix4()

  const reflectEnabled={value:0}
  const compile=mat.onBeforeCompile
  mat.onBeforeCompile=shader=>{
    compile(shader)
    Object.assign(shader.uniforms,{reflectionCam:{value:matrix},mirrorMap:{value:target.texture},reflectEnabled})
    shader.fragmentShader='uniform mat4 reflectionCam; uniform sampler2D mirrorMap; uniform float reflectEnabled;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      if (reflectEnabled>.5 && packedMat.b<.53) {
        vec4 projected=reflectionCam*vec4(vSite,1.);
        vec2 mirrorUV=projected.xy/projected.w*.5+.5;
        vec3 bounce=texture2D(mirrorMap,mirrorUV+(packedMat.rg-.5)*.044).rgb;
        float f=.12+.76*pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        outgoingLight=mix(outgoingLight,bounce,f*(1.-smoothstep(.19,.53,packedMat.b)));
      }
      #include <opaque_fragment>`)
  }
  return function reflect(camera,enabled) {
    reflectEnabled.value=enabled?1:0
    if(!enabled)return
    const floors=[]
    scene.traverseVisible(o=>{if(o.material===mat)floors.push(o)})
    reflected.copy(camera)
    reflected.position.y*=-1
    reflected.rotation.x*=-1
    reflected.rotation.z*=-1
    reflected.updateMatrixWorld()
    matrix.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse)
    for(const floor of floors)floor.visible=false
    renderer.setRenderTarget(target)
    renderer.render(scene,reflected)
    renderer.setRenderTarget(null)
    for(const floor of floors)floor.visible=true
  }
}
