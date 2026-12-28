// Turns the Blender renders of house.py and street.py into the pictures the
// site serves.
//
//   node design/house/pack.mjs <folder with renders> [public/house]
//   node design/house/pack.mjs plaster        only the plaster, no renders needed
//   node --import ./scripts/test-loader/register.mjs design/house/pack.mjs share
//                                             pictures for the share picture (PNG)
//                                             and for the welcome email
//
// Each picture gets the shadow it throws on the wall (taken from two renders
// of the same wall, with and without the thing), as black with transparency,
// so one picture works on a wall of any colour. Two widths of each.

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const [from, to = "public/house"] = process.argv.slice(2);
fs.mkdirSync(to, { recursive: true });

// The share picture (src/app/api/timetable-image) is drawn on the server by a
// renderer that reads PNG and not WebP.
if (from === "share") {
  const folder = "src/assets/share";
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  const things = fs.readdirSync(to).flatMap((name) => name.match(/^step-day-([a-z]+)\.webp$/)?.[1] ?? []);
  const copies = [...things.map((thing) => [`step-day-${thing}`, `step-${thing}`, 290]), ["arrive-day", "arrive", 640]];
  const png = { palette: true, quality: 92, effort: 10 };
  await Promise.all(copies.map(([name, target, width]) =>
    sharp(path.join(to, `${name}.webp`)).resize({ width, kernel: "lanczos3" }).png(png).toFile(path.join(folder, `${target}.png`))));

  // The street as one picture, with the same windows lit as on the site:
  // the levels come from the data (src/lib/street.ts), never from a list here.
  const { isLit, streetHouses, STREET_HEIGHT } = await import("../../src/lib/street.ts");
  const METRE = 100;
  const tall = Math.round(STREET_HEIGHT * METRE);
  const street = async (houses) => {
    const layers = [];
    let x = 0;
    for (const { code, width, windows } of houses) {
      const file = (light) => path.join(to, `street-day-${code.toLowerCase()}-${light}.webp`);
      const wide = Math.round(width * METRE);
      const lit = windows.some(isLit);
      layers.push({ input: await sharp(file(lit ? "lit" : "dark")).resize(wide, tall, { fit: "fill" }).png().toBuffer(), left: x, top: 0 });
      for (const window of lit ? windows.filter((item) => !isLit(item)) : []) {
        const left = Math.round((window.left / 100) * wide), top = Math.round((window.top / 100) * tall);
        const cut = { left, top, width: Math.round((window.right / 100) * wide) - left, height: Math.round((window.foot / 100) * tall) - top };
        layers.push({ input: await sharp(file("dark")).resize(wide, tall, { fit: "fill" }).extract(cut).png().toBuffer(), left: x + left, top });
      }
      x += wide;
    }
    return sharp(await sharp({ create: { width: x, height: tall, channels: 4, background: "#00000000" } }).composite(layers).png().toBuffer());
  };
  const houses = streetHouses();
  await (await street(houses)).resize({ width: 1200, kernel: "lanczos3" }).png({ ...png, dither: 0.4 }).toFile(path.join(folder, "street.png"));
  await (await street(houses.slice(0, 4))).resize({ width: 1080, kernel: "lanczos3" }).png({ ...png, dither: 0.4 }).toFile(path.join(folder, "street-near.png"));

  // The same street on top of the welcome email, twice its size there.
  const [W, H] = [1120, 440];
  const sky = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><linearGradient id="s" x2="0" y2="1"><stop stop-color="#bdd4e4"/><stop offset=".62" stop-color="#e3ecf0"/></linearGradient><rect width="100%" height="100%" fill="url(#s)"/></svg>`);
  const row = await (await street(houses)).resize({ width: W, kernel: "lanczos3" }).extract({ left: 0, top: 0, width: W, height: H - 14 }).png().toBuffer();
  await sharp(sky).composite([{ input: row, left: 0, top: 14 }]).jpeg({ quality: 84, mozjpeg: true }).toFile("public/email/house.jpg");
  const bytes = fs.readdirSync(folder).reduce((sum, name) => sum + fs.statSync(path.join(folder, name)).size, 0);
  console.log(`${copies.length + 2} pictures, ${Math.round(bytes / 1024)} KB in ${folder}`);
  process.exit(0);
}

const raw = (file) => sharp(file).ensureAlpha().toColourspace("srgb").raw({ depth: "uchar" }).toBuffer({ resolveWithObject: true });
const linear = Array.from({ length: 256 }, (_, i) => ((i / 255) ** 2.2));

/** How much of the wall's light is missing in every point, 0–255. */
async function shadow(name, width, height, alone) {
  const [a, b] = await Promise.all(["with", "bare"].map((which) => raw(path.join(from, `shade-${name}-${which}.png`))));
  const out = Buffer.alloc(a.info.width * a.info.height);
  for (let i = 0; i < out.length; i++) {
    const lit = (buffer) => linear[buffer[i * 4]] + linear[buffer[i * 4 + 1]] + linear[buffer[i * 4 + 2]];
    // Beside a gable there is only sky, and no shadow falls on it.
    if (b.data[i * 4 + 3] < 200) continue;
    const kept = Math.min(1, lit(a.data) / Math.max(lit(b.data), 0.004));
    // The page multiplies sRGB values, so the share goes back through the curve.
    const missing = 1 - kept ** (1 / 2.2);
    // Near the edge of a picture that stands alone the shadow dies away.
    const x = i % a.info.width, y = Math.floor(i / a.info.width);
    const edge = Math.min(x, a.info.width - 1 - x, y, a.info.height - 1 - y) / (a.info.width * 0.07);
    out[i] = missing < 0.025 ? 0 : Math.round(Math.min(0.72, missing) * (alone ? Math.min(1, edge) : 1) * 255);
  }
  return sharp(out, { raw: { width: a.info.width, height: a.info.height, channels: 1 } })
    .blur(0.8)
    .resize(width, height, { fit: "fill" })
    .extractChannel(0)
    .raw()
    .toBuffer();
}

/** A tile repeats along the whole wall, but the lamps light one end of it more
 *  than the other. Takes that slope out, so that no seam shows. */
function level(data, { width, height }) {
  for (let c = 0; c < 3; c++) {
    let n = 0, sx = 0, sv = 0, sxx = 0, sxv = 0;
    for (let i = 0; i < width * height; i++) {
      if (data[i * 4 + 3] < 250) continue;
      const x = (i % width) / width - 0.5, v = data[i * 4 + c];
      n++; sx += x; sv += v; sxx += x * x; sxv += x * v;
    }
    const slope = (n * sxv - sx * sv) / (n * sxx - sx * sx), mean = sv / n;
    for (let i = 0; i < width * height; i++) {
      const x = (i % width) / width - 0.5;
      data[i * 4 + c] = Math.max(0, Math.min(255, Math.round((data[i * 4 + c] * mean) / (mean + slope * x))));
    }
  }
}

async function pack(file, target, { shade, widths, quality = 80, tile = false }) {
  const { data, info } = await raw(path.join(from, file));
  if (tile) level(data, info);
  const dark = shade ? await shadow(shade, info.width, info.height, /window|arrive|door/.test(shade)) : null;
  if (dark) {
    for (let i = 0; i < dark.length; i++) {
      const a = data[i * 4 + 3] / 255;
      const s = (dark[i] / 255) * (1 - a);
      const all = a + s;
      if (s <= 0 || all <= 0) continue;
      for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round((data[i * 4 + c] * a) / all);
      data[i * 4 + 3] = Math.round(all * 255);
    }
  }
  for (const [suffix, width] of Object.entries(widths)) {
    await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
      // Up to 1 it is a share of the render: the houses of the street are all
      // of one scale and not of one width.
      .resize({ width: width <= 1 ? Math.round(info.width * width) : Math.min(width, info.width), kernel: "lanczos3" })
      .webp({ quality, alphaQuality: 88, effort: 6, smartSubsample: true })
      .toFile(path.join(to, `${target}${suffix}.webp`));
  }
}

const jobs = [];
// house.py still draws the cornice, the belt and the gables of the first home
// page. The site keeps two gables, for the house of the papers (/check).
const unused = /^(cornice|belt)-|^gable-(day|night)-(?!cz|sk)/;
for (const file of from === "plaster" ? [] : fs.readdirSync(from).filter((name) => name.endsWith(".png") && !name.startsWith("shade-") && !unused.test(name))) {
  const name = file.replace(".png", "");
  const light = name.includes("-night") ? "night" : "day";
  const ready = (shade) => (fs.existsSync(path.join(from, `shade-${shade}-bare.png`)) ? shade : null);
  if (/^(house|closed)-/.test(name)) jobs.push([file, name, { shade: ready(`${light}-window`), widths: { "": 420, "-s": 220 } }]);
  else if (name.startsWith("step-")) jobs.push([file, name, { shade: ready(`${light}-window`), widths: { "": 620, "-s": 300 } }]);
  else if (name.startsWith("arrive-")) jobs.push([file, name, { shade: ready(`${light}-arrive`), widths: { "": 1240, "-s": 640 }, quality: 82 }]);
  else if (name.startsWith("gable-")) jobs.push([file, name, { shade: ready(name.replace("gable-", "").replace("-dark", "").replace(/^(day|night)-/, "$1-gable-")), widths: { "": 640, "-s": 320 }, quality: 82 }]);
  else if (name.startsWith("door-")) jobs.push([file, name, { shade: ready(`${light}-door`), widths: { "": 720 }, quality: 82 }]);
  else if (name.startsWith("street-")) jobs.push([file, name, { shade: null, widths: { "": 1, "-s": 0.55 }, quality: 80 }]);
  else if (name.startsWith("plinth-")) jobs.push([file, name, { shade: null, widths: { "": 640 }, quality: 78, tile: true }]);
}
// Where the windows of the street are, for the links over them.
const measures = path.join(from, "street.json");
if (from !== "plaster" && fs.existsSync(measures)) fs.copyFileSync(measures, "src/data/street.json");
// Eight at a time: quick, and the computer stays usable.
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await pack(...job);
}));

// The plaster: a quiet pattern that repeats without a seam, drawn as light and
// dark specks with transparency, so it also works on any colour.
const N = 420;
let state = 20261224;
const random = () => ((state = (state * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
function layer(cells) {
  const grid = Float32Array.from({ length: cells * cells }, () => random() * 2 - 1);
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    const gx = (x / N) * cells, gy = (y / N) * cells;
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const tx = smooth(gx - x0), ty = smooth(gy - y0);
    const at = (i, j) => grid[((j + cells) % cells) * cells + ((i + cells) % cells)];
    return (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
  };
}
const layers = [[5, 0.16], [13, 0.2], [42, 0.3], [140, 0.34]].map(([cells, weight]) => [layer(cells), weight]);
const relief = Float32Array.from({ length: N * N }, (_, i) => layers.reduce((sum, [at, weight]) => sum + at(i % N, Math.floor(i / N)) * weight, 0));
// Text is read on these walls: the relief is only just there.
for (const [light, bright, dark] of [["day", 15, 7], ["night", 4, 16]]) {
  const plaster = Buffer.alloc(N * N * 4);
  relief.forEach((v, i) => {
    plaster.fill(v > 0 ? 255 : 0, i * 4, i * 4 + 3);
    plaster[i * 4 + 3] = Math.round(Math.min(1, Math.abs(v) * 1.7) * (v > 0 ? bright : dark));
  });
  await sharp(plaster, { raw: { width: N, height: N, channels: 4 } }).webp({ quality: 30, alphaQuality: 40, effort: 6 }).toFile(path.join(to, `plaster-${light}.webp`));
}

const size = fs.readdirSync(to).reduce((sum, name) => sum + fs.statSync(path.join(to, name)).size, 0);
console.log(`${fs.readdirSync(to).length} pictures, ${Math.round(size / 1024)} KB in ${to}`);
