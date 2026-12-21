import { useCallback, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from "@react-three/postprocessing";
import { type EffectComposer as Composer, ToneMappingMode } from "postprocessing";
import * as T from "three";
import { showingPlans, useViewer } from "@/lib/viewer";
import { tiers, type Quality } from "./quality";

export type Capture = (view: T.PerspectiveCamera, w: number, h: number) => string;
type AO = {
  enabled: boolean;
  autoDetectTransparency: boolean;
  configuration: {
    gammaCorrection: boolean;
    transparencyAware: boolean;
    denoiseIterations: number;
    depthMips: boolean;
  };
};

export function Finish({
  quality,
  moving,
  capture,
}: {
  quality: Quality;
  moving: RefObject<boolean>;
  capture: RefObject<Capture | null>;
}) {
  const { gl, scene, camera, invalidate } = useThree();
  const composer = useRef<Composer>(null);
  const ao = useRef<AO | null>(null);
  const tier = tiers[quality];
  // The direct path still has native canvas MSAA. Never rely on unresolved
  // floating-point renderbuffers on devices without the required formats.
  const samples = useMemo(() => {
    if (!tier.bloom || !gl.extensions.has("EXT_color_buffer_float")) return 0;
    const ctx = gl.getContext() as WebGL2RenderingContext;
    const supported: Int32Array = ctx.getInternalformatParameter(ctx.RENDERBUFFER, ctx.RGBA16F, ctx.SAMPLES);
    return Math.min(tier.samples, supported[0] ?? 0);
  }, [gl, tier]);
  const bindAO = useCallback((pass: AO | null) => {
    ao.current = pass;
    if (!pass) return;
    // Avoid two additional scene draws for the contact decals and glass.
    pass.autoDetectTransparency = false;
    pass.configuration.transparencyAware = false;
    pass.configuration.gammaCorrection = false;
    pass.configuration.denoiseIterations = 1;
    pass.configuration.depthMips = false;
  }, []);
  const render = useCallback(
    (delta: number, inMotion: boolean) => {
      // Count the complete frame, including all full-screen passes.
      gl.info.reset();
      const effects = composer.current;
      const selection = useViewer.getState().selectedFloor;
      // Faded, depth-writing levels are not solid occluders.
      if (ao.current) ao.current.enabled = selection === null || selection === "terrace";
      if (!inMotion && effects && effects.passes.length > 1) {
        gl.autoClear = false;
        gl.toneMapping = T.NoToneMapping;
        effects.render(delta);
      } else {
        gl.autoClear = true;
        gl.toneMapping = T.ACESFilmicToneMapping;
        gl.render(scene, camera);
      }
    },
    [gl, camera, scene],
  );
  useLayoutEffect(() => {
    const reset = gl.info.autoReset;
    gl.info.autoReset = false;
    // Cache generation uses the same scene, lens and finishing passes as the viewport.
    capture.current = (view, width, height) => {
      const size = gl.getSize(new T.Vector2()),
        ratio = gl.getPixelRatio();
      const live = camera as T.PerspectiveCamera,
        previous = live.clone();
      const resize = (w: number, h: number, dpr: number) => {
        if (
          gl.domElement.width === Math.floor(w * dpr) &&
          gl.domElement.height === Math.floor(h * dpr) &&
          gl.getPixelRatio() === dpr
        )
          return;
        gl.setDrawingBufferSize(w, h, dpr);
        composer.current?.setSize(w, h, false);
      };
      try {
        live.copy(view);
        resize(width, height, 1);
        render(0, false);
        return gl.domElement.toDataURL("image/webp", width >= 1920 ? 0.94 : 0.876).split(",")[1];
      } finally {
        live.copy(previous);
        resize(size.x, size.y, ratio);
      }
    };
    invalidate();
    return () => {
      capture.current = null;
      gl.info.autoReset = reset;
    };
  }, [camera, capture, gl, invalidate, render]);
  // A positive priority replaces Fiber's default render. The composer's
  // own loop is disabled to avoid rendering a second copy of the tower.
  useFrame((_, delta) => {
    // Springs may still be settling behind a fully opaque sheet. A camera
    // update there needs no GPU draw. Always render the first exit frame.
    const s = useViewer.getState();
    if (showingPlans(s)) return;
    if (s.selectedFlat && document.getElementById("showcase")?.style.opacity === "1") return;
    render(delta, moving.current);
  }, 1);
  if (!samples) return null;
  return (
    <EffectComposer ref={composer} enabled={false} multisampling={samples} frameBufferType={T.HalfFloatType}>
      {tier.ao && (
        <N8AO
          ref={bindAO}
          halfRes
          aoRadius={1.6}
          distanceFalloff={0.65}
          intensity={1.45}
          aoSamples={8}
          denoiseSamples={4}
          denoiseRadius={4}
        />
      )}
      <Bloom
        luminanceThreshold={1.65}
        luminanceSmoothing={0.24}
        intensity={0.23}
        mipmapBlur
        levels={tier.ao ? 4 : 3}
        radius={0.54}
      />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.29} darkness={0.34} />
    </EffectComposer>
  );
}
