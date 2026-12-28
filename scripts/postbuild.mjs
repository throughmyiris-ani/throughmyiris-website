import { existsSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join, relative, sep } from "node:path";

/**
 * Next asks for its preload files by dotted names (`__next.a.__PAGE__.txt`), but the export
 * can write them as folders (`__next.a/__PAGE__.txt`). Gives them the name that is asked for.
 */
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
}

let renamed = 0;
function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const path = join(dir, e.name);
    if (!e.name.startsWith("__next.")) {
      walk(path);
      continue;
    }
    for (const file of files(path)) {
      renameSync(file, join(dir, relative(dir, file).split(sep).join(".")));
      renamed++;
    }
    rmSync(path, { recursive: true });
  }
}

if (!existsSync("out/index.html")) throw new Error("out/ is missing: run `next build` first");
walk("out");
// Photos are served from KV (worker/index.js); local copies must not be uploaded with the pages.
rmSync("out/photos", { recursive: true, force: true });
console.log(`postbuild: ${renamed} preload files renamed`);
