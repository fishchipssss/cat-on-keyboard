// Deny Everything: The Cat on the Keyboard — entry program.
// Writes the artwork (an orange tabby sprawled across a keyboard, one paw
// still planted on the keys, staring at the camera with a wide-eyed
// innocent "wasn't me" expression while the monitor behind it glows with
// the gibberish it just typed) to entry.png in the output directory.
// The artwork is a 1024x1024 JPEG; the gate accepts PNG or JPEG bytes
// in entry.png, at most 1 MiB.

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// The grader mounts the repository beside the entrypoint, but be liberal
// about where artwork.jpg may sit: next to main.ts first, then the working
// directory, then the sandbox's conventional /bot mount.
const here = dirname(fileURLToPath(import.meta.url));
const candidates = [
  join(here, "artwork.jpg"),
  join(process.cwd(), "artwork.jpg"),
  "/bot/artwork.jpg",
];
const source = candidates.find((path) => existsSync(path));

if (!source) {
  throw new Error(`artwork.jpg not found; looked in: ${candidates.join(", ")}`);
}

const bytes = statSync(source).size;
const limit = 1024 * 1024; // gate cap: 1 MiB
if (bytes === 0 || bytes > limit) {
  throw new Error(`artwork.jpg is ${bytes} bytes, outside 1..${limit}`);
}

// Verify the JPEG frame really is 1024x1024 before shipping it: walk the
// marker segments until a Start-Of-Frame marker (0xC0-0xCF, except the
// non-frame 0xC4/0xC8/0xCC) and read its height and width.
const data = readFileSync(source);
if (data[0] !== 0xff || data[1] !== 0xd8) {
  throw new Error("artwork.jpg is not a JPEG (missing SOI marker)");
}
let width = 0;
let height = 0;
for (let i = 2; i + 9 < data.length; ) {
  if (data[i] !== 0xff) break;
  const marker = data[i + 1];
  const length = data.readUInt16BE(i + 2);
  if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
    height = data.readUInt16BE(i + 5);
    width = data.readUInt16BE(i + 7);
    break;
  }
  i += 2 + length;
}
if (width !== 1024 || height !== 1024) {
  throw new Error(`artwork.jpg is ${width}x${height}, gate wants 1024x1024`);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
copyFileSync(source, join(outDir, "entry.png"));
console.log(`wrote entry.png (${bytes} bytes) to ${outDir}`);
