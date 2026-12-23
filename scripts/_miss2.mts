import fs from "node:fs";
import { buildCatalog, lookup } from "@/i18n/translate";
const by = JSON.parse(fs.readFileSync("/tmp/missing-ru.json", "utf8")) as Record<string, string[]>;
const cat = buildCatalog("ru", JSON.parse(fs.readFileSync("src/i18n/catalogs/ru.json", "utf8")));
for (const f of process.argv.slice(2)) { const k = (by[f] ?? []).filter((x) => lookup(cat, x) === null); console.log(`## ${f} ${k.length}`); k.forEach((x) => console.log(x)); }
