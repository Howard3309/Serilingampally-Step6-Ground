import { roof, finCrown } from "@/data/project";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import * as T from "three";
import { asset } from "@/lib/asset";
import { useViewer } from "@/lib/viewer";
import type { Surfaces } from "@/architecture/materials";

const skyVertex = `
  varying vec3 ray;
  void main(){
    ray=position;
    vec4 c=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);
    gl_Position=c.xyww;
  }`;
const skyFragment = `
 uniform sampler2D panorama;
 uniform float dusk;
 varying vec3 ray;
 float noise(vec2 p){
   vec3 a=fract(vec3(p.xyx)*vec3(0.1031,0.103,0.0973));
   a+=dot(a,a.yzx+33.33);
   return fract((a.x+a.y)*a.z);
 }
 void main(){
   vec3 v=normalize(ray);
   vec2 uv=vec2(atan(v.z,v.x)*0.159154943+.5,asin(clamp(v.y,-1.,1.))*.318309886+.5);
   vec3 hdr=texture2D(panorama,uv).rgb;
   // Let ACES roll off highlights. Bound the visible sun below the
   // bloom threshold while keeping full radiance in the reflection map.
   float facing = .5+.5*dot(v.xz, normalize(vec2(62.,81.)));
   float belt = 1.-smoothstep(.04,.36,v.y);
   vec3 day=hdr*vec3(.66,.83,1.12);
   day+=vec3(.27,.067,.009)*belt*(.55+facing);
   day*=mix(vec3(1.),vec3(1.22,1.,.77),belt);
   day=mix(vec3(1.36,.83,.51),day,smoothstep(-.03,.17,v.y));
   day*=min(1.,1.52/max(.001,dot(day,vec3(.2126,.7152,.0722))));
   float height=smoothstep(-.04,.4,v.y);
   vec3 night=mix(vec3(.089,.146,.25),vec3(.009,.021,.061),pow(height,.48));
   night+=vec3(.006,.013,.024)*min(hdr.r,2.0);
   vec2 star=uv*1550.;
   night+=smoothstep(.998,.9998,noise(floor(star)))*(1.-smoothstep(.01,.49,length(fract(star)-.5)))*height*.46;
   gl_FragColor=vec4(mix(day,night,dusk),1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   gl_FragColor.rgb+=(noise(gl_FragCoord.xy)-.5)/255.;
 }`;

const honey = new T.Color(0xffe1bd),
  moon = new T.Color(0xb6cdff);
const air = new T.Color(0xf7dec8),
  twilight = new T.Color(0x3b5378);
const bounce = new T.Color(0xf1d5bd),
  nightBounce = new T.Color(0x9081a0);
const skyLight = new T.Color(0xccdffc),
  nightSky = new T.Color(0x8aaaef);

export function Environment({ materials, shadowSize }: { materials: Surfaces; shadowSize: number }) {
  const hdr = useLoader(HDRLoader, asset("/maps/amber.hdr"));
  const night = useViewer((s) => s.night),
    t = useRef(night ? 1 : 0);
  const applied = useRef(-1);
  const sky = useRef<T.ShaderMaterial>(null!);
  const sun = useRef<T.DirectionalLight>(null!),
    fill = useRef<T.HemisphereLight>(null!);
  const { gl, scene, invalidate } = useThree();
  const uniforms = useMemo(() => ({ panorama: { value: hdr }, dusk: { value: 0 } }), [hdr]);
  const fog = useMemo(() => new T.Fog(air, 110 + roof, 316 + roof), []);
  const target = useMemo(() => {
    const a = new T.Object3D();
    a.position.set(0, roof * 0.44, 0);
    return a;
  }, []);
  useLayoutEffect(() => {
    hdr.mapping = T.EquirectangularReflectionMapping;
    // Pre-filter a smaller copy for IBL, preserve full resolution for the visible sky.
    const pmrem = new T.PMREMGenerator(gl);
    const { width, height, data } = hdr.image;
    const small = new Uint16Array((width * height) / 4);
    for (let j = 0; j < height / 4; j++)
      for (let i = 0; i < width / 4; i++) {
        const idx = 4 * (4 * j * width + 4 * i);
        small.set(data.subarray(idx, idx + 4), width * j + 4 * i);
      }
    const ibl = new T.DataTexture(small, width / 4, height / 4, T.RGBAFormat, T.HalfFloatType);
    ibl.mapping = T.EquirectangularReflectionMapping;
    ibl.flipY = hdr.flipY;
    ibl.colorSpace = T.LinearSRGBColorSpace;
    ibl.needsUpdate = true;
    const env = pmrem.fromEquirectangular(ibl);
    ibl.dispose();
    pmrem.dispose();
    scene.environment = env.texture;
    // StandardMaterial otherwise uses the global diffuse environment intensity,
    // overriding the individually animated specular strength of each clone.
    const panes = new Set([materials.glass, materials.lit, materials.asphalt]);
    scene.traverse((part) => {
      if (
        part instanceof T.Mesh &&
        part.material instanceof T.MeshStandardMaterial &&
        (part.material.name === materials.glass.name || part.material.name === materials.lit.name)
      )
        panes.add(part.material);
    });
    for (const surface of panes) surface.envMap = env.texture;
    scene.fog = fog;
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    return () => {
      scene.fog = null;
      scene.environment = null;
      for (const surface of panes) surface.envMap = null;
      env.dispose();
    };
  }, [gl, scene, hdr, fog, materials]);
  useEffect(() => {
    invalidate();
  }, [night, invalidate]);
  useFrame((_, dt) => {
    const dest = night ? 1 : 0;
    const a = Math.sign(dest - t.current) * Math.min(Math.abs(dest - t.current), Math.min(0.25, dt) * 1.64);
    const v = (t.current += a),
      k = v * v * (3 - 2 * v);
    if (v !== dest) invalidate();
    if (!sun.current || !fill.current || !sky.current || applied.current === k) return;
    applied.current = k;
    sun.current.color.copy(honey).lerp(moon, k);
    sun.current.intensity = 2.81 - 2.43 * k;
    fill.current.intensity = 1.08 - 0.66 * k;
    fill.current.color.copy(skyLight).lerp(nightSky, k);
    fill.current.groundColor.copy(bounce).lerp(nightBounce, k);
    // The lower hemisphere provides soft warm bounce below the balconies.
    scene.environmentIntensity = 0.35 - 0.31 * k;
    fog.color.copy(air).lerp(twilight, k);
    sky.current.uniforms.dusk.value = k;
    materials.setLight(k);
  });
  return (
    <>
      <primitive object={target} />
      <hemisphereLight ref={fill} />
      <directionalLight
        ref={sun}
        position={[62, 49, 81]}
        target={target}
        castShadow
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-left={-50}
        shadow-camera-right={50}
        shadow-camera-top={roof + finCrown + 6}
        shadow-camera-bottom={-51}
        shadow-camera-near={5}
        shadow-camera-far={190 + roof}
        shadow-normalBias={0.032}
        shadow-bias={-0.000085}
        shadow-radius={shadowSize / 820}
        shadow-intensity={0.95}
      />
      <mesh frustumCulled={false} renderOrder={999} name="HDR sky">
        <sphereGeometry args={[1, 48, 24]} />
        <shaderMaterial
          ref={sky}
          side={T.BackSide}
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={skyVertex}
          fragmentShader={skyFragment}
          toneMapped
        />
      </mesh>
    </>
  );
}
