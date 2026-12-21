import * as T from "three";
import { siteX, siteZ } from "@/data/project";

type Standard = T.MeshStandardMaterial;
type Shader = Parameters<T.Material["onBeforeCompile"]>[0];

// Keep the light budget in one HDR colour buffer. Leave room above the
// threshold exclusively for recessed LEDs and the brightest occupied panes.
// Unlike a second selective render this does not re-draw each building level.
export function belowBloom(material: T.Material) {
  const apply = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + ":diffuse";
  material.onBeforeCompile = function (shader, renderer) {
    apply.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      outgoingLight *= min(1., 1.55 / max(.001, dot(outgoingLight, vec3(.2126,.7152,.0722))));
      #include <opaque_fragment>
    `,
    );
  };
}

// The UVs on rounded plates are in metres. Unit boxes need the instance
// scale instead. Use the original floor index, never the animated elevation,
// so the grain and the panel tint stay fixed when a floor is lifted.
export function masonry(material: Standard, clay: boolean) {
  material.customProgramCacheKey = () => (clay ? "fired" : "render");
  material.onBeforeCompile = function (shader) {
    shader.uniforms.panelLevel = { value: this.userData.panelLevel ?? 0 };
    const vary = "varying vec4 vPanel;";
    shader.vertexShader =
      vary +
      "\nuniform float panelLevel;\n" +
      shader.vertexShader.replace(
        "#include <uv_vertex>",
        `
      #include <uv_vertex>
      vec3 extent = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      float seed = dot(instanceMatrix[3].xyz, vec3(.1331,.71,.307)) + panelLevel*.749;
      float tint = fract(sin(seed*8.129)*384.219);
      float height = (instanceMatrix * vec4(position,1.)).y;
      vPanel = vec4(height, tint, position.y, abs(normal.y));
      vec2 span = vec2(abs(normal.x)>.5 ? extent.z : extent.x, abs(normal.y)>.5 ? extent.z : extent.y);
      vMapUv = vMapUv*span + vec2(tint, tint*.37);
      vNormalMapUv = vMapUv * 1.52;
    `,
      );
    shader.fragmentShader =
      vary +
      "\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        #include <map_fragment>
        float grain = sampledDiffuseColor.g;
        float base = 1. - smoothstep(.19,.62,vPanel.x);
        float soffit = smoothstep(1.68,2.61,vPanel.x)*(1.-smoothstep(2.61,2.85,vPanel.x));
        float side = 1. - smoothstep(.12,.9,vPanel.w);
        float stain = max(base, soffit) * side;
        float kilning = vPanel.y-.5;
        diffuseColor.rgb *= 1. + kilning * ${clay ? "vec3(.108,.133,.165)" : "vec3(.045,.04,.032)"};
        diffuseColor.rgb *= 1. - stain * ${clay ? ".115" : ".49"} * (1.16 - .39*grain);
        diffuseColor.rgb *= 1. - .072 * side * smoothstep(.38,.5,abs(vPanel.z));
      `,
        )
        // Opaque mineral surfaces get their diffuse sky and ground bounce from
        // the hemisphere. Reserve the extra PMREM lookups for glossy surfaces.
        .replace("#include <lights_fragment_maps>", "")
        .replace(
          "#include <roughnessmap_fragment>",
          `
        #include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + .105*kilning + .35*(${clay ? ".19" : ".89"}-grain) + stain*.06,.58,.98);
      `,
        );
  };
}

