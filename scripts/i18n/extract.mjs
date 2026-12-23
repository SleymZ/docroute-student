// Collects every piece of English text the site can show.
// Usage: node scripts/i18n/extract.mjs [out.json]  → { key: [files] }
import fs from "node:fs";

import { extractKeys } from "./lib.mjs";

const result = extractKeys(process.env.REPO_ROOT ?? process.cwd());
const out = process.argv[2];
if (out) fs.writeFileSync(out, JSON.stringify(result, null, 1));
const words = Object.keys(result).reduce((sum, key) => sum + key.split(" ").length, 0);
console.log(`${Object.keys(result).length} keys, ${words} words`);
