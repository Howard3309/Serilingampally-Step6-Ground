// Same camera and original resolution for each panel. Use the saved inputs
// when generating the sheet without a fresh run of compare:renders.
import sharp from "sharp";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
mkdirSync("qa", { recursive: true });
if (process.env.BEFORE_NORTH) copyFileSync(process.env.BEFORE_NORTH, "qa/North-before.webp");
if (existsSync("comparison/NORTH.webp")) copyFileSync("comparison/NORTH.webp", "qa/North-after.webp");
const width = 2880,
  height = 1220,
  panel = 928;
let layers = [];
const input = ["public/reference/NORTH.webp", "qa/North-before.webp", "qa/North-after.webp"];
const labels = ["SGA reference", "Step 1.2", "Step 3  ·  Ground"];
const text = (s, x, y, size, style = "") =>
  '<text x="' + x + '" y="' + y + '" font-size="' + size + '" ' + style + ">" + s + "</text>";
let type =
  text("Serilingampally   /   North elevation", 32, 70, 48, 'font-family="DejaVu Serif"') +
  text(
    "FLOORS  01 – 11      /      TERRACE  +41.62 m",
    width - 32,
    64,
    23,
    'text-anchor="end" letter-spacing="2"',
  );
for (const [i, name] of input.entries()) {
  const x = 32 + i * (panel + 16);
  type += text(labels[i], x, 137, 32);
  const meta = await sharp(name).metadata();
  if (meta.width !== 1628 || meta.height !== 1134) throw Error("Unexpected NORTH resolution");
  for (const [top, crop] of [
    [165, false],
    [894, true],
  ]) {
    let img = sharp(name);
    if (crop) img = img.extract({ left: 258, top: 791, width: 1112, height: 329 });
    layers.push({ left: x, top, input: await img.resize(panel).png().toBuffer() });
  }
}
type += text("ENTRANCE AND GROUND     /     MATCHED DETAIL", 32, 867, 23, 'letter-spacing="2"');
layers.push({
  left: 0,
  top: 0,
  input: Buffer.from(
    '<svg width="' +
      width +
      '" height="' +
      height +
      '"><g font-family="DejaVu Sans" fill="#203a34">' +
      type +
      "</g></svg>",
  ),
});
await sharp({ create: { width, height, channels: 3, background: "#f5f4ee" } })
  .composite(layers)
  .jpeg({ quality: 94, chromaSubsampling: "4:4:4" })
  .toFile("qa/North-comparison.jpg");