export function glazingShader(shader: Shader) {
  // One opaque draw. Reuse Three's filtered environment lookup and Schlick
  // specular term, attenuating the dark interior at grazing angles.
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
    float graze = pow(1. - clamp(dot(normal,normalize(vViewPosition)),0.,1.), 5.);
    vec3 reflection = totalSpecular * vec3(1.72,1.85,1.94);
    // Sun glints on glass stay outside bloom even in the occupied bank.
    reflection *= min(1.,1.26/max(.001,dot(reflection,vec3(.2126,.7152,.0722))));
    outgoingLight = reflection
      + (totalDiffuse * vec3(.46,.56,.65) + totalEmissiveRadiance) * (1. - .78*graze);
    #include <opaque_fragment>
  `,
  );
}

export function roadShader(shader: Shader) {
  shader.vertexShader =
    "varying vec2 vRoad;\n" +
    shader.vertexShader.replace(
      "#include <project_vertex>",
      `
    #include <project_vertex>
    vRoad=(modelMatrix*instanceMatrix*vec4(position,1.)).xz;
  `,
    );
  shader.fragmentShader = "varying vec2 vRoad;\n" + shader.fragmentShader;
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <roughnessmap_fragment>",
      `
    #include <roughnessmap_fragment>
    float wetness = texture2D(map, vMapUv*.173).g;
    roughnessFactor = clamp(.135 + 4.5*wetness + 1.4*sampledDiffuseColor.g,.16,.51);
  `,
    )
    .replace(
      "#include <opaque_fragment>",
      `
    // Stretched glints from the paired roadside lamps. Reflect the view ray
    // through the road plane up to the lamp height, without a mirror pass.
    vec2 ray = (vRoad-cameraPosition.xz)/max(.1,cameraPosition.y);
    vec2 hit = vRoad + ray*8.66;
    float lateral=abs(abs(hit.x)-${(siteX + 1.38).toFixed(4)});
    float along=min(abs(hit.y-${(siteZ + 0.69).toFixed(4)}),min(abs(hit.y+12.6),abs(hit.y+28.)));
    vec2 delta=vec2(lateral,along);
    float streak=exp(-dot(delta,delta)/(7.+1.8*dot(ray,ray)));
    float lamps=1.-smoothstep(.055,.4,envMapIntensity);
    outgoingLight += vec3(.19,.093,.037)*lamps*streak*(.25+sampledDiffuseColor.g*18.);
    #include <opaque_fragment>
  `,
    );
}

export function pavingShader(shader: Shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <map_fragment>",
    `
    #include <map_fragment>
    // The footpath and drive use centre-relative, metre-scale UVs.
    vec2 p = abs(vMapUv/.32);
    vec2 outside = max(vec2(0.),abs(p-vec2(8.2,13.75))-vec2(6.75,7.75));
    float footprint = 1.-smoothstep(.1,3.5,length(outside));
    float kerb = min(abs(p.x-${(siteX + 0.35).toFixed(4)}),abs(p.y-${(siteZ + 0.35).toFixed(4)}));
    float entrance = step(.1,vMapUv.y)*step(-15.8,vMapUv.x/.32)*step(vMapUv.x/.32,1.9);
    vec2 cabin = abs(vMapUv/.32-vec2(-7.,${(siteZ - 0.83).toFixed(4)}));
    float guard = length(max(vec2(0.),cabin-vec2(1.32)));
    float pier = length(max(vec2(0.),vec2(abs(cabin.x-8.46)-.92,cabin.y-.43)));
    diffuseColor.rgb *= (1.-.47*footprint)*(1.-.64*(1.-smoothstep(.08,.89,kerb))*(1.-entrance));
    diffuseColor.rgb *= .38+.62*smoothstep(.0,.75,min(guard,pier));
  `,
  );
}

export function meadowShader(detail: T.Texture) {
  return (shader: Shader) => {
    shader.uniforms.blades = { value: detail };
    shader.fragmentShader =
      "uniform sampler2D blades;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
      #include <map_fragment>
      vec3 blade = texture2D(blades, vMapUv*13.2).rgb;
      float patches = texture2D(map, mat2(.35,.17,-.17,.35) * vMapUv).g;
      diffuseColor.rgb *= vec3(.77,.78,.74) + patches*1.43;
      diffuseColor.rgb *= mix(vec3(1.), clamp(blade*vec3(5.6,4.1,15.),.46,1.6),1.-smoothstep(20.,92.,length(vViewPosition)));
    `,
      );
  };
}

