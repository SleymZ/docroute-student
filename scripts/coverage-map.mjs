// Draws the dot map of the /countries page once and stores the finished
// SVG paths, one per country, so the site never ships or parses the world
// atlas. Run: node scripts/coverage-map.mjs
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { geoBounds, geoContains, geoMercator } from "d3-geo";
import { feature } from "topojson-client";

const world = createRequire(import.meta.url)("world-atlas/countries-50m.json");
const WIDTH = 640;
const HEIGHT = 640;
const STEP = 10;

// The countries that have a page: the EU and Switzerland.
const ids = {
  "040": "AT", "056": "BE", "100": "BG", "191": "HR", "196": "CY", "203": "CZ", "208": "DK", "233": "EE", "246": "FI",
  "250": "FR", "276": "DE", "300": "GR", "348": "HU", "372": "IE", "380": "IT", "428": "LV", "440": "LT", "442": "LU",
  "470": "MT", "528": "NL", "616": "PL", "620": "PT", "642": "RO", "703": "SK", "705": "SI", "724": "ES", "752": "SE",
  "756": "CH",
};
// Where each name is written on the map.
const places = {
  SK: [19.6, 48.7], CZ: [15.3, 49.8], AT: [14.2, 47.5], DE: [10.2, 51.2], CH: [8.1, 46.8], PL: [19.4, 52.1], NL: [5.4, 52.3],
};

const projection = geoMercator().center([13.4, 50.6]).scale(900).translate([WIDTH / 2, HEIGHT / 2]);
const countries = feature(world, world.objects.countries).features.map((country) => {
  const [[west, south], [east, north]] = geoBounds(country);
  return { country, west, south, east, north, wraps: west > east, code: ids[String(country.id ?? "").padStart(3, "0")] ?? "other" };
});

const paths = {};
const last = {};
for (let y = STEP / 2; y < HEIGHT; y += STEP) {
  for (let x = STEP / 2; x < WIDTH; x += STEP) {
    const point = projection.invert([x, y]);
    const [lon, lat] = point;
    const match = countries.find(
      (item) =>
        lat >= item.south && lat <= item.north && (item.wraps ? lon >= item.west || lon <= item.east : lon >= item.west && lon <= item.east) &&
        geoContains(item.country, point),
    );
    if (!match) continue;
    const { code } = match;
    paths[code] = (paths[code] ?? "") + (last[code] ? `m${x - last[code][0]} ${y - last[code][1]}h0` : `M${x} ${y}h0`);
    last[code] = [x, y];
  }
}

const labels = Object.fromEntries(
  Object.entries(places).map(([code, place]) => {
    const [x, y] = projection(place);
    return [code, [Math.round(x), Math.round(y)]];
  }),
);
writeFileSync(
  new URL("../src/data/coverage-map.json", import.meta.url),
  `${JSON.stringify({ width: WIDTH, height: HEIGHT, step: STEP, dots: paths, labels }, null, 1)}\n`,
);
console.log(Object.keys(paths).length, "countries,", JSON.stringify(paths).length, "bytes");
