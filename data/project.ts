/** Architectural units are metres, Y up, +Z north, +X west. */
export const FLOOR_COUNT = 10;
export const MODEL_URL: string | null = process.env.NEXT_PUBLIC_MODEL_URL || null;
export const project = {
  name: "Proposed apartment",
  locality: "Serilingampally",
  city: "Hyderabad",
  country: "India",
  client: "Uma Shankar Galla",
  architect: { name: "Sidharth Gupta Architects", initials: "SGA" },
  towers: 2,
  flatsPerFloor: 4,
  core: { passengerLifts: 2, serviceLifts: 1, staircase: true, corridorFeet: 10 },
  site: { cornerPlot: true, roadsFeet: { north: 40, east: 30, west: 30 }, driveway: 8 },
  levels: { base: "Ground", top: "Terrace" },
} as const;

export const ft = (n: number) => n * 0.3048;
export const floorName = (n: number) => "Floor_" + String(n).padStart(2, "0");
// NORTH gives a pitch of 81.8 px (near) and 79.0 px (far). On the west
// elevation the 78.5 px pitch and the CAD scale give 3.21 m. The stilt
// datum is 1.97 pitches, and the white parapet reaches 0.44 above roof.
// The top of the fins is a separate datum. These are elevation estimates.
export const storey = 3.21;
export const stilt = 6.31;
export const parapet = 1.405;
export const finCrown = 1.83;
export const floorBase = (number: number) => stilt + (number - 1) * storey;
export const roof = floorBase(FLOOR_COUNT + 1);
export const slabBottom = -0.45;
export const slabTop = 0.37;
export const soffitDepth = 0.2;
export const parkingCeiling = 2.95;
export const corridor = ft(project.core.corridorFeet);
export const projection = ft(6.5);
// full.pdf vector outlines, measured on a 1300-unit wide sheet. The clear
// 10-foot corridor is 93.6 units. The NE nose projects another 39.07 units.
const plan = (units: number) => (units * corridor) / 93.6;
export const wing = {
  width: plan(470.36),
  depth: plan(526.99),
  eastDepth: plan(566.06),
  rearDepth: plan(519.65),
  gap: plan(355.52),
  radius: 0.74,
};
export const northGallery = plan(709.65 - 369.9) + wing.gap / 2;
export const northScreen = northGallery + 0.66;
export const halfX = wing.width + corridor / 2;
export const halfZ = wing.depth + wing.gap / 2;
export const siteX = halfX + project.site.driveway,
  siteZ = halfZ + project.site.driveway;
