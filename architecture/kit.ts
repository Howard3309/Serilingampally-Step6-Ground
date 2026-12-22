/** Metric coordinates, +X west, +Z north. The WebGL and software paths share
 * these three-dimensional primitives. Dimensions of decor are illustrative. */
import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
export type Part = {
  x: number;
  z: number;
  w: number;
  d: number;
  y: number;
  h: number;
  color: number;
  kind: number;
  r: number;
  zone: string;
};
export type Pt = [number, number];
export type Frame = (x: number, z: number) => Pt;
export class Kit {
  parts: Part[] = [];
  zone = "";
  constructor(public point: Frame = (x, z) => [x, z]) {}
  add(x: number, z: number, w: number, d: number, y: number, h: number, color: number, kind = 0, r = 0) {
    const [u, v] = this.point(x, z),
      [a, b] = this.point(x + w, z + d);
    if (Math.abs(a - u) < 0.0001 || Math.abs(v - b) < 0.0001 || h <= 0) return;
    this.parts.push({
      x: u,
      z: v,
      w: Math.abs(a - u),
      d: Math.abs(v - b),
      y,
      h,
      color,
      kind,
      r,
      zone: this.zone,
    });
  }
  rect(x: number, z: number, a: number, b: number, y: number, h: number, c: number, k = 0) {
    this.add((x + a) / 2, (z + b) / 2, a - x, b - z, y, h, c, k);
  }
}
const vertex = `
attribute float owner;
attribute float finish;
uniform float lifts[64];
uniform float alpha[64];
uniform float fade;
uniform float raise;
varying vec4 paint;
varying vec3 n;
varying vec3 p;
varying float kind;
varying float raised;
void main(){
 int i=int(owner+.5);
 vec4 vert=instanceMatrix*vec4(position,1.);
 raised=lifts[i];
 vert.y+=raised;
 raised+=raise; p=vert.xyz;
 n=normalize(mat3(instanceMatrix)*normal);
 paint=vec4(instanceColor,fade*alpha[i]);
 kind=finish;
 gl_Position=projectionMatrix*modelViewMatrix*vert;
 if(finish>10.5 && raised<.001) gl_Position=vec4(2.,2.,2.,1.);
}`;
const fragment = `
uniform float night;
varying vec4 paint;
varying vec3 n;
varying vec3 p;
varying float kind;
varying float raised;
float hash(vec2 q){return fract(sin(dot(floor(q),vec2(127.1,311.7)))*43758.54);}
void main(){
 vec3 N=normalize(n);
 vec3 c=paint.rgb;
 float light=.60+.22*N.y+.31*max(dot(normalize(vec3(.56,.76,-.34)),N),0.);
 light*=.88+.12*smoothstep(.0,1.3,p.y);
 vec2 q=p.xz;
 if(kind>3.5&&kind<6.5 && N.y>.6){
  bool wood=kind>4.5&&kind<5.5;
  vec2 uv=wood?q*vec2(5.0,.55):q*.84;
  if(wood)uv.y+=hash(vec2(uv.x,0.));
  vec2 grid=abs(fract(uv+.5)-.5)/max(fwidth(uv),vec2(.001));
  float seam=1.-smoothstep(.05,.8,min(grid.x,grid.y));
  float grain=hash(q*vec2(75.,wood?4.:63.))-.5;
  float vein=sin(q.x*3.+q.y*1.8+.7*sin(q.y*4.)+.45*sin(q.x*4.-q.y*5.));
  light*=1.-seam*(wood?.14:.061)+grain*.065-(!wood?.054*pow(abs(vein),19.):0.);
 }
 if(kind>7.5&&kind<8.5) light*=.87+.24*hash(q*36.);
 c*=light*mix(1.,.60,night);
 if(kind>8.5)c+=vec3(.5,.29,.08)*(.4+night);
 if(kind>6.5&&kind<7.5)c+=raised*vec3(1.5,.78,.29);
 if(kind>9.5)c=paint.rgb;
 gl_FragColor=vec4(c,paint.a*(kind>10.5?smoothstep(.0,.48,raised):1.));
 #include <colorspace_fragment>
}`;
export function buildPackets(kit: Kit, name: string, ids: string[]) {
  if (ids.length >= 64) throw new Error("Section exceeds the instance palette");
  const lifts = new Float32Array(64),
    alpha = new Float32Array(64).fill(1);
  const uniforms = {
    raise: { value: 0 },
    lifts: { value: lifts },
    alpha: { value: alpha },
    fade: { value: 1 },
    night: { value: 0 },
  };
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: true,
    toneMapped: false,
  });
  const group = new T.Group();
  group.name = name;
  group.renderOrder = 3500;
  const transform = new T.Matrix4(),
    color = new T.Color();
  for (const [shape, geometry] of [
    new T.BoxGeometry(),
    new RoundedBoxGeometry(1, 1, 1, 1, 0.14),
    new T.CylinderGeometry(0.5, 0.5, 1, 16),
    new T.SphereGeometry(0.5, 10, 7),
  ].entries()) {
    const parts = kit.parts.filter((p) => (p.kind >= 1 && p.kind <= 3 ? p.kind : 0) === shape);
    if (!parts.length) {
      geometry.dispose();
      continue;
    }
    const mesh = new T.InstancedMesh(geometry, mat, parts.length);
    mesh.name = ["Walls and finishes", "Upholstery", "Turned details", "Foliage and porcelain"][shape];
    const owner = new Float32Array(parts.length),
      finish = new Float32Array(parts.length);
    parts.forEach((p, i) => {
      transform
        .makeRotationY(p.r)
        .scale(new T.Vector3(p.w, p.h, p.d))
        .setPosition(p.x, p.y + p.h / 2, p.z);
      mesh.setMatrixAt(i, transform);
      mesh.setColorAt(i, color.setHex(p.color));
      owner[i] = ids.indexOf(p.zone) + 1;
      finish[i] = p.kind;
    });
    geometry.setAttribute("owner", new T.InstancedBufferAttribute(owner, 1));
    geometry.setAttribute("finish", new T.InstancedBufferAttribute(finish, 1));
    mesh.frustumCulled = false;
    mesh.renderOrder = 10 + shape;
    group.add(mesh);
  }
  return {
    group,
    uniforms,
    ids,
    kit,
    dispose() {
      group.children.forEach((n) => {
        if (n instanceof T.InstancedMesh) {
          n.geometry.dispose();
          n.dispose();
        }
      });
      mat.dispose();
    },
  };
}
export type Packets = ReturnType<typeof buildPackets>;
