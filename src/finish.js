import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

// Linear light until the final pass. Recover the view-space position from the
// scene depth buffer to estimate contact shading without a separate normal pass.
export function finish(renderer,camera) {
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  const uniforms={
    colorBuffer:{value:target.texture}, zBuffer:{value:target.depthTexture},
    projectionInv:{value:camera.projectionMatrixInverse},
    pixel:{value:new T.Vector2()}, quality:{value:1}
  }
  const quad=new FullScreenQuad(new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D colorBuffer,zBuffer;
      uniform mat4 projectionInv;
      uniform vec2 pixel;
      uniform int quality;
      float rand(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
      vec3 point(vec2 uv){
        vec4 p=projectionInv*vec4(uv*2.-1.,texture2D(zBuffer,uv).r*2.-1.,1.);
        return p.xyz/p.w;
      }
      float ambient(vec3 p){
        vec3 vx=dFdx(p),vy=dFdy(p);
        vec3 n=normalize(cross(vx,vy));
        if(p.z < -58. || quality==0)return 1.;
        float a=rand(gl_FragCoord.xy)*6.28;
        vec2 dir=vec2(cos(a),sin(a));
        float accum=0.;
        float radius=clamp(.48/(-p.z*projectionInv[1][1]*pixel.y),5.,82.);
        for(int i=0;i<12;i++){
          float k=(float(i)+1.)/12.;
          vec2 o=dir*(1.7+k*k*radius)*pixel;
          vec3 d=point(vUv+o)-p;
          float l=length(d)+.0001;
          accum+=max(0.,dot(n,d)/l-.078)*max(0.,1.-l/1.08);
          dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
        }
        return clamp(1.-accum*.164,.38,1.);
      }
      void main(){
        vec3 p=point(vUv);
        vec3 c=texture2D(colorBuffer,vUv).rgb;
        float ao=ambient(p);
        c*=ao;
        vec2 delta=vUv-.5;
        c*=1.06-.72*dot(delta,delta);
        vec3 highlights=smoothstep(.18,1.1,c);
        c*=mix(vec3(.83,.97,1.08),vec3(1.08,1.02,.94),highlights);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec3 col=gl_FragColor.rgb;
        float luma=dot(col,vec3(.22,.69,.09));
        col=mix(vec3(luma),col,.87);
        col=(col-.5)*1.066+.493;
        col+=.018*(rand(gl_FragCoord.yx)-.5);
        gl_FragColor.rgb=col;
      }`
  }))
  return {
    resize(level) {
      const size=renderer.getDrawingBufferSize(new T.Vector2())
      uniforms.pixel.value.set(1/size.x,1/size.y)
      uniforms.quality.value=level
      target.samples=level>1 ? 4:0
      target.setSize(size.x,size.y)
    },
    draw(scene) {
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      renderer.setRenderTarget(null)
      quad.render(renderer)
    }
  }
}
