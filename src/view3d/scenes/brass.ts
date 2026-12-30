import { Color, LatheGeometry, Mesh, ShaderMaterial, Vector2, type Object3D } from 'three';

// Turn the socket, two beads, neck and grip as a single piece around the stem.
export function brassGrip(parent: Object3D, light: ShaderMaterial, x: number, y: number, z: number, radius: number) {
  const profile = [
    [0, -1.68],
    [0.48, -1.68],
    [0.6, -1.6],
    [0.6, -1.51],
    [0.47, -1.46],
    [0.42, -1.28],
    [0.57, -1.24],
    [0.61, -1.16],
    [0.55, -1.09],
    [0.38, -1.05],
  ].map(([r, h]) => new Vector2(r, h));
  for (let i = -6; i <= 8; i++) {
    const theta = (i * Math.PI) / 16;
    profile.push(new Vector2(Math.cos(theta), Math.sin(theta)));
  }
  const grip = turned(parent, light, profile);
  grip.position.set(x, y, z);
  grip.scale.setScalar(radius);
  return grip;
}

export function turned(parent: Object3D, light: ShaderMaterial, profile: Vector2[], tint = 0xffa338) {
  const metal = new ShaderMaterial({
    uniforms: { sun: light.uniforms.sun, shade: light.uniforms.shade, tint: { value: new Color(tint).convertLinearToSRGB() } },
    vertexShader: `
      varying vec3 n, eye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        n=normalMatrix*normal;
        eye=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform vec3 sun, shade, tint;
      varying vec3 n, eye;
      void main(){
        vec3 normal=normalize(n), v=normalize(eye);
        vec3 key=normalize(vec3(-.6,.73,.5));
        vec3 mirror=reflect(-v,normal);
        float lit=max(0.,dot(normal,key));
        float glint=pow(max(0.,dot(key,mirror)),22.);
        float rim=pow(clamp(1.-dot(normal,v),0.,1.),2.);
        vec3 reflection=mix(vec3(.46,.19,.1),vec3(1.,.8,.56),smoothstep(-.18,.12,mirror.y));
        vec3 c=tint*(shade*reflection+sun*lit*.69);
        c+=sun*(glint*1.1+rim*.46+vec3(.24,.17,.09)*exp(-14.*abs(mirror.y+.65)));
        gl_FragColor=vec4(floor(c*24.+.5)/24.,1.);
      }`,
  });
  const grip = new Mesh(new LatheGeometry(profile, 28), metal);
  parent.add(grip);
  return grip;
}
