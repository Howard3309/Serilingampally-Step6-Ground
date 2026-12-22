import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import tailwind from "tailwindcss";
import postcss from "postcss";
const assets = {};
const flatModels = Object.values(JSON.parse(readFileSync("data/modelIndex.json", "utf8")));
if (flatModels.length)
  for (const url of [
    ...flatModels,
    ...["draco_decoder.js", "draco_wasm_wrapper.js", "draco_decoder.wasm"].map((f) => "/draco/" + f),
  ])
    assets[url] = "data:application/octet-stream;base64," + readFileSync("public" + url).toString("base64");
for (const file of readdirSync("public/maps")) {
  const type = file.endsWith(".hdr") ? "application/octet-stream" : "image/" + file.split(".").pop();
  assets["/maps/" + file] =
    "data:" + type + ";base64," + readFileSync("public/maps/" + file).toString("base64");
}
if (!process.env.SKIP_ORBIT)
  for (const file of readdirSync("public/orbit")) {
    assets["/orbit/" + file] =
      "data:image/webp;base64," + readFileSync("public/orbit/" + file).toString("base64");
  }
if (!process.env.SKIP_FLATS) {
  assets["/walkthrough.mp4"] =
    "data:video/mp4;base64," + readFileSync("public/walkthrough.mp4").toString("base64");
  for (const id of readdirSync("public/flats")) {
    for (const file of readdirSync("public/flats/" + id)) {
      const path = "/flats/" + id + "/" + file;
      assets[path] =
        "data:image/" + file.split(".").pop() + ";base64," + readFileSync("public" + path).toString("base64");
    }
  }
}
const css = await postcss([tailwind()]).process(readFileSync("app/globals.css", "utf8"), {
  from: "app/globals.css",
});
const { outputFiles } = await build({
  stdin: {
    contents: `import React from 'react';import {createRoot} from 'react-dom/client';import Viewer from './components/Viewer';createRoot(document.getElementById('app')).render(<Viewer/>);`,
    loader: "tsx",
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  minify: true,
  target: ["es2022"],
  define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_MODEL_URL": '""' },
});
mkdirSync("preview", { recursive: true });
const src = outputFiles[0].text.replaceAll(/<\/script/gi, "<\\/script");
const styles = css.css.replace(
  "/manrope.woff2",
  "data:font/woff2;base64," + readFileSync("public/manrope.woff2").toString("base64"),
);
writeFileSync(
  "preview/Serilingampally.html",
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Serilingampally — Hyderabad</title><style>#app{height:100%}${styles}</style></head><body><div id="app"></div><script>globalThis.towerAssets=${JSON.stringify(assets)};</script><script>${src}</script><!--${readFileSync("public/manrope-license.txt", "utf8")}--></body></html>`,
);
