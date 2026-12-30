import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, LatheGeometry, Mesh,
  PlaneGeometry, ShaderMaterial, Texture, Vector2, Vector3, type Group,
} from 'three';
import { CUT, cutout } from '../kit/clear';
import { load as landscape } from './scenery';
import type { Lot } from './midway';

const images = new Map<string,HTMLImageElement>();

type Sheet = Lot | 'floors' | 'ride-detail' | 'fittings';
export function loadParts(id:Lot,...extras:Sheet[]) {
  const machine=loadMachine(id,...extras);
  return async () => { await Promise.all([landscape(),machine()]); };
}

export function loadMachine(id:Lot,...extras:Sheet[]) {
  return async () => {
    await Promise.all([id,...extras].map(key=>{
      const image=images.get(key) ?? new Image();
      if(!image.src) image.src=import.meta.env.BASE_URL+'view3d/'+key+'.webp';
      images.set(key,image);
      return image.decode();
    }));
  };
}

// 한 덩어리로 움직이는 부품끼리 합친다.
export function paintwork(light:ShaderMaterial,id:Sheet) {
  const map=cutout(new Texture(images.get(id)));
  map.anisotropy=8;
  map.needsUpdate=true;
  const material=new ShaderMaterial({
    side:DoubleSide,alphaToCoverage:true,
    uniforms:{...light.uniforms,map:{value:map}},
    vertexShader:`
      varying vec2 st; varying float d; varying vec3 light;
      uniform vec3 sun,shade;
      void main(){
        st=uv;
        vec4 p=modelMatrix*vec4(position,1.);
        d=length(p.xyz-cameraPosition);
        vec3 n=normalize(mat3(modelMatrix)*normal);
        light=shade*.93+sun*(.25+.29*abs(dot(n,normalize(vec3(.7,.65,-.43)))));
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`${CUT}
      varying vec2 st; varying float d; varying vec3 light;
      uniform sampler2D map; uniform vec3 haze;
      void main(){
        vec4 c=cut(map,st);
        float a=edgeOf(c.a,.46);
        if(a<=0.)discard;
        gl_FragColor=vec4(mix(c.rgb*light,haze,.83*smoothstep(3.,157.,d)),a);
      }`,
  });
  material.addEventListener('dispose',()=>map.dispose());
  const cols=id==='carousel'?4:id==='floors'?2:3, rows=['ship','swing','cups','bump','drop','wheel'].includes(id)?4:2;
  const batches=new Map<Group,{points:number[],normals:number[],uv:number[]}>();
  function piece(parent:Group,cell:number,geo:BufferGeometry,x:number,y:number,z:number,yaw=0,pitch=0,roll=0) {
    if(!batches.has(parent)) batches.set(parent,{points:[],normals:[],uv:[]});
    const data=batches.get(parent)!;
    geo.rotateZ(roll).rotateX(pitch).rotateY(yaw);
    const {position,normal,uv}=geo.attributes, index=geo.index;
    for(let j=0;j<(index?.count??position.count);j++){
      const i=index?index.getX(j):j;
      data.points.push(position.getX(i)+x,position.getY(i)+y,position.getZ(i)+z);
      data.normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      data.uv.push((cell%cols+.032+.936*uv.getX(i))/cols,1-(Math.floor(cell/cols)+.032+.936*(1-uv.getY(i)))/rows);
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
      uniforms:{map:{value:map}, phase:{value:0}, alpha:{value:1}, sun:light.uniforms.sun,shade:light.uniforms.shade},
      side:DoubleSide,transparent:!flow,depthWrite:flow,
      vertexShader:`
        varying vec2 v;
        void main(){
          v=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform sampler2D map;uniform float phase,alpha;uniform vec3 sun,shade;
        varying vec2 v;
        void main(){
          vec2 t=v;
          ${flow?'t.y=1.-abs(mod(t.y-phase,2.)-1.);':''}
          vec4 c=texture2D(map,(vec2(${cell%cols}.,${rows-1-Math.floor(cell/cols)}.)+t*.93+.035)/vec2(${cols}.,${rows}.));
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
      parent.add(new Mesh(geo,material));
    }
    batches.clear();
  }
  return {map,panel,piece,vessel,ring,effect,finish};
}
