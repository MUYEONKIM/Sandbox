import { MeshBasicMaterial, type MeshBasicMaterialParameters, type Texture } from 'three';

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
