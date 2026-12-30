import { CircleGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';
import { gritMap, RIPPLE } from '../kit/clear';
import { Model } from '../kit/model';
import type { Kit } from '../viewer';
import { cutouts, sheet } from './city-art';
import { loadTrees, outdoors } from './city-land';
import { flurries, lights } from './river-light';

const art = sheet('lanterns', 'bridge market', {
  row: 'view3d/river-boat/row.webp',
  shops: 'view3d/river-boat/shops.webp',
});
export async function loadBank() {
  await Promise.all([art.load(), loadTrees()]);
}

export function riverBank(kit: Kit, high: boolean) {
  const land = outdoors(kit);
  const { m, tree, rand } = land,
    { scene } = kit;
  const paper = cutouts(kit, art.image);
  const night = kit.night || kit.phase === 'dawn';
  const time = { value: 0 },
    ripple = { value: new Vector2() },
    age = { value: 20 };
  // The ripples and reflections are evaluated in river coordinates, without rendering a second scene.
  const water = new Mesh(
    new PlaneGeometry(70, 162),
    new ShaderMaterial({
      uniforms: { grit: { value: gritMap() }, time, ripple, age, dusk: { value: night ? 1 : kit.phase === 'sunset' ? 0.62 : 0 } },
      vertexShader: `varying vec3 p;
      void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec3 p;
      uniform float time,age,dusk;
      uniform vec2 ripple;
      ${RIPPLE}
      void main(){
        vec2 delta=p.xz-cameraPosition.xz;
        float d=length(delta);
        vec2 ray=delta/max(.01,d);
        float calm=1.-smoothstep(.35,1.4,max(fwidth(p.z)*2.,fwidth(p.x)*3.));
        float wave=(sin(p.z*2.+time*.87)+sin(p.x*3.-time))*calm;
        vec2 r=ripples(p.xz+wave*.04,time);
        float fleck=r.x, rippleNoise=mix(.5,noise(p.xz*vec2(.5,1.7)+time*.3),calm);
        vec3 c=mix(vec3(.085,.43,.59),vec3(.035,.13,.244),dusk);
        c+=vec3(.038,.064,.08)*(fleck+.44*wave+rippleNoise-.8);
        c+=vec3(.21,.26,.26)*r.y*(1.-.45*dusk);
        float x=ray.x/max(.04,abs(ray.y))+.009*wave+.046*(fleck-.5);
        float moon=1.-smoothstep(.01,.092,abs(x-.27));
        float span=abs(15.-abs(p.x));
        float bank=(1.-smoothstep(0.,7.5,span))*smoothstep(.3,.8,rippleNoise);
        float bridge=(1.-smoothstep(.0,.046,abs(abs(x)-.155)+wave*.009))*smoothstep(4.,30.,d);
        c+=vec3(.96,.55,.21)*(.14+dusk)*(.5*bank+.46*bridge)*(fleck*1.1+r.y*.4);
        c+=vec3(1.,.82,.49)*moon*(smoothstep(.4,.72,fleck)*.8+r.y*.5)*smoothstep(.4,12.,d);
        float crest=length(p.xz-ripple)-age*1.14;
        c+=vec3(.47,.69,.73)*max(0.,1.-age*.49)*(1.-smoothstep(.0,.036,abs(crest+.012*wave)));
        c*=.74+.26*smoothstep(0.,4.,abs(p.z+33.));
        gl_FragColor=vec4((c),1.);
      }`,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.z = -24;
  scene.add(water);
  const shadows = new InstancedMesh(
    new CircleGeometry(1, 18).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: 0x240f29, transparent: true, depthWrite: false, opacity: 0.31 }),
    180,
  );
  shadows.count = 0;
  scene.add(shadows);
  function shadow(x: number, z: number, w: number, d: number) {
    shadows.setMatrixAt(shadows.count++, new Matrix4().makeScale(w, 1, d).setPosition(x, 1.105, z));
  }
  const spark: number[] = [];
  function lamp(x: number, y: number, z: number, h = 2.8) {
    m.post(0x3a3033, x, y + h * 0.5, z, 0.104, h);
    m.post(0xbd8449, x, y + 0.29, z, 0.26, 0.58);
    m.post(0x463033, x, y + h + 0.39, z, 0.65, 0.31, true);
    m.box(0xffcb61, x, y + h, z, 0.37, 0.57, 0.37, 0, true);
    spark.push(x, y + h, z);
  }
  for (const s of [-1, 1]) {
    m.box(0x8f786e, s * 25, 0.04, -20, 20, 2.1, 145, 0, false, 'stone');
    m.box(0xcfb48d, s * 15, 1.05, -20, 0.68, 0.27, 145, 0, false, 'brick');
    for (let j = -8; j <= 4; j++) {
      const z = j * 10;
      const house = paper.place(scene, j % 3 ? 'shops' : 'row', s * 23, 5, z, 10.5, 8, (-s * Math.PI) / 2);
      if (night) house.material.color.setHex(0xb3988a);
      for (let k = 0; k < 5; k++) {
        tree(k % 3, s * (19 + rand() * 3), 1, z + rand() * 9 - 4.5, 4, 4 + rand() * 6);
        const flower = z + rand() * 9 - 4.5;
        if (j % 2 || Math.abs(flower - z - 3) > 2.1) {
          tree(8 + (k % 4), s * 16, 1.1, flower, 1.46, 1.1);
          shadow(s * 16, flower, 0.68, 0.56);
        }
      }
      if (j % 2 === 0) {
        tree(s < 0 ? 4 : 5, s * 16.7, 1.1, z + 3, 0.99, 1.91);
        shadow(s * 16.7, z + 3, 0.44, 0.36);
      }
      lamp(s * 15.1, 1.19, z);
      if (j < 1 && j > -6) {
        const stall = paper.place(scene, 'market', s * 18, 2.76, z, 4.8, 3.42, -s * 1.18);
        shadow(s * 18, z, 1.38, 2.36);
        stall.material.color.setHex(0xffdbb6);
        spark.push(s * 17.6, 3.5, z);
      }
    }
  }
  for (let i = 0; i < 140; i++) {
    const a = i * 2.4,
      r = 64 + rand() * 32;
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    if (Math.abs(x) > 17) tree(i % 3, x, 0, z, 9, 8 + rand() * 6);
  }
  m.box(0x41634b, 0, 0.2, -96, 52, 1.8, 15, 0, false, 'stone');
  for (let i = -5; i <= 5; i++) tree(Math.abs(i) % 3, i * 4.2, 0.99, -93 + (i % 2) * 1.5, 8, 7 + rand() * 4);
  const bridge = paper.place(scene, 'bridge', 0, 4.24, -32, 34, 8.6);
  bridge.material.color.setHex(night ? 0xd2b79f : 0xffdfc4);
  m.box(0x846852, 0, 4.04, -33.2, 34, 0.36, 2.25, 0, false, 'stone');
  for (const x of [-16.2, -5, 5, 16.2]) m.post(0x947562, x, 2, -33.1, 1.82, 4);
  for (const x of [-14.8, -6.1, 0, 6.1, 14.8]) spark.push(x, 5.57, -31.89);
  const moon = new Mesh(new CircleGeometry(3.85, 40), new MeshBasicMaterial({ color: night ? 0xffedb7 : 0xffd079 }));
  moon.position.set(high ? 3 : 25, high ? 25 : 27, -92);
  scene.add(moon);
  lights(kit, [moon.position.x, moon.position.y, -91], 26);
  const glow = lights(kit, spark, 4.3).points;
  glow.material.opacity = night ? 1 : kit.phase === 'sunset' ? 0.65 : 0.17;
  const snow = flurries(kit);
  if (high) {
    const post = new Model(land.light);
    post.post(0xad8361, 0, 4.29, 0, 6, 8.5);
    scene.add(post.group());
  }
  return {
    ...land,
    water,
    ripple,
    age,
    tick(t: number, dt: number) {
      time.value = t;
      age.value += dt;
      snow?.(dt);
    },
    dispose() {
      land.dispose();
      paper.dispose();
    },
  };
}
