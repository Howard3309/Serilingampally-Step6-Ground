// Offline material authoring. All maps are generated deterministically from maths.
// Run with node scripts/maps.mjs. No network, source images or models needed.
import { createCanvas } from "@napi-rs/canvas";
import { writeFileSync } from "node:fs";
const dir = "public/maps/";
let seed = 241;
function rand() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const clamp = (x) => Math.max(0, Math.min(1, x)),
  lerp = (a, b, t) => a + (b - a) * t,
  fade = (x) => x * x * (3 - 2 * x);
const values = Float32Array.from({ length: 512 * 512 }, rand);
function noise(x, y, p = 512, q = p) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    u = fade(x - X),
    v = fade(y - Y);
  const a = X & (p - 1),
    b = (X + 1) & (p - 1),
    c = (Y & (q - 1)) * 512,
    d = ((Y + 1) & (q - 1)) * 512;
  return lerp(lerp(values[a + c], values[b + c], u), lerp(values[a + d], values[b + d], u), v);
}
function fract(x, y, n, period = 512, gain = 0.54) {
  let v = 0,
    k = 1,
    sum = 0;
  for (let i = 0; i < n; i++) {
    v += k * noise(x, y, period);
    sum += k;
    x *= 2;
    y *= 2;
    k *= gain;
    period = Math.min(period * 2, 512);
  }
  return v / sum;
}
function draw(name, w, h, fun, format = "png", quality = 91) {
  const canvas = createCanvas(w, h),
    ctx = canvas.getContext("2d");
  fun(ctx, w, h);
  writeFileSync(dir + name + "." + format, canvas.toBuffer("image/" + format, quality));
}
function pixels(name, size, fun, format = "jpeg") {
  draw(
    name,
    size,
    size,
    (ctx, w, h) => {
      const a = ctx.createImageData(w, h);
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) a.data.set([...fun(i, j, i / w, j / h), 255], (i + j * w) * 4);
      ctx.putImageData(a, 0, 0);
    },
    format,
  );
}
// The lit north fin in the reference averages sRGB 181,129,98.
// Give the base coat a little extra saturation before environmental lighting.
pixels("clay", 512, (i, j, x, y) => {
  const v =
    (fract(x * 8, y * 8, 7, 8, 0.78) - 0.5) * 83 +
    (noise(x * 66, y * 66, 64) - 0.5) * 3 +
    (rand() - 0.5) * 13;
  return [173 + v * 0.66, 119 + v * 0.61, 98 + v * 0.59];
});
pixels("timber", 512, (i, j, x, y) => {
  const strip = Math.floor(i / 32),
    t = i % 32;
  const v =
    (noise(strip * 5, 2) - 0.5) * 35 + (noise(i * 0.78, 8 * y, 512, 8) - 0.5) * 26 + (rand() - 0.5) * 8;
  const s = t < 2 ? 0.26 : t === 2 ? 1.2 : t === 31 ? 0.65 : 1;
  return [(151 + v) * s, (91 + v) * s, (52 + v) * s];
});
pixels("pavers", 512, (i, j, x, y) => {
  const u = i + (Math.floor(j / 32) % 2) * 32;
  const v = (noise(Math.floor(u / 64) * 2, Math.floor(j / 32) * 4, 16, 64) - 0.5) * 30 + (rand() - 0.5) * 32;
  const s = u % 64 < 2 || j % 32 < 2 ? 0.7 : u % 64 === 2 || j % 32 === 2 ? 1.16 : 1;
  return [(171 + v) * s, (166 + v) * s, (156 + v) * s];
});
pixels("street", 512, (i, j, x, y) => {
  let v = (fract(4 * x, 4 * y, 5, 4) - 0.5) * 25 + (rand() - 0.5) * 34 + rand() ** 12 * 30;
  return [43 + v * 0.76, 48 + v * 0.77, 58 + v * 0.8];
});
pixels("glazing", 256, (i, j, x, y) => {
  const shade = Math.min(1, 0.34 + 10 * (1 - y), 0.55 + 4 * y, 0.6 + 3 * x, 0.55 + 4 * (1 - x));
  const curtain = x < 0.16 || x > 0.74 ? 65 + 20 * Math.sin(102 * x) : 0;
  const frame = i < 4 || i > 251 || j > 249 || j < 4;
  const v = (y * 0.47 + 0.58) * (96 + curtain + (noise(10 * x, 0) - 0.5) * 14);
  return frame ? [32, 33, 32] : [v * 0.96 * shade, v * 0.99 * shade, v * shade];
});
draw("shade", 128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [a, b] of [
    [0, 1],
    [0.24, 0.83],
    [0.6, 0.35],
    [0.83, 0.09],
    [1, 0],
  ])
    g.addColorStop(a, "rgba(255,255,255," + b + ")");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
});
// The two long curtains have distinct trailing profiles. The shorter
// balcony and gallery bands use a finer, more even fringe.
for (let variant = 0; variant < 3; variant++) {
  draw(
    "vines" + variant,
    768,
    768,
    (ctx, w, h) => {
      const short = variant === 1;
      const stems = short ? 104 : 86;
      for (let k = 0; k < stems; k++) {
        const u = (k + 0.15 + rand() * 0.7) / stems;
        const phase = rand() * Math.PI * 2;
        const drop = short
          ? 0.91 + 0.065 * Math.sin(u * 20)
          : variant === 0
            ? 0.56 + 0.16 * Math.cos(u * 10 - 0.8) + 0.08 * Math.sin(u * 21)
            : 0.68 + 0.11 * Math.cos(u * 7) + 0.09 * Math.sin(u * 16);
        const len = Math.min(0.995, drop * (0.66 + rand() * 0.58)) * h;
        const tone = (variant === 2 ? 101 : 84) + rand() * 18;
        const light = 27 + rand() * 16;
        const path = (y) => u * w + 1.6 * Math.sin(phase + y * 0.046) + 2.8 * Math.sin(y * 0.015);
        ctx.strokeStyle = "#455e32";
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.moveTo(path(0), 0);
        for (let y = 8; y < len; y += 8) ctx.lineTo(path(y), y);
        ctx.stroke();
        for (let y = -3; y < len; y += 2.3 + rand() * 2.6) {
          const side = rand() < 0.5 ? -1 : 1;
          const taper = 1 - 0.44 * (y / len) ** 3;
          const l = light + rand() * 14 - (4 * y) / h;
          ctx.fillStyle = `hsl(${tone + rand() * 14} ${27 + rand() * 12}% ${l}%)`;
          ctx.beginPath();
          ctx.ellipse(
            path(y) + side * (1.2 + rand() * 2.4),
            y,
            (1.55 + rand() * 1.65) * taper,
            (short ? 8 : 5) * taper,
            -side * 0.49,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }
    },
    "webp",
    91,
  );
}
// Preserve the original random sequence for the existing landscape and HDR maps.
seed = 3104980458;
// Profile of a drooping coconut frond, mapped onto a curved strip in 3D.
draw(
  "frond",
  256,
  512,
  (ctx) => {
    for (const s of [-1, 1])
      for (let j = 0; j < 105; j++) {
        const y = 10 + j * 4.5,
          k = Math.sin((Math.PI * y) / 530) ** 0.55;
        const end = 128 + s * k * (73 + rand() * 46),
          h = 19 + k * 56 * (0.4 + rand() * 0.58);
        ctx.fillStyle = "hsl(" + (73 + rand() * 25) + " 50% " + (24 + rand() * 26 + (6 * y) / 512) + "%)";
        ctx.beginPath();
        ctx.moveTo(128, y);
        ctx.quadraticCurveTo(end, y + h * 0.46, end, y + h);
        ctx.quadraticCurveTo(end - s * 5, y + h * 0.55, 128, y + 5.1);
        ctx.fill();
      }
    for (let i = 0; i < 70; i++) {
      const y = 10 + i * 6.8,
        span = 105 * Math.sin((y / 520) * Math.PI);
      ctx.strokeStyle = i % 3 ? "rgba(228,211,104,.45)" : "rgba(36,60,18,.58)";
      ctx.lineWidth = 0.9;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(128, y);
        ctx.quadraticCurveTo(128 + side * span * 0.78, y + 15, 128 + side * span, y + 48);
        ctx.stroke();
      }
    }
    ctx.strokeStyle = "#827836";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(128, 0);
    ctx.lineTo(128, 510);
    ctx.stroke();
  },
  "webp",
  93,
);
// Fractal crowns for distant trees. Three distinct silhouettes and irregular light.
for (let tree = 0; tree < 3; tree++)
  draw(
    "tree" + tree,
    768,
    768,
    (ctx) => {
      const crowns = [];
      function branch(x, y, l, angle, depth) {
        const xx = x + Math.sin(angle) * l,
          yy = y - Math.cos(angle) * l;
        ctx.strokeStyle = depth > 3 ? "#453827" : "#393425";
        ctx.lineCap = "round";
        ctx.lineWidth = 1 + depth ** 1.8 * 0.87;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo((x + xx) / 2 + rand() * 10, (y + yy) / 2, xx, yy);
        ctx.stroke();
        if (depth <= 2) crowns.push([xx, yy, depth]);
        if (depth > 0)
          for (let k = -1; k <= 1; k++)
            branch(
              xx,
              yy,
              l * (0.59 + rand() * 0.2),
              angle * 0.82 + k * (0.43 + rand() * 0.5) + rand() * 0.38 - 0.19,
              depth - 1,
            );
      }
      branch(384, 770, 152, 0, 5);
      for (let i = 0; i < 20; i++) {
        const t = rand() * 6.28,
          f = rand() ** 0.63;
        branch(384, 578, 85 + rand() * 28, (rand() - 0.5) * 2.5, 3);
        crowns.push([384 + Math.sin(t) * f * 225, 316 + Math.cos(t) * f * 152, 1]);
      }
      for (let k = 0; k < 95; k++) {
        const t = rand() * 6.28,
          f = rand() ** 0.58;
        crowns.push([382 + Math.sin(t) * f * (260 + tree * 15), 320 + Math.cos(t) * f * 203, 1]);
      }
      for (const [x, y, depth] of crowns) {
        const rad = 22 + rand() * 41 + depth * 8;
        const light = 9 + (1 - y / 720) * 16 + rand() * 11 - 1.8 * tree;
        if (x < rad || x > 768 - rad || y < rad || y > 680) continue;
        for (let j = 0; j < 248; j++) {
          const t = rand() * 6.283,
            f = rand() ** 0.59,
            px = Math.sin(t) * f,
            py = Math.cos(t) * f;
          const l = Math.round(light - py * 7 - px * 5 + rand() * 9 - 6 + (rand() > 0.97 ? 11 : 0));
          ctx.fillStyle = "hsl(" + (66 + tree * 12 + rand() * 21) + " 36% " + l + "%)";
          const sz = (rand() * 4.8 + 1.4) * (1.2 - f * 0.42);
          ctx.beginPath();
          ctx.ellipse(x + px * rad, y + py * rad, sz * 0.67, sz * 1.17, t * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
    "webp",
    88,
  );
// Original linear radiance panorama, stored as Radiance RGBE. Angular falloff,
// layered cloud noise and a solar disc with radiance above the display range.
const w = 2048,
  h = 1024,
  parts = [Buffer.from("#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y " + h + " +X " + w + "\n")];
function encode(channel, bytes) {
  let i = 0;
  while (i < w) {
    let end = i + 1;
    while (end < w && end - i < 127 && channel[end] === channel[i]) end++;
    if (end - i > 3) {
      bytes.push(128 + end - i, channel[i]);
      i = end;
      continue;
    }
    const start = i++;
    while (i < w && i - start < 127) {
      if (channel[i] === channel[i + 1] && channel[i] === channel[i + 2] && channel[i] === channel[i + 3])
        break;
      i++;
    }
    bytes.push(i - start, ...channel.subarray(start, i));
  }
}
for (let j = 0; j < h; j++) {
  const a = (0.5 - (j + 0.5) / h) * Math.PI,
    y = Math.sin(a),
    r = Math.cos(a);
  const channels = Array.from({ length: 4 }, () => Buffer.alloc(w));
  for (let i = 0; i < w; i++) {
    const b = ((i + 0.5) / w - 0.5) * Math.PI * 2,
      x = Math.cos(b) * r,
      z = Math.sin(b) * r;
    // A soft tree belt below the horizon keeps reflections off a flat grey floor.
    const horizon = 0.04 + 0.135 * noise(x * 29 + 48, z * 29 + 48);
    const tree = clamp(0.5 + (y + horizon) * 54) * clamp(-y * 18);
    let R = lerp(0.16, 0.054, tree),
      G = lerp(0.145, 0.079, tree),
      B = lerp(0.126, 0.042, tree);
    if (y > -0.07) {
      const sun = Math.max(0, (x * 62 + y * 33 + z * 81) / Math.hypot(62, 33, 81));
      const height = clamp(y + 0.033),
        tint = clamp(0.47 + 0.31 * x + 0.43 * z);
      const m = 1 - Math.exp(-height * 5.55),
        k = 1 - Math.exp(-height * 1.55);
      R = lerp(1.18 + 0.84 * tint, 0.115, m) * (1 - 0.63 * k);
      G = lerp(0.95 + 0.16 * tint, 0.385, m) * (1 - 0.54 * k);
      B = lerp(0.87 - 0.32 * tint, 0.94, m) * (1 - 0.32 * k);
      const p = 1 / (0.145 + Math.max(y, 0)),
        u = 1.68 * x * p + 45,
        v = 2.33 * z * p + 143;
      const f = fract(u * 1.55, v * 1.55, 8, 512, 0.565);
      const g = fract(u * 3.2 + 12, v * 3.2 - 2, 6);
      const cloud = clamp((f * 0.79 + g * 0.21 - 0.481) * 7.2) * clamp(0.32 + height * 3);
      const cirrus = clamp((fract(u * 1.8, v * 7.3, 6) - 0.52) * 3) * 0.25;
      const density = clamp(cloud + cirrus);
      // Low, raking sun on high cloud shelves. Keep the horizon graded
      // across the equirectangular seam so it can also light glossy surfaces.
      const rim = 4 * density * (1 - density) * (0.14 + 0.86 * tint);
      const silver = (0.28 + 0.72 * sun ** 3) * rim;
      const edge = 0.95 + 0.27 * tint + g * 0.42 - 0.62 * cloud + 0.9 * silver;
      const l = 1.7 * sun ** 10 + 8.5 * sun ** 210 + 155 * sun ** 28000;
      R = lerp(R, edge * (1.15 + 0.32 * tint), density) + l;
      G = lerp(G, edge * 1.01, density) + l * 0.69;
      B = lerp(B, edge * (1.05 - 0.34 * tint), density) + l * 0.38;
      const haze = clamp((y + 0.07) * 17);
      R = lerp(R * 0.1, R, haze);
      G = lerp(G * 0.14, G, haze);
      B = lerp(B * 0.1, B, haze);
    }
    const exp = Math.ceil(Math.log2(Math.max(R, G, B))),
      scale = 256 / 2 ** exp;
    channels[0][i] = Math.min(255, Math.round(R * scale));
    channels[1][i] = Math.min(255, Math.round(G * scale));
    channels[2][i] = Math.min(255, Math.round(B * scale));
    channels[3][i] = exp + 128;
  }
  const bytes = [2, 2, w >> 8, w & 255];
  for (const c of channels) encode(c, bytes);
  parts.push(Buffer.from(bytes));
}
writeFileSync(dir + "amber.hdr", Buffer.concat(parts));
pixels("lawn", 512, (i, j, x, y) => {
  const v = (fract(4 * x, 4 * y, 7, 4, 0.76) - 0.5) * 77 + (rand() - 0.5) * 53;
  return [95 + v, 119 + v, 63 + v * 0.7];
});
for (const lamps of [0, 1]) {
  pixels(lamps ? "windows" : "skyline", 256, (i, j, x, y) => {
    const col = Math.floor(8 * x),
      row = Math.floor(10 * y),
      a = col + row * 8;
    const opening = y * 10 - row < 0.57 && x * 8 - col < 0.72;
    const shade = noise(col * 4, row * 7);
    if (lamps) return opening && shade > 0.73 ? [243, 202, 153] : [0, 0, 0];
    const v = opening ? 65 + 83 * shade : 191 + (a % 4) * 12;
    return [v, v, v + 2];
  });
}

// Author tangent normals offline from wrapping height fields. Sample the
// previous/next texels across the tile seam. Green is positive up in UV space.
function relief(name, height, strength) {
  const field = Float32Array.from({ length: 512 * 512 }, (_, n) => height(n % 512, n >> 9));
  const h = (x, y) => field[(x & 511) + 512 * (y & 511)];
  pixels(name, 512, (x, y) => {
    const dx = (h(x - 1, y) - h(x + 1, y)) * strength;
    const dy = (h(x, y + 1) - h(x, y - 1)) * strength;
    const k = 127 / Math.hypot(dx, dy, 1);
    return [128 + dx * k, 128 + dy * k, 128 + k];
  });
}
relief("plaster-normal", (x, y) => fract(x / 8, y / 8, 4, 64, 0.72) + rand() * 0.24, 0.72);
relief(
  "paving-normal",
  (x, y) => {
    const u = (x + (Math.floor(y / 32) % 2) * 32) % 64,
      v = y % 32;
    const edge = Math.min(u - 1, 64 - u, v - 1, 32 - v);
    return 0.85 * fade(clamp((edge + 1) / 3)) + 0.06 * rand();
  },
  1.22,
);
relief("asphalt-normal", (x, y) => fract(x / 16, y / 16, 5, 32, 0.68) + rand() * 0.38, 0.75);
pixels("render", 512, (i, j, x, y) => {
  const stain = fract(x * 4, y * 4, 7, 4, 0.76);
  const lum = 230 + 21 * stain + 5 * (rand() - 0.5);
  return [lum + 2, lum + 1, lum - 1];
});
draw(
  "meadow",
  512,
  512,
  (ctx) => {
    ctx.fillStyle = "#718741";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 68000; i++) {
      const x = rand() * 512,
        y = rand() * 512,
        dx = rand() * 13 - 6.5,
        h = 2 + rand() * 10;
      ctx.fillStyle = "hsl(" + (66 + rand() * 29) + " 36% " + (20 + rand() * 36) + "%)";
      for (const u of x < 7 ? [x, x + 512] : x > 505 ? [x, x - 512] : [x])
        for (const v of y < 13 ? [y, y + 512] : [y]) {
          ctx.beginPath();
          ctx.moveTo(u - 1.4, v);
          ctx.lineTo(u + dx, v - h);
          ctx.lineTo(u + 1.4, v);
          ctx.fill();
        }
    }
  },
  "jpeg",
  91,
);
draw(
  "boxwood",
  256,
  256,
  (ctx) => {
    ctx.fillStyle = "#273b19";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) {
      const x = rand() * 256,
        y = rand() * 256,
        radius = 1.8 + rand() * 4.2;
      ctx.fillStyle = "hsl(" + (74 + rand() * 39) + " 38% " + (16 + rand() * 30) + "%)";
      ctx.beginPath();
      ctx.ellipse(x, y, radius * 0.58, radius, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  },
  "jpeg",
  93,
);
