import { CanvasTexture, DoubleSide, InstancedMesh, Matrix4, PlaneGeometry, RepeatWrapping, ShaderMaterial, type Texture } from 'three';
import type { Kit } from '../viewer';
import { CUT, cutout } from './clear';
import { fogGLSL, seed, tau } from './model';

export function canvas(w:number,h:number) {
  const sheet=document.createElement('canvas');
  sheet.width=w;
  sheet.height=h;
  const ctx=sheet.getContext('2d')!;
  ctx.imageSmoothingQuality='high';
  return ctx;
}

export function horizon(paintHills?: (ctx: CanvasRenderingContext2D) => void) {
  const ctx=canvas(4096,512),rand=seed(416);
  for(let i=0;i<60;i++){
    const x=rand()*4096,y=rand()*252+28;
    for(let j=0;j<40;j++){
      const dx=rand()*194-97;
      ctx.fillStyle='rgba(255,247,224,.24)';
      const u=(x+dx+4096)%4096,v=y+rand()*14,rx=15+rand()*42,ry=(1-Math.abs(dx)/112)*rand()*33;
      ctx.beginPath();
      ctx.ellipse(u,v,rx,ry,0,0,tau);
      if(u<rx||u+rx>4096){
        const other=u<rx?u+4096:u-4096;
        ctx.moveTo(other+rx,v);ctx.ellipse(other,v,rx,ry,0,0,tau);
      }
      ctx.fill();
    }
  }
  if (paintHills) {
    paintHills(ctx);
    return ctx;
  }
  for(let layer=0;layer<3;layer++){
    let noise=0;
    for(let x=0;x<4096;x++){
      noise=noise*.96+rand()*4-2;
      const a=x*tau/4096;
      const ridge=Math.sin(a*11+layer)*24+Math.cos(a*29+layer*3)*15+Math.sin(a*58)*6+noise;
      const y=312+layer*49+ridge;
      ctx.fillStyle=['#8ca4bf','#547c99','#315c65'][layer];
      ctx.fillRect(x,y,1,512-y);
      if(!layer&&ridge<-5){
        ctx.fillStyle='#eeeae4';ctx.fillRect(x,y,1,(-ridge-5)*.58+rand()*7);
      }
      if(layer===2){
        ctx.fillStyle='#284f53';ctx.fillRect(x,y-rand()*13,1,24);
      }
    }
  }
  return ctx;
}

export function surfaces(light:ShaderMaterial) {
  const maps: Texture[]=[];
  function surface(ctx:CanvasRenderingContext2D,billboard=false,far=false,opaque=false){
    const map=cutout(new CanvasTexture(ctx.canvas));
    maps.push(map);
    if(far)map.wrapS=RepeatWrapping;
    return new ShaderMaterial({
      uniforms:{ ...light.uniforms, map:{value:map}},
      side:DoubleSide,transparent:far,depthWrite:!far,alphaToCoverage:!far&&!opaque,
      vertexShader:`
        varying vec2 v;varying vec3 offset;varying float level;
        void main(){
          v=uv;level=.01+uv.y*.98;
          vec4 p=modelMatrix*vec4(position,1.);
          #ifdef USE_INSTANCING
            vec3 base=instanceMatrix[3].xyz;
            vec3 eye=normalize(cameraPosition-base);
            // 카메라가 좌우로 기울어도 나무는 세계의 수직을 따른다.
            vec3 back=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
            vec3 right=length(back.xz)>.0001 ? normalize(vec3(back.z,0.,-back.x)) : vec3(1.,0.,0.);
            vec3 up=cross(back,right);
            vec3 vertical=normalize(mix(vec3(0.,1.,0.),up,abs(eye.y)*.32));
            p=vec4(base+right*position.x*instanceMatrix[0].x+vertical*uv.y*instanceMatrix[1].y,1.);
            v=((uv*.98+.01)*instanceMatrix[2].z+instanceMatrix[2].xy)/4.;
          #endif
          offset=cameraPosition-p.xyz;
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader:`${CUT}
        uniform sampler2D map;uniform vec3 shade,sun,haze;
        ${fogGLSL}
        varying vec2 v;varying vec3 offset;varying float level;
        void main(){
          ${opaque?'vec4 t=texture2D(map,v);float a=1.;':`
          vec4 t=cut(map,v);
          float a=${far?'t.a':'edgeOf(t.a,.46)'};
          if(a<=.01)discard;`}
          vec3 c=t.rgb*(shade*.88+sun*.39)*${billboard?'(.76+.24*level)':'1.'};
          c=mix(c,haze,${far?'.36':'hazeAt(length(offset))'});
          gl_FragColor=vec4(c,a);
        }`,
    });
  }
  return {surface,dispose:()=>maps.forEach(m=>m.dispose())};
}

export function atlas(paths: readonly string[]) {
  if(paths.length>16) throw new RangeError('16 sprites per sheet');
  const images=paths.map(path=>{
    const image=new Image();
    image.src=import.meta.env.BASE_URL+'sprites/'+path;
    return image;
  });
  const load=async()=>{ await Promise.all(images.map(img=>img.decode().catch(()=>{}))); };
  function build(kit:Kit,light:ShaderMaterial,capacity:number,sheet=canvas(1024,1024)) {
    const sheets=surfaces(light), cell=sheet.canvas.width/4;
    images.forEach((image,i)=>{
      if(!image.naturalWidth)return;
      const w=paths[i].startsWith('npc/')?image.width/5:image.width;
      sheet.drawImage(image,0,0,w,image.height,(i%4)*cell,(i>>2)*cell,cell,cell);
    });
    const sprite=sheets.surface(sheet,true);
    const cards=new InstancedMesh(new PlaneGeometry(),sprite,capacity);
    cards.count=0;
    cards.frustumCulled=false;
    kit.scene.add(cards);
    // 한 칸을 단위로 한 그림의 왼쪽 위와 한 변. 일반 그림은 4×4의 한 칸이다.
    function region(u:number,v:number,size:number,x:number,y:number,z:number,w:number,h:number) {
      const mat=new Matrix4().makeScale(w,h,size);
      mat.elements[8]=u;
      mat.elements[9]=4-v-size;
      mat.setPosition(x,y,z);
      cards.setMatrixAt(cards.count,mat);
      return cards.count++;
    }
    function place(id:number,x:number,y:number,z:number,w:number,h:number){
      return region(id%4,id>>2,1,x,y,z,w,h);
    }
    return {place,region,cards,dispose:sheets.dispose};
  }
  return {load,build,size:(id:number)=>({w:images[id].naturalWidth,h:images[id].naturalHeight})};
}
