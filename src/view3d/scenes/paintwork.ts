import {
  BufferGeometry, DoubleSide, FrontSide, Float32BufferAttribute, LatheGeometry, Mesh,
  PlaneGeometry, ShaderMaterial, Texture, Vector2, Vector3, type Group,
} from 'three';
import { CUT, cutout } from '../kit/clear';
import { load as landscape } from './scenery';
import { rideParts } from './ride-parts';
import { fogGLSL } from '../kit/model';
import type { Lot } from './midway';

const images=new Map<Lot,HTMLImageElement>();
const maps=new WeakMap<ShaderMaterial,Map<Lot,Texture>>();
type Section='base'|'actors'|'crew'|'floors'|'detail'|'fittings';

export function loadParts(id:Lot) {
  const machine=loadMachine(id);
  return async () => { await Promise.all([landscape(),machine()]); };
}

// 한 기구에서 실제로 쓰는 부품만 같은 장에 모았다. 기존 호출의 추가 장 이름도 받는다.
export function loadMachine(id:Lot,..._extras:string[]) {
  return async () => {
    const image=images.get(id) ?? new Image();
    if(!image.src)image.src=import.meta.env.BASE_URL+'view3d/fair/'+id+'-kit.webp';
    images.set(id,image);
    try { await image.decode(); }
    catch(error){ if(images.get(id)===image)images.delete(id); throw error; }
  };
}

function texture(light:ShaderMaterial,id:Lot){
  let set=maps.get(light);
  if(!set)maps.set(light,set=new Map());
  let map=set.get(id);
  if(!map){
    map=cutout(new Texture(images.get(id)));
    // 부품은 대개 눈앞을 향한다. 비스듬한 면에만 두 번까지 추가 표본을 쓴다.
    map.anisotropy=2;
    map.needsUpdate=true;
    set.set(id,map);
  }
  return map;
}

// 부품마다 해상도를 다르게 쓰되 한 덩어리로 움직이는 부품끼리 합친다.
export function paintwork(light:ShaderMaterial,id:Lot,section:Section='base',solid=section==='floors') {
  const map=texture(light,id);
  const cells=rideParts[id][section];
  function rect(cell:number) {
    const [x,y,w,h]=cells[cell],image=images.get(id)!;
    return [x/image.width,1-(y+h)/image.height,w/image.width,h/image.height];
  }
  const material=new ShaderMaterial({
    // 유약과 바닥은 빈 곳이 없는 앞면이다. 오려낸 그림만 양면과 알파 검사를 쓴다.
    side:solid?FrontSide:DoubleSide,alphaToCoverage:!solid,
    defines:solid?{SOLID:1}:{},
    uniforms:{...light.uniforms,map:{value:map}},
    vertexShader:`
      varying vec2 st; varying vec3 offset; varying vec3 light;
      uniform vec3 sun,shade;
      void main(){
        st=uv;
        vec4 p=modelMatrix*vec4(position,1.);
        offset=p.xyz-cameraPosition;
        vec3 n=normalize(mat3(modelMatrix)*normal);
        light=shade*.93+sun*(.25+.29*abs(dot(n,normalize(vec3(.7,.65,-.43)))));
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`${CUT}
      varying vec2 st; varying vec3 offset; varying vec3 light;
      uniform sampler2D map; uniform vec3 haze;
      ${fogGLSL}
      void main(){
        #ifdef SOLID
          vec4 c=texture2D(map,st);
          float a=1.;
        #else
          vec4 c=cut(map,st);
          float a=edgeOf(c.a,.46);
          if(a<=0.)discard;
        #endif
        gl_FragColor=vec4(mix(c.rgb*light,haze,hazeAt(length(offset))),a);
      }`,
  });
  material.addEventListener('dispose',()=>map.dispose());
  const batches=new Map<Group,{points:number[],normals:number[],uv:number[]}>();
  function piece(parent:Group,cell:number,geo:BufferGeometry,x:number,y:number,z:number,yaw=0,pitch=0,roll=0) {
    if(!batches.has(parent)) batches.set(parent,{points:[],normals:[],uv:[]});
    const data=batches.get(parent)!;
    const [u,v,w,h]=rect(cell);
    geo.rotateZ(roll).rotateX(pitch).rotateY(yaw);
    const {position,normal,uv}=geo.attributes, index=geo.index;
    for(let j=0;j<(index?.count??position.count);j++){
      const i=index?index.getX(j):j;
      data.points.push(position.getX(i)+x,position.getY(i)+y,position.getZ(i)+z);
      data.normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      data.uv.push(u+w*uv.getX(i),v+h*uv.getY(i));
    }
    geo.dispose();
  }
  function panel(parent:Group,cell:number,x:number,y:number,z:number,w:number,h:number,yaw=0,pitch=0,roll=0){
    piece(parent,cell,new PlaneGeometry(w,h),x,y,z,yaw,pitch,roll);
  }
  function vessel(parent:Group,cell:number,x:number,y:number,z:number,profile:number[][]) {
    piece(parent,cell,new LatheGeometry(profile.map(([r,h])=>new Vector2(r,h)),32),x,y,z);
  }
  function ring(parent:Group,cell:number,r:number,y:number,h:number,n=12,inset=0) {
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n;
      const p=new Vector3(Math.sin(a),0,Math.cos(a)).multiplyScalar(r);
      panel(parent,cell,p.x,y,p.z,2*r*Math.tan(Math.PI/n),h,a,inset);
    }
  }
  function effect(parent:Group,cell:number,geometry:BufferGeometry,flow=false){
    const surface=new ShaderMaterial({
      uniforms:{map:{value:map},area:{value:rect(cell)}, phase:{value:0}, alpha:{value:1}, sun:light.uniforms.sun,shade:light.uniforms.shade},
      side:DoubleSide,transparent:!flow,depthWrite:flow,
      vertexShader:`
        varying vec2 v;
        void main(){
          v=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`${CUT}
        uniform sampler2D map;uniform vec4 area;uniform float phase,alpha;uniform vec3 sun,shade;
        varying vec2 v;
        void main(){
          vec2 t=v;
          ${flow?'t.y=1.-abs(mod(t.y-phase,2.)-1.);':''}
          vec4 c=cut(map,area.xy+t*area.zw);
          gl_FragColor=vec4(c.rgb*(.87*shade+.4*sun),c.a*alpha);
        }`,
    });
    const mesh=new Mesh(geometry,surface);
    parent.add(mesh);
    return mesh;
  }
  function finish(){
    for(const [parent,data] of batches){
      const geo=new BufferGeometry();
      geo.setAttribute('position',new Float32BufferAttribute(data.points,3));
      geo.setAttribute('normal',new Float32BufferAttribute(data.normals,3));
      geo.setAttribute('uv',new Float32BufferAttribute(data.uv,2));
      const mesh=new Mesh(geo,material);
      if(solid)mesh.renderOrder=-1;
      parent.add(mesh);
    }
    batches.clear();
  }
  return {map,panel,piece,vessel,ring,effect,finish};
}
