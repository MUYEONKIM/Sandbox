import { DataTexture, RGBAFormat, ShaderMaterial, type Texture } from 'three';
import { RIPPLE, gritMap } from '../kit/clear';
import { fogGLSL } from '../kit/model';

/** 짜임: 이어진 무늬, 반 칸 바둑판, 한 칸 바둑판, x를 따라 누운 널, z를 따라 선 널, 한 칸 돌판, 물 */
const PLAIN = 0, CHECK = 1, WIDE_CHECK = 2, PLANK = 3, DOCK = 4, SLAB = 5, WATER = 6;
/** 맵의 바닥 종류(art/fairLook.ts FAIR)마다 [무늬(kit/model.ts loadGrain의 차례), 무늬 한 장의 너비(칸), 짜임] */
const LAYS: Record<number, [number, number, number]> = {
  0: [5, 2.4, PLAIN], 1: [0, 1.8, PLAIN], 2: [0, 0.95, PLAIN], 3: [0, 2, WIDE_CHECK], 4: [5, 1.9, PLAIN], 5: [1, 1.5, PLAIN], 6: [1, 1.5, PLAIN],
  7: [2, 1.4, PLANK], 8: [2, 1.4, DOCK], 9: [0, 1, CHECK], 10: [1, 1.7, PLAIN], 11: [1, 2.1, PLAIN], 12: [0, 2, SLAB], 13: [5, 2.1, PLAIN],
};
export const WET = 255;

/**
 * 땅: map은 100칸을 한 장에 담은 빛깔(그림자, 길의 테두리)이고, 가까이서 보이는 돌과 널과 풀은 칸의 종류대로 셰이더가 얹는다.
 * 해자는 칸이 아니라 원이다: moat는 [x, z, 안쪽, 물가, 테두리]
 */
export function floorPaint(kinds: Uint8Array, map: Texture, light: ShaderMaterial, moat: readonly [number, number, number, number, number], night: boolean) {
  const table = new Uint8Array(128 * 128 * 4);
  for (let z = 0; z < 128; z++) for (let x = 0; x < 128; x++) {
    const kind = x < 100 && z < 100 ? kinds[x + z * 100] : 0;
    const [layer, lay, weave] = kind === WET ? [0, 1, WATER] : LAYS[kind] ?? LAYS[0];
    table.set([layer, Math.round(lay * 50), weave, 255], (x + z * 128) * 4);
  }
  const lookup = new DataTexture(table, 128, 128, RGBAFormat);
  lookup.needsUpdate = true;
  const time = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: { ...light.uniforms, map: { value: map }, kinds: { value: lookup }, grit: { value: gritMap() }, time },
    vertexShader: `varying vec2 at;varying vec3 offset;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        at=p.xz;offset=cameraPosition-p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `varying vec2 at;varying vec3 offset;
      uniform sampler2D map,kinds;uniform highp sampler2DArray pattern;
      uniform vec3 shade,sun,haze;uniform float time,rough;
      ${fogGLSL}${RIPPLE}
      // q의 정수 자리마다 난 이음매. 점보다 가늘어지면 흐려진다
      float seam(vec2 q,vec2 w){
        vec2 f=max(fwidth(q),vec2(1e-4)),e=.5-abs(fract(q)-.5);
        vec2 s=(1.-smoothstep(w-f*.5,w+f,e))*min(vec2(1.),w*2.5/f);
        return max(s.x,s.y);
      }
      float checker(vec2 q){
        vec2 f=max(fwidth(q),vec2(1e-4)),i=2.*(abs(fract((q-.5*f)*.5)-.5)-abs(fract((q+.5*f)*.5)-.5))/f;
        return .5-.5*i.x*i.y;
      }
      float dice(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*4375.85);}
      void main(){
        float d=length(offset),ring=length(at-vec2(${moat[0].toFixed(1)},${moat[1].toFixed(1)}));
        // 풀과 길의 경계는 반듯한 칸 대신 손으로 놓은 것처럼 조금 흔들린다
        vec2 spot=at+.07*sin(at.yx*vec2(4.7,5.3)+1.3*sin(at*2.1));
        vec4 k=floor(texture2D(kinds,(clamp(spot,0.,127.))/128.)*255.+.5);
        vec3 c=texture2D(map,vec2(spot.x,102.4-spot.y)/102.4).rgb,glow=shade*.88+sun*.39;
        float layer=k.r,lay=k.g/50.,weave=k.b,flat_=0.;
        bool wet=weave>5.5;
        if(ring<${moat[4].toFixed(2)}){
          wet=ring<${moat[3].toFixed(2)}&&ring>${moat[2].toFixed(2)};
          if(!wet){layer=0.;lay=1.8;weave=0.;}
        }
        if(wet){
          vec2 w=ripples(at*1.3,time);
          c=mix(${night ? 'vec3(.05,.17,.27),vec3(.12,.33,.43)' : 'vec3(.09,.42,.47),vec3(.24,.66,.66)'},w.x)+w.y*${night ? 'vec3(.30,.27,.20)' : 'vec3(.42,.46,.40)'};
        } else {
          vec2 q=at/lay+.12*sin(at.yx*.61);
          if(weave>.5){
            float cells=weave<1.5 ? 2. : 1.;
            vec2 g=weave>2.5&&weave<3.5 ? vec2(at.x*.45,at.y*2.) : weave>3.5&&weave<4.5 ? vec2(at.y*.4,at.x*3.) : at*cells;
            vec2 id;
            if(weave>2.5&&weave<4.5){
              g.x+=dice(vec2(floor(g.y),3.));
              id=floor(g);
              q=vec2(g.x*1.1,fract(g.y)*.21)+vec2(dice(id.yx),dice(id));
              c*=.86+.26*dice(id)-.52*seam(g,vec2(.012,.045));
            } else {
              id=floor(g);
              // 돌판 한 장에는 무늬의 큰 돌 하나 안쪽만 쓴다
              q=vec2(.28,.72)+fract(g)*.22+vec2(dice(id)*.46,0.);
              float dark=checker(g);
              if(weave<1.5)c*=mix(vec3(1.),vec3(.55,.80,.92),dark);
              else if(weave<2.5)c*=mix(vec3(1.),vec3(.34,.68,.78),dark);
              c*=.93+.13*dice(id+7.)-.34*seam(g,vec2(.028));
            }
            vec2 a=weave<4.5&&weave>2.5 ? vec2(1.1,.21) : vec2(.22);
            c*=mix(vec3(1.),textureGrad(pattern,vec3(q,layer),dFdx(g)*a,dFdy(g)*a).rgb*1.614,rough);
          } else {
            // 멀리서는 되풀이하는 무늬가 줄로 보이지 않게 눕힌다
            float far_=1.-.65*smoothstep(18.,75.,d);
            c*=mix(vec3(1.),texture(pattern,vec3(q,layer)).rgb*1.614,rough*far_);
          }
        }
        c*=glow;
        gl_FragColor=vec4(mix(c,haze,hazeAt(d)),1.);
      }`,
  });
  material.addEventListener('dispose', () => { lookup.dispose(); (material.uniforms.grit.value as Texture).dispose(); });
  return { material, time };
}
