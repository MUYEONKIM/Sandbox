import { DataTexture, LinearFilter, MeshBasicMaterial, RedFormat, RepeatWrapping, type MeshBasicMaterialParameters, type Texture } from 'three';

/** 그리는 높이(px). viewer가 화면에 맞출 때마다 적는다. 점(gl_PointSize)의 크기를 화면에 견주어 정할 때 쓴다 */
export const tall = { value: 1 };

/** 오려 낸 그림. 알파를 곱해 올려야 그림을 줄이고 늘릴 때 투명한 자리의 색이 둘레에 배지 않는다. 셰이더에서는 cut()으로 읽는다 */
export function cutout<T extends Texture>(map: T): T {
  map.premultiplyAlpha = true;
  return map;
}

/** cut: 곱해 올린 그림에서 제 색을 되찾는다. edgeOf: 둘레의 알파. alphaToCoverage와 함께 쓰면 계단 없이 매끈하다 */
export const CUT = `
  vec4 cut(sampler2D m,vec2 at){vec4 t=texture2D(m,at);return vec4(t.rgb/max(t.a,.004),t.a);}
  float edgeOf(float a,float at){return clamp((a-at)/max(fwidth(a),.001)+.5,0.,1.);}`;

/** noise()가 읽는 256×256 무작위 점. 셰이더에서 네 귀를 셈하는 것보다 훨씬 가볍다. 장면마다 새로 만들고 uniform 이름은 grit */
let grains: Uint8Array | undefined;
export function gritMap() {
  if (!grains) {
    grains = new Uint8Array(65536);
    let n = 977;
    for (let i = 0; i < 65536; i++) grains[i] = (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) >>> 24;
  }
  const map = new DataTexture(grains, 256, 256, RedFormat);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
export const NOISE = `
  uniform sampler2D grit;
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(grit,(i+f+.5)/256.).r;}`;

/** 강물. x: 물결의 밝기(0~1), y: 가는 물마루. 멀어서 잔 물결이 점보다 작아지면 고르게 편다 */
export const RIPPLE = `${NOISE}
  vec2 ripples(vec2 p,float time){
    vec2 q=p*vec2(.62,2.1);
    float w=max(length(dFdx(q)),length(dFdy(q)));
    float a=noise(q*.31+vec2(time*.09,time*.16)),b=noise(q+vec2(-time*.21,time*.33)+a*2.2),c=noise(q*2.7+vec2(time*.37,-time*.29)+b*1.6);
    float near=1.-smoothstep(.3,1.1,w),fine=1.-smoothstep(.12,.42,w);
    float h=.5+(a-.5)*.5+(b-.5)*.55*near+(c-.5)*.3*fine;
    float crest=smoothstep(.13,.0,abs(b-.56))*smoothstep(.42,.72,a*.5+c*.5)*near+smoothstep(.16,0.,abs(c-.5))*smoothstep(.55,.8,b)*.45*fine;
    return vec2(clamp(h,0.,1.),min(crest,1.));
  }`;

/** 빛을 받지 않는 오려 낸 그림의 재질. map은 cutout()을 거친 것 */
export function cutoutPaint(given: MeshBasicMaterialParameters) {
  const material = new MeshBasicMaterial({ alphaTest: 0.45, alphaToCoverage: true, ...given });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      #ifdef USE_MAP
        diffuseColor.rgb/=pow(max(sampledDiffuseColor.a,.02),2.2);
      #endif`);
  };
  return material;
}
