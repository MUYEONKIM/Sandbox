import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, InstancedMesh, Matrix4, Points, ShaderMaterial, Vector3, type Group } from 'three';
import { tall } from '../kit/clear';

/** 전구의 빛무리. sides는 보는 쪽에서 오른쪽으로 비킨 거리 */
export function bulbs(locations:number[], radii:number[], sides:number[]=radii.map(()=>0), chase=false) {
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(locations,3));
  geo.setAttribute('radius',new Float32BufferAttribute(radii,1));
  geo.setAttribute('side',new Float32BufferAttribute(sides,1));
  const light=new ShaderMaterial({
    uniforms:{time:{value:0},tall},transparent:true,depthWrite:false,blending:AdditiveBlending,
    vertexShader:`
      attribute float radius;attribute float side;varying vec3 color;uniform float time,tall;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float w=sin(float(gl_VertexID)*1.3+time*4.);
        color=${chase?'mix(vec3(1.,.21,.07),vec3(.42,.77,1.),smoothstep(-.4,.6,w))*(.55+.45*w)':'vec3(1.,.55,.12)'};
        gl_PointSize=clamp(radius*tall*2./max(1.,-p.z),tall*.012,tall*${chase?'.095':'.32'});
        p.x+=side;
        p.z+=radius*.5;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 color;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(color,pow(max(0.,1.-d),3.)*.63);
      }`,
  });
  return new Points(geo,light);
}

export function lamps(group: Group, chase=false) {
  const locations:number[]=[], radii:number[]=[];
  const m=new Matrix4(), v=new Vector3();
  for(const mesh of group.children) {
    if(!(mesh instanceof InstancedMesh) || !mesh.instanceColor)continue;
    for(let i=0;i<mesh.count;i++){
      if(mesh.instanceColor.getX(i)<1.11 || mesh.instanceColor.getZ(i)>2)continue;
      mesh.getMatrixAt(i,m);
      v.setFromMatrixPosition(m);
      locations.push(v.x,v.y,v.z);
      radii.push(Math.min(2,Math.max(.08,m.getMaxScaleOnAxis())));
    }
  }
  const points=bulbs(locations,radii,undefined,chase);
  group.add(points);
  return (time:number)=>{points.material.uniforms.time.value=time;};
}
