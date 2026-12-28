// The picture of a film, without sound:
//   node marketing/station/render.mjs station-en            → out/station-en.silent.mp4
//   node marketing/station/render.mjs station-en 3,s1,end   → stills only (seconds, stop number, end)
import { spawn } from "node:child_process";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

import { open } from "./chrome.mjs";
import { config } from "./films.mjs";

const FPS = 30;
const [id, stills] = process.argv.slice(2);
const film = config(id);
const out = fileURLToPath(new URL("out/", import.meta.url));
fs.mkdirSync(out, { recursive: true });

const { browser, page } = await open(1080, 1920);
await page.goto(new URL("board.html", import.meta.url).href);
await page.evaluate(() => Promise.all([...document.fonts].map((font) => font.load())));
await page.evaluate((c) => setup(c), film);

if (stills) {
  for (const name of stills.split(",")) {
    const at = name === "end" ? film.total - 0.1 : name[0] === "s" ? film.cue.stop[+name.slice(1)] + 1.2 : +name;
    await page.evaluate((t) => render(t), at);
    await page.screenshot({ path: `${out}${id}-${name}.jpg`, type: "jpeg", quality: 90 });
  }
} else {
  const target = `${out}${id}.silent.mp4`;
  const ffmpeg = spawn(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "image2pipe",
      "-c:v",
      "mjpeg",
      "-framerate",
      String(FPS),
      "-i",
      "-",
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "17",
      "-pix_fmt",
      "yuv420p",
      "-color_range",
      "tv",
      "-vf",
      "scale=in_range=pc:out_range=tv",
      "-movflags",
      "+faststart",
      `${target}.part.mp4`,
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const moving = []; // how many flaps move in each frame: sound.py lets as many click
  for (let n = 0; n < Math.round(film.total * FPS); n++) {
    moving.push(await page.evaluate((t) => render(t), n / FPS));
    const frame = await page.screenshot({ type: "jpeg", quality: 92 });
    if (!ffmpeg.stdin.write(frame)) await new Promise((resolve) => ffmpeg.stdin.once("drain", resolve));
  }
  ffmpeg.stdin.end();
  const code = await new Promise((resolve) => ffmpeg.on("close", resolve));
  if (code !== 0) throw new Error(`ffmpeg ended with ${code}`);
  fs.renameSync(`${target}.part.mp4`, target);
  fs.writeFileSync(`${out}${id}.cue.json`, JSON.stringify({ ...film.cue, at: film.at, total: film.total, moving }));
}
await browser.close();
