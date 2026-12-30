import { CanvasTexture, DoubleSide, InstancedMesh, Matrix4, NearestFilter, PlaneGeometry, ShaderMaterial, type Texture } from 'three';
import type { Kit } from '../viewer';
import { seed, tau } from './model';

export function canvas(w:number,h:number) {
  const sheet=document.createElement('canvas');
  sheet.width=w;
  sheet.height=h;
  const ctx=sheet.getContext('2d')!;
  ctx.imageSmoothingEnabled=false;
  return ctx;
}

export function horizon(paintHills?: (ctx: CanvasRenderingContext2D) => void) {
  const ctx=canvas(4096,512),rand=seed(416);
  for(let i=0;i<60;i++){
    const x=rand()*4096,y=rand()*252+28;
    for(let j=0;j<40;j++){
      const dx=rand()*194-97;
      ctx.fillStyle='rgba(255,247,224,.24)';
      ctx.beginPath();ctx.ellipse(x+dx,y+rand()*14,15+rand()*42,(1-Math.abs(dx)/112)*rand()*33,0,0,tau);ctx.fill();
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

export function surfaces(kit:Kit,light:ShaderMaterial) {
  const maps: Texture[]=[];
  function surface(ctx:CanvasRenderingContext2D,billboard=false,far=false){
    const map=new CanvasTexture(ctx.canvas);
    maps.push(map);
    map.magFilter=NearestFilter;
    return new ShaderMaterial({
      uniforms:{ ...light.uniforms, map:{value:map}},
      side:DoubleSide,transparent:far,depthWrite:!far,
      vertexShader:`
        varying vec2 v;varying float distanceToEye;
        void main(){
          v=uv;
          vec4 p=modelMatrix*vec4(position,1.);
          #ifdef USE_INSTANCING
            vec3 base=instanceMatrix[3].xyz;
            vec3 eye=normalize(cameraPosition-base);
            vec3 across=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
            vec3 up=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
            vec3 right=normalize(vec3(across.x,0.,across.z)+vec3(.00001,0.,0.));
            vec3 vertical=normalize(mix(vec3(0.,1.,0.),up,clamp(abs(eye.y)*.85,0.,.87)));
            p=vec4(base+right*position.x*instanceMatrix[0].x+vertical*uv.y*instanceMatrix[1].y,1.);
            v=(uv*.98+.01+instanceMatrix[2].xy)/4.;
          #endif
          distanceToEye=length(cameraPosition-p.xyz);
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader:`
        uniform sampler2D map;uniform vec3 shade,sun,haze;
        varying vec2 v;varying float distanceToEye;
        void main(){
          vec4 t=texture2D(map,v);
          if(t.a<${far?'.02':'.46'})discard;
          vec3 c=t.rgb*(shade*.88+sun*.39)*${billboard?'(.76+.24*fract(v.y*4.))':'1.'};
          c=mix(c,haze,${far?'.36':'smoothstep(4.,151.,distanceToEye)*.81'});
          ${kit.dots?'c=floor(c*24.+.5)/24.;':''}
          gl_FragColor=vec4(c,t.a);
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
  function build(kit:Kit,light:ShaderMaterial,capacity:number,sheet=canvas(512,512)) {
    const sheets=surfaces(kit,light);
    images.forEach((image,i)=>{
      if(!image.naturalWidth)return;
      const w=paths[i].startsWith('npc/')?image.width/5:image.width;
      sheet.drawImage(image,0,0,w,image.height,(i%4)*128,(i>>2)*128,128,128);
    });
    const sprite=sheets.surface(sheet,true);
    const cards=new InstancedMesh(new PlaneGeometry(),sprite,capacity);
    cards.count=0;
    cards.frustumCulled=false;
    kit.scene.add(cards);
    function place(id:number,x:number,y:number,z:number,w:number,h:number) {
      const mat=new Matrix4().makeScale(w,h,1);
      mat.elements[8]=id%4;
      mat.elements[9]=3-(id>>2);
      mat.setPosition(x,y,z);
      cards.setMatrixAt(cards.count,mat);
      return cards.count++;
    }
    return {place,cards,dispose:sheets.dispose};
  }
  return {load,build,size:(id:number)=>({w:images[id].naturalWidth,h:images[id].naturalHeight})};
}
