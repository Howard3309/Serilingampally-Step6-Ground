export type Quality = "low" | "medium" | "high";
type Device = { mobile: boolean; cores: number; memory?: number };

export function chooseQuality(request: string | null, device: Device): Quality {
  if (request === "high" || request === "medium" || request === "low") return request;
  if (device.mobile) return "medium";
  if (device.cores <= 2 || (device.memory ?? 8) <= 2) return "low";
  return device.cores >= 6 && (device.memory ?? 8) > 4 ? "high" : "medium";
}

export const tiers = {
  low: { dpr: 1, shadows: 1024, ao: false, bloom: false, samples: 0 },
  medium: { dpr: 1.35, shadows: 2048, ao: false, bloom: true, samples: 2 },
  high: { dpr: 1.65, shadows: 2048, ao: true, bloom: true, samples: 4 },
} as const;

export function deviceSettings() {
  const mobile =
    matchMedia("(pointer: coarse)").matches ||
    /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && navigator.platform === "MacIntel");
  const quality = chooseQuality(new URLSearchParams(location.search).get("quality"), {
    mobile,
    cores: navigator.hardwareConcurrency || 4,
    memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
  });
  return { quality, mobile };
}

export type Settings = ReturnType<typeof deviceSettings>;

// Bound changes to avoid repeatedly allocating targets around 60 Hz.
export function motionDpr(current: number, max: number, seconds: number) {
  if (seconds > 0.042) return Math.min(max, 0.72);
  if (seconds > 0.021) return Math.min(max, Math.max(0.72, current * 0.84));
  if (seconds < 0.0168) return Math.min(max, current * 1.06);
  return current;
}
