// Read-only, portable photographic evidence from the browser checks.
import { readFileSync, writeFileSync } from "node:fs";
const root = "qa/step7/";
const report = JSON.parse(readFileSync(root + "browser.json", "utf8"));
const sections = [
  [
    "basement-2",
    "Basement 02",
    "The first parking deck, Ground, all eleven residential floors and the terrace are lifted above the second deck.",
  ],
  [
    "basement",
    "Basement 01",
    "The ramp, central stairs and lifts follow the shared basement sheet. It lists 38 spaces. Only 37 bay symbols are clear.",
  ],
  [
    "ground",
    "Ground",
    "The west hall retains eight round settings and its stage. The drawing leaves the eastern dining floor open.",
  ],
  [
    "floor-1",
    "Floor 1",
    "Check the central passage, the roofless flats and the eleven translucent levels above the cut, including the terrace.",
  ],
  ["floor-7", "Floor 7", "The nearer two wings are A1 and A4. The upper wings on the drawing are A2 and A3."],
  [
    "floor-11",
    "Floor 11",
    "The highest residential level is at 38.41 m. The terrace rises from its new datum of 41.62 m.",
  ],
  ...["A1", "A2", "A3", "A4"].map((id, i) => [
    "flat-" + id,
    id,
    ["2,788", "2,826", "3,037", "2,790"][i] +
      " sft on Floor 7. Follow the edges of the beds and joinery against the walls. Each room marker links to its own image in the viewer.",
  ]),
].map(([key, label, note]) => ({
  label,
  note,
  files: ["45", "orbit"].map((k) => key + "-" + k + ".jpg"),
  captions: ["45° elevation · north up", "45° elevation · 15° orbit"],
  counts: ["45", "orbit"].map((k) => report.find((v) => v.name === key + "-" + k).calls),
}));
sections.push(
  {
    label: "Hover",
    note: "Each hover target lifts by 0.6 m. The other areas dim. Bay numbers follow the order of the traced symbols.",
    files: ["basement-2-hover.jpg", "hover-A3.jpg"],
    captions: ["Basement 02 · bay 01", "Floor 7 · A3"],
  },
  {
    label: "East road",
    note: "The concrete block and its window and stair bays were removed. The east road, landscaping, gate, vehicles and distant skyline remain.",
    files: ["east-before.webp", "east-after.webp"],
    captions: ["Step 6 · original", "Step 7 · revised"],
  },
  {
    label: "Crown",
    note: "Same camera for both captures. Compare the upper screen, parapet and one additional row of balconies.",
    files: ["north-before.webp", "north-after.webp"],
    captions: ["Step 6 · ten floors", "Step 7 · eleven floors"],
  },
  {
    label: "North reference",
    note: "The reference predates the additional storey. The new view includes the full crown. The source and model have different camera positions.",
    files: ["../../public/reference/NORTH.webp", "north-after.webp"],
    captions: ["SGA · NORTH.webp", "Step 7 · north elevation"],
  },
);
const template = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Serilingampally · Drawing review</title>
<style>*{box-sizing:border-box}body{background:#f4f2eb;color:#1c332f;font-family:Arial,sans-serif;margin:0;padding:3.3vw;max-width:2000px;margin:auto}header{display:flex;justify-content:space-between;flex-wrap:wrap;align-items:center}small,figcaption,footer{font-size:12px;letter-spacing:.11em;text-transform:uppercase;font-weight:600}small{color:#905735}h1,h2{font-family:Georgia,serif;font-weight:400;letter-spacing:-.035em}h1{margin:10px 0 12px;font-size:clamp(34px,4.5vw,77px)}h2{font-size:clamp(28px,2.7vw,46px);margin:0}nav{display:flex;flex-wrap:wrap;gap:6px;margin:15px 0 28px;padding:18px 0;border-block:1px solid #d7d7ca}button{cursor:pointer;padding:9px 15px;border:1px solid #d4d6cb;border-radius:24px;background:none;font-size:14px;color:inherit}button:hover{border-color:#40665a}button[aria-pressed=true]{background:#193e36;color:white;border-color:transparent}p{line-height:1.55;color:#4d5b54;margin:6px 0 22px;font-size:16px}section{display:grid;gap:18px;grid-template-columns:1fr 1fr}figure{margin:0}img{width:100%;aspect-ratio:1.6;display:block;object-fit:contain;cursor:zoom-in;background:#e9e5db}figcaption{display:flex;justify-content:space-between;margin-bottom:10px;letter-spacing:.045em}figcaption b{color:#906649;font-weight:500}footer{display:flex;justify-content:space-between;padding-top:20px;line-height:1.6;color:#637168;letter-spacing:.04em}dialog{width:min(96vw,1700px);background:#f4f2eb;border:none;padding:10px}dialog::backdrop{background:#0a201ce8}dialog img{max-height:87vh;cursor:zoom-out}dialog button{margin-bottom:8px}@media(max-width:850px){section{grid-template-columns:1fr}body{padding:5vw}figcaption,footer{font-size:11px}nav button{font-size:13px;padding:7px 10px}footer{display:block}}</style>
<header><div><small>SGA Architects &nbsp; / &nbsp; Hyderabad</small><h1>Serilingampally</h1></div><small>Step 7 &nbsp; / &nbsp; Visual review</small></header><nav aria-label="Views"></nav>
<main aria-live="polite"><h2></h2><p></p><section></section></main><footer><span>Browser captures · low quality tier</span><span> Select an image to enlarge &nbsp; / &nbsp; ← → change view</span></footer>
<dialog><button>Close ×</button><img alt=""></dialog>
<script>const items=DATA;
const q=s=>document.querySelector(s), dialog=q("dialog");let index=0;
function show(i){index=(i+items.length)%items.length;const t=items[index];q("h2").textContent=t.label;q("p").textContent=t.note;[...q("nav").children].forEach((b,j)=>b.setAttribute("aria-pressed",j===index));q("section").replaceChildren(...t.files.map((src,j)=>{let f=document.createElement("figure"),cap=document.createElement("figcaption"),img=new Image();cap.textContent=t.captions[j];if(t.counts){const c=document.createElement("b");c.textContent=t.counts[j]+" draws";cap.append(c)}img.src=src;img.alt=t.label+" · "+t.captions[j];img.tabIndex=0;img.setAttribute("role","button");img.onclick=()=>{q("dialog img").src=src;q("dialog img").alt=img.alt;dialog.showModal()};img.onkeydown=e=>{if(e.key==="Enter")img.click()};f.append(cap,img);return f}))}
items.forEach(({label},i)=>{const b=document.createElement("button");b.textContent=label;b.onclick=()=>show(i);q("nav").append(b)});dialog.onclick=()=>dialog.close();document.onkeydown=e=>{if(!dialog.open&&["ArrowLeft","ArrowRight"].includes(e.key))show(index+(e.key==="ArrowLeft"?-1:1))};show(0)
</script></html>`;
writeFileSync(root + "index.html", template.replace("DATA", JSON.stringify(sections)));
if (process.argv[2]) {
  for (const item of sections)
    item.files = item.files.map(
      (f) =>
        "data:image/" +
        (f.endsWith("jpg") ? "jpeg" : "webp") +
        ";base64," +
        readFileSync(root + f).toString("base64"),
    );
  writeFileSync(process.argv[2], template.replace("DATA", JSON.stringify(sections)));
}
