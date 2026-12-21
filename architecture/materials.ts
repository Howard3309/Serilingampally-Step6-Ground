import * as T from "three";
import {
  belowBloom,
  foliage,
  glazingShader,
  masonry,
  meadowShader,
  pavingShader,
  roadShader,
  skylineShader,
} from "./finishes";

export const mapNames = [
  "clay.jpeg",
  "timber.jpeg",
  "glazing.jpeg",
  "street.jpeg",
  "pavers.jpeg",
  "shade.png",
  "frond.webp",
  "tree0.webp",
  "tree1.webp",
  "tree2.webp",
  "vines0.webp",
  "vines1.webp",
  "vines2.webp",
  "lawn.jpeg",
  "skyline.jpeg",
  "windows.jpeg",
  "plaster-normal.jpeg",
  "paving-normal.jpeg",
  "asphalt-normal.jpeg",
  "render.jpeg",
  "meadow.jpeg",
  "boxwood.jpeg",
];
export function surfaces(textures: T.Texture[]) {
  function map(i: number, x = 1, y = x) {
    const tex = textures[i];
    tex.colorSpace = mapNames[i].endsWith("-normal.jpeg") ? T.NoColorSpace : T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(x, y);
    tex.anisotropy = i < 5 ? 4 : 2;
    return tex;
  }
  const base = (name: string, color: T.ColorRepresentation) => new T.MeshLambertMaterial({ name, color });
  const paint = new T.MeshStandardMaterial({
    name: "Car paint",
    metalness: 0.23,
    roughness: 0.29,
    side: T.DoubleSide,
  });
  const neighbour = base("East neighbour", 0xffffff);
  neighbour.onBeforeCompile = (shader) => {
    // Keep the same sight line as the foreground tree cutaway when
    // the user moves behind the neighbouring block on the east road.
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      `
    #include <project_vertex>
    if(cameraPosition.x < -38. && abs(cameraPosition.z)<-.92*cameraPosition.x)
       gl_Position=vec4(2.,2.,2.,1.);
   `,
    );
  };
  const metal = base("Graphite", 0x505461);
  const render = map(19, 0.39);
  const plaster = map(16);
  function finish(name: string, fired = false) {
    const material = new T.MeshStandardMaterial({
      name,
      map: fired ? map(0, 0.39) : render,
      normalMap: plaster,
      normalScale: new T.Vector2().setScalar(fired ? 0.46 : 0.21),
      roughness: fired ? 0.79 : 0.87,
    });
    masonry(material, fired);
    return material;
  }
  const chalk = finish("Limestone");
  const white = finish("White render");
  const clay = finish("Terracotta", true);
  // Front panel target near sRGB (172,129,103). Compensate for the
  // fired texture, sun colour and ACES in linear RGB.
  clay.color.setRGB(1.2, 1.84, 2.34);
  const wood = new T.MeshStandardMaterial({
    name: "Slatted teak",
    color: 0x9c725f,
    map: map(1, 0.6),
    roughness: 0.7,
  });
  const rail = new T.MeshStandardMaterial({
    name: "Railings",
    color: 0xaab1ba,
    roughness: 0.63,
    metalness: 0.11,
  });
  // One 127 mm bay of the far-field guard. Actual pickets are used close up.
  const bars = new Uint8Array(32 * 128 * 4).fill(255);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 32; x++) {
      if (x > 2 && x < 29 && y > 5 && y < 120) bars[(x + 32 * y) * 4 + 3] = 0;
    }
  const barTex = new T.DataTexture(bars, 32, 128);
  barTex.wrapS = T.RepeatWrapping;
  barTex.generateMipmaps = true;
  barTex.minFilter = T.LinearMipMapLinearFilter;
  barTex.magFilter = T.LinearFilter;
  barTex.needsUpdate = true;
  const ribbon = new T.MeshLambertMaterial({
    name: "Rail pattern",
    map: barTex,
    color: 0xaab1ba,
    alphaToCoverage: true,
    side: T.DoubleSide,
  });
  ribbon.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
     #include <map_fragment>
     diffuseColor.a=smoothstep(.0,.64,diffuseColor.a);
   `,
    );
  };
  const glazing = map(2);
  const glass = new T.MeshStandardMaterial({
    name: "Solar glass",
    map: glazing,
    roughness: 0.145,
    metalness: 0.08,
    color: 0x95b0bc,
    envMapIntensity: 0.84,
  });
  const lit = glass.clone();
  glass.onBeforeCompile = lit.onBeforeCompile = glazingShader;
  lit.name = "Occupied windows";
  lit.emissiveMap = glazing;
  lit.emissive.set(0xffae58);
  const led = new T.MeshBasicMaterial({ name: "Recessed lighting", color: 0xffefcf });
  const lantern = new T.MeshBasicMaterial({ name: "Bollards", color: 0xffedc5 });
  const asphalt = new T.MeshStandardMaterial({
    name: "Asphalt",
    map: map(3, 0.22),
    roughness: 0.34,
    normalMap: map(18, 0.38),
    normalScale: new T.Vector2(0.21, 0.21),
    metalness: 0.09,
  });
  asphalt.onBeforeCompile = roadShader;
  const pavers = new T.MeshStandardMaterial({
    name: "Paving",
    map: map(4, 0.32),
    normalMap: map(17, 0.32),
    normalScale: new T.Vector2(0.68, 0.68),
    roughness: 0.78,
  });
  pavers.onBeforeCompile = pavingShader;
  const markings = new T.MeshLambertMaterial({ name: "Road paint", color: 0xfffaf1, map: render });
  const hedge = new T.MeshLambertMaterial({ name: "Kerb planting", map: map(21, 2) });
  hedge.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying float vHedge;\n" +
      shader.vertexShader.replace(
        "#include <uv_vertex>",
        `
      #include <uv_vertex>
      vHedge = position.y;
      vMapUv += instanceMatrix[3].xz;
    `,
      );
    shader.fragmentShader = "varying float vHedge;\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
      #ifdef USE_COLOR
        diffuseColor.rgb *= (.52 + vColor.rgb*1.2)*(.51+.59*smoothstep(-.45,.88,vHedge));
      #endif
    `,
    );
  };
  const bark = new T.MeshLambertMaterial({ name: "Palm bark", map: render });
  bark.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `
      #include <uv_vertex>
      vMapUv=uv*vec2(2.,7.);
    `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      #include <map_fragment>
      float ring=fract(vMapUv.y*6.+.12*sin(vMapUv.x*5.));
      diffuseColor.rgb*=.71+.35*smoothstep(.03,.31,ring)+.17*ring;
    `,
    );
  };
  const water = new T.MeshStandardMaterial({
    name: "Pool",
    roughness: 0.18,
    color: 0x4bb2bf,
    metalness: 0.28,
  });
  const grass = base("Garden", 0x617144);
  const lawn = new T.MeshLambertMaterial({ name: "Lawn", map: map(13, 0.058) });
  lawn.onBeforeCompile = meadowShader(map(20));
  const skyline = new T.MeshLambertMaterial({
    name: "Distant neighbours",
    map: map(14),
    emissiveMap: map(15),
    emissive: 0xffb66b,
  });
  skyline.onBeforeCompile = skylineShader;
  const nightLamps = new T.MeshBasicMaterial({ name: "Entrance lights", color: 0xffffff });
  function cutout(i: number, name: string) {
    const m = new T.MeshLambertMaterial({ name, map: map(i), alphaTest: 0.36, side: T.DoubleSide });
    m.shadowSide = T.DoubleSide;
    return m;
  }
  const leaves = cutout(6, "Palm fronds");
  leaves.color.set(0xb6ceab);
  const trees = [7, 8, 9].map((i) => cutout(i, "Canopy"));
  const wind = { value: 0 };
  foliage(leaves, wind, true);
  for (const tree of trees) foliage(tree, wind, false);
  // Wind advances on active frames only. Never schedule another frame or
  // update the static shadow map just for a few centimetres of leaf motion.
  const advanceWind = (seconds: number) => {
    wind.value += Math.min(0.08, seconds) * 1.45;
  };
  const vines = mapNames.flatMap((name, i) => {
    if (!name.startsWith("vines")) return [];
    const garden = cutout(i, "Hanging gardens");
    garden.map!.wrapT = T.ClampToEdgeWrapping;
    garden.alphaTest = 0.29;
    garden.color.set(0xbcc2aa);
    garden.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        float strand = sin(vMapUv.x*177. + vMapUv.y*.87);
        float canopy = smoothstep(.66,1.,vMapUv.y);
        outgoingLight *= (.82 + .16*strand)*(1.-.29*canopy);
        #include <opaque_fragment>
      `,
      );
    };
    return [garden];
  });
  const shade = new T.MeshBasicMaterial({
    name: "Contact shade",
    map: map(5),
    color: 0x130f09,
    transparent: true,
    depthWrite: false,
    opacity: 0.7,
  });
  const glow = new T.MeshBasicMaterial({
    name: "Warm pools",
    map: textures[5],
    color: 0xffa14c,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  for (const material of [
    paint,
    neighbour,
    asphalt,
    pavers,
    markings,
    clay,
    white,
    chalk,
    wood,
    glass,
    rail,
    metal,
    ribbon,
    grass,
    lawn,
    water,
    leaves,
    hedge,
    bark,
    skyline,
    ...trees,
    ...vines,
  ])
    belowBloom(material);
  const day = new T.Color(0xffeed1),
    night = new T.Color(0xffb975);
  function setLight(t: number) {
    glass.envMapIntensity = lit.envMapIntensity = 1.37 - 1.23 * t;
    asphalt.envMapIntensity = 0.405 - 0.35 * t;
    glass.emissive.set(0x607d91).lerp(night, t);
    glass.emissiveIntensity = 0.085 - 0.066 * t;
    for (const tree of [...trees, leaves, hedge]) {
      tree.emissiveMap = tree.map;
      tree.emissive.set(0xccdfa9);
      tree.emissiveIntensity = tree === hedge ? 0.13 - 0.08 * t : 0.22 - 0.15 * t;
    }
    for (const wall of vines) {
      wall.emissiveMap = wall.map;
      wall.emissive.set(0xb7cf91);
      wall.emissiveIntensity = 0.74 - 0.68 * t;
    }
    lit.emissive.set(0x869ca8).lerp(night, t);
    lit.emissiveIntensity = 0.12 + 5.38 * t;
    led.color
      .copy(day)
      .lerp(night, t)
      .multiplyScalar(1.18 + 7.6 * t);
    lantern.color.copy(day).lerp(night, t).multiplyScalar(1.28);
    wood.emissiveMap = wood.map;
    wood.emissive.set(0xffbc7c);
    wood.emissiveIntensity = 0.018 + 0.46 * t;
    glow.opacity = t * 0.36;
    nightLamps.color.set(0xffebb2).multiplyScalar(1 + 0.5 * t);
    skyline.emissiveIntensity = 0.012 + 0.98 * t;
    clay.emissive.set(0x783f26);
    clay.emissiveIntensity = 0.155 * t;
    white.emissive.set(0xf2f7ff);
    white.emissiveIntensity = 0.073 * (1 - t);
    chalk.emissive.set(0x8e5335);
    chalk.emissiveIntensity = 0.055 * t;
  }
  setLight(0);
  return {
    advanceWind,
    markings,
    hedge,
    bark,
    lawn,
    skyline,
    nightLamps,
    ribbon,
    chalk,
    white,
    metal,
    clay,
    wood,
    glass,
    lit,
    rail,
    led,
    lantern,
    paint,
    neighbour,
    asphalt,
    pavers,
    grass,
    water,
    leaves,
    trees,
    vines,
    shade,
    glow,
    setLight,
  };
}
export type Surfaces = ReturnType<typeof surfaces>;