// Transform only the bending part of each instance, after its local rotation.
// Paired crown cards share one location/phase. Roots and frond stems stay put.
export function foliage(material: T.MeshLambertMaterial, clock: T.IUniform<number>, palm: boolean) {
  material.customProgramCacheKey = () => (palm ? "fronds" : "crowns");
  material.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = clock;
    shader.vertexShader =
      "uniform float windTime; varying vec2 vLeaf;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      #include <project_vertex>
      vec2 centre=instanceMatrix[3].xz;
      float phase=dot(centre,vec2(.82,.39));
      float t=windTime+phase;
      float weight=${palm ? "position.z*position.z" : "smoothstep(.06,1.,uv.y)"};
      float wind=(sin(t)+.36*sin(2.16*t+phase))*weight;
      vec3 offset=vec3(.073*wind, ${palm ? ".038" : ".003"}*wind,.038*wind);
      mvPosition.xyz+=mat3(viewMatrix)*offset;
      gl_Position=projectionMatrix*mvPosition;
      vLeaf=vec2(weight,fract(sin(phase)*23.14));
      ${
        palm
          ? ""
          : `
        // Only the tall trees can obscure the approach. Keep verge planting.
        vec2 eye=normalize(cameraPosition.xz);
        float advance=dot(centre,eye);
        float lateral=abs(dot(centre,vec2(-eye.y,eye.x)));
        if (instanceMatrix[3].y>2. && advance>0. && (lateral<33.5 || advance>57.))
          gl_Position=vec4(2.,2.,2.,1.);
      `
      }
    `,
      );
    shader.fragmentShader =
      "varying vec2 vLeaf;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        #include <map_fragment>
        diffuseColor.rgb *= mix(vec3(.84,.94,.84),vec3(1.22,1.14,.99),vLeaf.y);
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        outgoingLight*=.71+.46*vLeaf.x;
        #include <opaque_fragment>
      `,
        );
  };
}

export function skylineShader(shader: Shader) {
  // Fade the existing shells into distinct stepped silhouettes. No extra
  // objects, texture atlases or geometry changes are needed in the distance.
  const vars = "varying vec3 vCity;\n";
  shader.vertexShader =
    vars +
    shader.vertexShader.replace(
      "#include <uv_vertex>",
      `
    #include <uv_vertex>
    vec2 centre=instanceMatrix[3].xz;
    float seed=fract(dot(centre,vec2(.157,.378)));
    float height=length(instanceMatrix[1].xyz);
    vCity=vec3(uv.x,uv.y,seed);
    vMapUv*=vec2(.62+floor(3.*seed)*.19,max(1.,floor(height/3.))/10.);
    vEmissiveMapUv=vMapUv;
    if (height<4. || abs(normal.y)>.95) vCity.y=-1.;
  `,
    );
  shader.fragmentShader =
    vars +
    shader.fragmentShader
      .replace(
        "#include <map_fragment>",
        `
    #include <map_fragment>
    if(vCity.y<0.) diffuseColor.rgb=vec3(.51,.53,.54);
    else {
      float sides=abs(vCity.x-.5);
      float stepBack=step(.27+.14*vCity.z,sides)*(.032+.104*vCity.z);
      if (vCity.y > 1.-stepBack) discard;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.46,.48,.51),.39);
      diffuseColor.rgb *= .82+.23*vCity.z;
    }
  `,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `
    #include <emissivemap_fragment>
    if (vCity.y<0.) totalEmissiveRadiance=vec3(0.);
  `,
      )
      .replace(
        "#include <fog_fragment>",
        `
    #ifdef USE_FOG
      float haze=.29+.61*smoothstep(95.,386.,vFogDepth);
      haze+=.055*(1.-max(0.,vCity.y));
      gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor, min(haze,.975));
    #endif
  `,
      );
}
