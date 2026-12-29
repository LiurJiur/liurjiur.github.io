// Optional local distribution. Normal development keeps native ES modules.
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { soundFiles } from "../src/ui/sound.js";

const require = createRequire(import.meta.url);
let esbuild;
try {
  esbuild = require(process.env.ESBUILD_PATH ? resolve(process.env.ESBUILD_PATH) : "esbuild");
} catch (cause) {
  throw new Error("Set ESBUILD_PATH to an existing esbuild package directory.", { cause });
}
const root = fileURLToPath(new URL("../", import.meta.url));
const dist = resolve(root, "dist");
const target = resolve(dist, "cat-help");
const source = await readFile(resolve(root, "index.html"), "utf8");
const entry = '<script type="module" src="./src/app.js"></script>';
if (!source.includes(entry)) throw new Error("Check the game entry before creating an offline package.");
const html = source.replace(entry, '<script src="./app.js"></script>');
const assets = [
  ...Object.values(soundFiles),
  "src/ui/cat-favicon.svg", "src/ui/styles.css", "src/ui/inquiry.css", "src/extras/styles.css",
  "pics/case-001.jpg", "pics/case-002.jpg", "pics/case-003.jpg",
  "pics/1751788324695_.pic_hd.jpg", "pics/1761788324696_.pic_hd.jpg",
];
await mkdir(dist, { recursive: true });
const stage = await mkdtemp(resolve(dist, ".package-"));
try {
  await esbuild.build({
    absWorkingDir: root, entryPoints: ["src/app.js"], bundle: true, format: "iife",
    target: "es2020", charset: "utf8", outfile: resolve(stage, "app.js"),
  });
  await writeFile(resolve(stage, "index.html"), html);
  for (const name of assets) {
    const file = resolve(stage, name);
    await mkdir(dirname(file), { recursive: true });
    await copyFile(resolve(root, name), file);
  }
  const files = ["index.html", "app.js", ...assets];
  execFileSync("zip", ["-Xq", "cat-help.zip", ...files], { cwd: stage });
  for (const name of files) {
    const file = resolve(target, name);
    await mkdir(dirname(file), { recursive: true });
    await rename(resolve(stage, name), file);
  }
  await rename(resolve(stage, "cat-help.zip"), resolve(dist, "cat-help.zip"));
  console.log("Offline game ready in dist/cat-help/ and dist/cat-help.zip");
} finally {
  await rm(stage, { recursive: true, force: true });
}
