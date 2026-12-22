import layout from "@/data/typical-layout.json";
import { reduced } from "@/lib/motion";
import * as T from "three";
import { flatCentre, levelBase, Spring, targetFor } from "@/architecture/selection";
import { finCrown, stilt, wing, storey, halfZ, corridor, slabBottom, slabTop } from "@/data/project";
import { facePoint, fins } from "@/data/facade";
import { floorplates, floors as schedule, flatIds, quadrants } from "@/data/flats";
import { currentLevel, useViewer } from "@/lib/viewer";
import { selectionPose, initial, orbitStep } from "./viewpoints";
import { createDollhouse, isCut, scenePose } from "./dollhouse";
import { drawSections } from "./software";
import { createVolumes } from "./volumes";
import { attachPicking } from "./picking";

// Canvas-only section view for machines without a WebGL 2 context. The overview
// stays photographic. Project the same pick bounds, storeys and furnished floor as
// the live renderer without loading GPU resources or a second building asset.
export function projectedSection(canvas: HTMLCanvasElement, draw: () => void) {
  const ctx = canvas.getContext("2d")!,
    camera = new T.PerspectiveCamera(30, 1, 0.3, 650);
  const levels = ["ground" as const, ...schedule.map((l) => l.number), "terrace" as const].map((level) => {
    const group = new T.Group();
    group.userData = typeof level === "number" ? { kind: "floor", number: level } : { kind: level };
    return { level, group, lift: new Spring(0), opacity: new Spring(1) };
  });
  const scale = corridor / layout.corridor[2];
  const passageNorth = wing.gap / 2 + wing.eastDepth - (layout.corridor[1] - layout.bounds[1]) * scale;
  const passageLength = (layout.corridor[3] + layout.stairs[1][3] + 7.08) * scale;
  const models = createDollhouse(draw),
    tx = new Spring(0),
    tz = new Spring(0);
  const volumes = createVolumes();
  const unbind = attachPicking(
    canvas,
    camera,
    levels.map((it) => it.group),
    () => volumes.group,
  );
  const mix = new Spring(0),
    polar = new Spring(initial.p),
    target = new Spring(initial.y),
    radius = new Spring(initial.r);
  const v = new T.Vector3(),
    centre = new T.Vector3();
  const b1Lift = new Spring(0);
  const orbit = new Spring(initial.a);
  let last = 0,
    raf = 0;
  function render(i: number, dw: number, dh: number, left: number, top: number, zoom: number, shift: number) {
    const selection = currentLevel(useViewer.getState());
    const { hoveredFloor, night } = useViewer.getState();
    const w = canvas.width,
      h = canvas.height,
      aspect = w / h,
      dpr = w / canvas.clientWidth;
    const raw = initial.a + i * orbitStep;
    const pose =
      scenePose(selection, useViewer.getState().selectedFlat, aspect) ??
      (selection === null ? initial : selectionPose(selection, aspect, raw));
    const desired = isCut(selection) ? pose.a + i * orbitStep : raw;
    const now = performance.now(),
      dt = reduced() ? 3 : last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
    let running = false;
    function advance(s: Spring, dest: number) {
      if (s.advance(dest, dt)) running = true;
      return s.value;
    }
    const delta = desired - orbit.value;
    const angle = advance(orbit, orbit.value + Math.atan2(Math.sin(delta), Math.cos(delta)));
    const amount = advance(mix, selection === null ? 0 : 1);
    const p = advance(polar, pose.p),
      r = advance(radius, pose.r),
      y = advance(target, pose.y);
    centre.set(advance(tx, pose.x ?? 0), y, advance(tz, pose.z ?? 0));
    camera.position.setFromSphericalCoords(r, p, angle).add(centre);
    camera.lookAt(centre);
    const framedH = ((h * 0.285) / Math.max(0.285, 0.239 / aspect)) * zoom;
    const height = T.MathUtils.lerp(dh, framedH, amount),
      width = (height * dw) / dh;
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(0.285));
    camera.setViewOffset(width, height, -left + (width - dw) / 2, -top + (height - dh) * (0.5 - shift), w, h);
    camera.updateMatrixWorld();
    const ordered = flatIds
      .map((id) => ({ id, pos: flatCentre(id) }))
      .sort((a, b) => b.pos.distanceToSquared(camera.position) - a.pos.distanceToSquared(camera.position));
    const sx = Math.sign(camera.position.x),
      sz = Math.sign(camera.position.z);
    // A convex box only needs its two outward-facing sides and the nearest cap.
    function box(
      x: number,
      z: number,
      y: number,
      width: number,
      depth: number,
      height: number,
      fill: string,
      edge: string,
      weight = 0.8,
    ) {
      const dx = width * 0.5 * sx,
        dz = depth * 0.5 * sz;
      function corner(cx: number, cz: number, cy: number, first = false) {
        v.set(x + cx, y + cy, z + cz).project(camera);
        const u = (1 + v.x) * w * 0.5,
          t = (1 - v.y) * h * 0.5;
        if (first) ctx.moveTo(u, t);
        else ctx.lineTo(u, t);
      }
      function paint(shade: number) {
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if (shade) {
          ctx.fillStyle = "rgba(10,23,28," + shade + ")";
          ctx.fill();
        }
        ctx.lineWidth = dpr * weight;
        ctx.strokeStyle = edge;
        ctx.stroke();
      }
      ctx.beginPath();
      corner(dx, dz, 0, true);
      corner(dx, -dz, 0);
      corner(dx, -dz, height);
      corner(dx, dz, height);
      paint(0.28);
      ctx.beginPath();
      corner(dx, dz, 0, true);
      corner(-dx, dz, 0);
      corner(-dx, dz, height);
      corner(dx, dz, height);
      paint(0.17);
      const cap = camera.position.y > y ? height : 0;
      ctx.beginPath();
      corner(dx, dz, cap, true);
      corner(-dx, dz, cap);
      corner(-dx, -dz, cap);
      corner(dx, -dz, cap);
      paint(0);
    }
    ctx.save();
    ctx.lineJoin = "round";
    if (amount) {
      const back = ctx.createLinearGradient(0, 0, w * 0.5, h);
      back.addColorStop(0, night ? "#101e2a" : "#e1e6e1");
      back.addColorStop(1, night ? "#27393c" : "#b3c1ba");
      ctx.globalAlpha = amount * 0.95;
      ctx.fillStyle = back;
      ctx.fillRect(0, 0, w, h);
    }
    let base = 0;
    for (const entry of levels) {
      const { level, group } = entry;
      const goal = targetFor(level, selection),
        floorY = levelBase(level) + advance(entry.lift, goal.lift);
      const opacity = advance(entry.opacity, goal.opacity);
      group.position.y = floorY;
      group.updateMatrixWorld();
      const record =
        typeof level === "number"
          ? { pitch: storey, bands: 1, height: storey }
          : level === "ground"
            ? { pitch: stilt, bands: 1, height: stilt }
            : null;
      if (level === selection) base = floorY + (record ? record.height - record.pitch : 0);
      const highlight = level === hoveredFloor;
      if ((!amount && !highlight) || (isCut(selection) && level === selection)) continue;
      for (let band = 0; band < (record?.bands ?? 1); band++) {
        const bottom = floorY + slabBottom + band * (record?.pitch ?? 0);
        const height = record?.pitch ?? finCrown - slabBottom;
        const edge = highlight ? "#ffb486" : night ? "#c4d1d1" : "#4f6462";
        const stone = highlight ? "#f7b87a" : night ? "#9babbb" : "#edeae0";
        ctx.globalAlpha = amount ? amount * opacity : 0.25;
        if (typeof level === "number")
          box(0, passageNorth - passageLength / 2, bottom, corridor, passageLength, height, stone, edge);
        else box(0, 0, bottom, corridor, 2 * halfZ - 1.2, height, stone, edge);
        for (const {
          id,
          pos: { x, z },
        } of ordered) {
          box(x, z, bottom, wing.width, floorplates[id].depth, height, stone, edge, highlight ? 1.5 : 0.6);
          if (amount && opacity > 0.45 && level !== "terrace") {
            box(
              x,
              z,
              bottom,
              wing.width + 0.05,
              floorplates[id].depth + 0.05,
              slabTop - slabBottom,
              "#fffbee",
              edge,
            );
            const wingId = quadrants[id].wing;
            for (const { face, at, width, thickness, offset } of fins[wingId]) {
              if (
                (face === "N" && sz <= 0) ||
                (face === "S" && sz >= 0) ||
                (face === "E" && sx >= 0) ||
                (face === "W" && sx <= 0)
              )
                continue;
              const [px, , pz] = facePoint(wingId, face, at, bottom, offset);
              const side = face === "W" || face === "E";
              box(
                px,
                pz,
                bottom,
                side ? thickness : width,
                side ? width : thickness,
                height,
                "#bc714d",
                edge,
              );
            }
          }
          if (level === "terrace" && z < 0) box(x, z, bottom + height, 13.45, 16, 0.15, "#809d65", edge);
        }
        if (level === "terrace") {
          box(10.95, 11.81, floorY + 1.33, 7.86, 9.71, 0.12, "#b88760", edge);
          box(-4, 11.81, floorY + 1.35, 21.34, 9.14, 0.34, "#5dbfcf", "#fefefe", 2);
          box(-2.1, 0, floorY, 6.35, wing.gap - 0.25, 2.6, stone, edge);
        }
      }
    }

    volumes.group.visible = typeof selection === "number";
    if (typeof selection === "number") {
      volumes.group.position.y = base;
      volumes.group.updateMatrixWorld();
    }
    ctx.globalAlpha = 1;
    running = models.update(camera, canvas.clientWidth, canvas.clientHeight, dt, base) || running;
    const raised = advance(b1Lift, selection === "basement-2" ? targetFor("basement", "basement-2").lift : 0);
    if (selection === "basement-2") drawSections(ctx, camera, models.active(), raised, true);
    if (isCut(selection)) drawSections(ctx, camera, models.active(), base);
    ctx.restore();
    last = running ? now : 0;
    if (running && !raf)
      raf = requestAnimationFrame(() => {
        raf = 0;
        draw();
      });
    return angle;
  }
  return {
    render,
    dispose() {
      cancelAnimationFrame(raf);
      unbind();
      models.dispose();
      volumes.dispose();
    },
  };
}
