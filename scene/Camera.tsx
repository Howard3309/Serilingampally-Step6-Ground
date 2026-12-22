import { isCut, scenePose } from "./dollhouse";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import type { OrbitControls as Controls } from "three-stdlib";
import * as T from "three";
import { roof } from "@/data/project";
import { currentLevel, useViewer } from "@/lib/viewer";

import { hasPlan } from "@/lib/navigation";
import { time, reduced } from "@/lib/motion";
import { sheetPose, unfoldCamera } from "./unfold";
import { motionDpr } from "./quality";
import { initial, selectionPose, openingAngle, type Pose } from "./viewpoints";
const { a: homeAngle, y: homeTarget, r: distance, p: homePolar } = initial;
const minDistance = 19,
  maxDistance = 151;
const aim = new T.Vector3(0, homeTarget, 0);
export const homePosition = new T.Vector3().setFromSphericalCoords(distance, homePolar, homeAngle).add(aim);

export function Camera({ moving, mobile }: { moving: RefObject<boolean>; mobile: boolean }) {
  const controls = useRef<Controls>(null!);
  const { invalidate, size, gl, get } = useThree();
  const camera = useThree((s) => s.camera) as T.PerspectiveCamera;
  const shift = useMemo(() => new T.Vector3(), []);
  const flight = useRef<{ start: number; target: T.Vector3; offset: T.Spherical; fraction: number } | null>(
    null,
  );
  const fly = useRef<Pose | null>(null);
  const before = useRef<Pose | null>(null);
  const first = useRef(false);
  const needle = useRef<HTMLElement | null>(null);
  const restore = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scheduleRestore = useRef<() => void>(() => {});
  const samples = useRef<number[]>([]);
  const setDpr = useThree((s) => s.setDpr);
  const fullDpr = useThree((s) => s.viewport.initialDpr);
  const adaptive = useRef(fullDpr);
  const previousAspect = useRef<number | null>(null);
  useLayoutEffect(() => {
    const aspect = size.width / size.height;
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.max(0.285, 0.239 / aspect)));
    camera.updateProjectionMatrix();
    const level = currentLevel(useViewer.getState()),
      c = controls.current;
    if (c && level !== null && previousAspect.current !== null && previousAspect.current !== aspect) {
      const flat = useViewer.getState().selectedFlat;
      const destination =
        scenePose(level, flat, aspect) ?? selectionPose(level, aspect, c.getAzimuthalAngle());
      const old =
        scenePose(level, flat, previousAspect.current) ??
        selectionPose(level, previousAspect.current, destination.a);
      if (fly.current) fly.current.r = destination.r;
      else if (Math.abs(c.getDistance() - old.r) < 0.5) {
        fly.current = { ...destination, a: c.getAzimuthalAngle(), p: c.getPolarAngle(), y: c.target.y };
        first.current = true;
      }
    }
    previousAspect.current = aspect;
    needle.current = document.getElementById("compass-disc");
    invalidate();
  }, [camera, invalidate, size]);
  useEffect(() => {
    const c = controls.current;
    const start = () => {
      fly.current = null;
      moving.current = true;
    };
    const end = () => {
      if (restore.current) clearTimeout(restore.current);
      restore.current = setTimeout(() => {
        if (fly.current) return;
        // A slow frame can outlive the debounce timer. Do not switch to the
        // full-resolution composer while the next orbit frame is pending.
        if (get().internal.frames > 0) {
          end();
          return;
        }
        moving.current = false;
        samples.current = [];
        if (gl.getPixelRatio() !== fullDpr) {
          setDpr(fullDpr);
        }
        invalidate();
      }, 240);
    };
    scheduleRestore.current = end;
    const change = () => {
      moving.current = true;
      if (needle.current) needle.current.style.transform = "rotate(" + c.getAzimuthalAngle() + "rad)";
      end();
    };
    c.addEventListener("start", start);
    c.addEventListener("end", end);
    c.addEventListener("change", change);
    if (needle.current) needle.current.style.transform = "rotate(" + c.getAzimuthalAngle() + "rad)";
    const pose = (): Pose => ({
      a: c.getAzimuthalAngle(),
      p: c.getPolarAngle(),
      r: c.getDistance(),
      y: c.target.y,
    });
    function transition(destination: Pose) {
      first.current = !fly.current;
      fly.current = destination;
      moving.current = true;
      invalidate();
    }
    const selected = currentLevel(useViewer.getState());
    if (selected !== null) {
      before.current = { ...initial };
      transition(
        scenePose(selected, useViewer.getState().selectedFlat, camera.aspect) ??
          selectionPose(selected, camera.aspect, c.getAzimuthalAngle()),
      );
    }
    const unsubscribe = useViewer.subscribe((next, last) => {
      const { action, route } = next,
        selectedFloor = currentLevel(next);
      if (
        hasPlan(route) !== hasPlan(last.route) ||
        ("id" in route && "id" in last.route && route.id !== last.route.id)
      )
        invalidate();
      if (selectedFloor !== currentLevel(last) || next.selectedFlat !== last.selectedFlat) {
        if (selectedFloor === null) {
          transition(before.current ?? { ...initial });
          before.current = null;
        } else {
          if (currentLevel(last) === null) before.current = pose();
          transition(
            scenePose(selectedFloor, next.selectedFlat, camera.aspect) ??
              selectionPose(selectedFloor, camera.aspect, c.getAzimuthalAngle()),
          );
        }
      }
      if (!action || last.action === action) return;
      const now = { x: c.target.x, z: c.target.z, ...(fly.current ?? pose()) };
      switch (action.type) {
        case "render":
          if (selectedFloor === null) return;
          transition(
            scenePose(selectedFloor, next.selectedFlat, camera.aspect) ??
              selectionPose(selectedFloor, camera.aspect, c.getAzimuthalAngle()),
          );
          return;
        case "closer":
          now.r = Math.max(minDistance, now.r * 0.805);
          break;
        case "farther":
          now.r = Math.min(maxDistance, now.r / 0.805);
          break;
        case "north":
          now.a = 0;
          break;
        case "left":
          now.a -= isCut(selectedFloor) ? Math.PI / 12 : 0.22;
          break;
        case "right":
          now.a += isCut(selectedFloor) ? Math.PI / 12 : 0.22;
          break;
        case "up":
          now.p = Math.max(0.19, now.p - 0.11);
          break;
        case "down":
          now.p = Math.min(1.704, now.p + 0.11);
          break;
        case "reset":
          Object.assign(now, { r: distance, a: homeAngle, p: homePolar, y: homeTarget });
          break;
      }
      if (isCut(selectedFloor)) {
        if (action.type === "north") now.a = openingAngle(selectedFloor);
        now.p = T.MathUtils.clamp(now.p, Math.PI / 6, Math.PI / 3);
      }
      transition(now);
    });
    return () => {
      c.removeEventListener("start", start);
      c.removeEventListener("end", end);
      c.removeEventListener("change", change);
      unsubscribe();
      clearTimeout(restore.current);
    };
  }, [camera, gl, invalidate, setDpr, fullDpr, moving, get]);
  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    const state = useViewer.getState();
    if (
      hasPlan(state.route) &&
      (state.route.step === "plan" || (state.route.step === "shot" && !state.route.fromModel))
    ) {
      const plane = sheetPose(camera, state.route);
      if (!plane) {
        return;
      }
      if (!flight.current) {
        const target = c.target.clone();
        flight.current = {
          start: performance.now(),
          target,
          offset: new T.Spherical().setFromVector3(camera.position.clone().sub(target)),
          fraction: 1,
        };
      }
      const f = flight.current;
      c.enabled = false;
      f.fraction = reduced() || f.fraction === 1 ? 1 : Math.min(1, (performance.now() - f.start) / time.fly);
      unfoldCamera(camera, plane, f, f.fraction);
      if (f.fraction < 1) {
        moving.current = true;
        invalidate();
      } else {
        moving.current = false;
        fly.current = null;
      }
      return;
    }
    if (flight.current) {
      const f = flight.current;
      const selected = currentLevel(state);
      const dest =
        selected !== null
          ? (scenePose(selected, state.selectedFlat, camera.aspect) ??
            selectionPose(selected, camera.aspect, f.offset.theta))
          : (fly.current ?? initial);
      c.enabled = true;
      c.target.set(dest.x ?? 0, dest.y, dest.z ?? 0);
      camera.position.setFromSphericalCoords(dest.r, dest.p, dest.a).add(c.target);
      camera.lookAt(c.target);
      flight.current = null;
      fly.current = null;
      scheduleRestore.current();
      invalidate();
    }
    const cut = isCut(state.selectedFloor);
    const limited = cut && !fly.current;
    // OrbitControls defaults to infinite azimuth. Only limit elevation.
    c.minPolarAngle = limited ? Math.PI / 6 : 0.19;
    c.maxPolarAngle = limited ? Math.PI / 3 : 1.704;
    c.enablePan = !cut;
    // OrbitControls damps per update, compensate for high refresh and slow frames.
    c.dampingFactor = T.MathUtils.clamp(1 - Math.exp(-7.4 * dt), 0.05, 0.84);
    // A low pan followed by a steep tilt must clear the terrace, even at full zoom.
    c.minDistance = cut
      ? minDistance
      : Math.max(
          43,
          Math.min(
            (roof + 5 - c.target.y) / Math.max(0.001, Math.cos(c.getPolarAngle())),
            32 / Math.max(0.001, Math.sin(c.getPolarAngle())),
          ),
        );
    const tween = fly.current;
    if (tween) {
      moving.current = true;
      tween.r = Math.max(tween.r, c.minDistance);
      const d = c.getDistance(),
        a = c.getAzimuthalAngle(),
        p = c.getPolarAngle();
      const da = Math.atan2(Math.sin(tween.a - a), Math.cos(tween.a - a));
      tween.y = Math.max(tween.y, 1.51 - Math.cos(tween.p) * tween.r);
      const done =
        Math.abs(da) +
          Math.abs(p - tween.p) +
          Math.abs(d - tween.r) / 100 +
          (Math.abs(c.target.y - tween.y) +
            Math.abs(c.target.x - (tween.x ?? 0)) +
            Math.abs(c.target.z - (tween.z ?? 0))) /
            60 <
        0.001;
      const k = done || reduced() ? 1 : 1 - Math.exp(-8.4 * (first.current ? 1 / 60 : Math.min(0.23, dt)));
      first.current = false;
      c.target.y += (tween.y - c.target.y) * k;
      c.target.x += ((tween.x ?? 0) - c.target.x) * k;
      c.target.z += ((tween.z ?? 0) - c.target.z) * k;
      camera.position
        .setFromSphericalCoords(d + (tween.r - d) * k, p + (tween.p - p) * k, a + da * k)
        .add(c.target);
      if (done || reduced()) {
        fly.current = null;
        scheduleRestore.current();
      }
      invalidate();
    }
  }, -2);
  // Sample after OrbitControls has reported the change for this frame.
  // Ignore the first delta after sleep, then respond quickly to overload.
  useFrame((_, dt) => {
    if (!moving.current) return;
    const buffer = samples.current;
    buffer.push(buffer.length ? Math.min(0.15, dt) : 0);
    const n = buffer.length - 1;
    if (n >= 3) {
      const avg = buffer.reduce((sum, t) => sum + t, 0) / n;
      if (avg > 0.042 || n >= 10) {
        adaptive.current = motionDpr(adaptive.current, fullDpr, avg);
        buffer.length = 1;
      }
    }
    const dpr = Math.min(mobile ? 1 : 1.25, adaptive.current);
    if (gl.getPixelRatio() !== dpr) setDpr(dpr);
  }, -0.25);
  useFrame(() => {
    const c = controls.current;
    if (!c || flight.current || fly.current || isCut(useViewer.getState().selectedFloor)) return;
    // Keep the target on the building axis and all camera paths above the road.
    const height = T.MathUtils.clamp(
      c.target.y,
      Math.max(
        currentLevel(useViewer.getState()) === null ? 3 : -Infinity,
        c.target.y - camera.position.y + 1.5,
      ),
      roof,
    );
    shift.set(-c.target.x, height - c.target.y, -c.target.z);
    c.target.add(shift);
    camera.position.add(shift);
  }, -0.5);
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={aim}
      enableDamping
      dampingFactor={0.105}
      rotateSpeed={0.58}
      zoomSpeed={0.91}
      panSpeed={0.66}
      touches={{ ONE: T.TOUCH.ROTATE, TWO: T.TOUCH.DOLLY_PAN }}
      minDistance={minDistance}
      maxDistance={maxDistance}
      minPolarAngle={0.19}
      maxPolarAngle={1.704}
    />
  );
}
