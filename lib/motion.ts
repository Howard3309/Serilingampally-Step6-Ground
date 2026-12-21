export const time = { fly: 700, fade: 400, photo: 340, quick: 170 };
export const ease = [0.22, 0.74, 0.19, 1] as const;
export const transition = (ms: number) => ({ duration: ms / 1000, ease });
export const reduced = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
export function damped(t: number) {
  const step = (x: number) => 1 - (1 + 10 * x) * Math.exp(-10 * x);
  return step(Math.min(Math.max(t, 0), 1)) / step(1);
}
