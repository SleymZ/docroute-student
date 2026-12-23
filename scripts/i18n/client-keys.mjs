// Writes src/i18n/client-keys.json: the texts the browser translates itself.
// Everything else is translated on the server, so the page does not carry
// the whole dictionary (half a megabyte in Russian).
// Usage: npm run i18n:client, after adding or changing a translation.
import fs from "node:fs";
import path from "node:path";

import { clientKeys } from "./lib.mjs";

const root = process.env.REPO_ROOT ?? process.cwd();
const catalog = JSON.parse(fs.readFileSync(path.join(root, "src/i18n/catalogs/ru.json"), "utf8"));
const keys = clientKeys(root, Object.keys(catalog));
fs.writeFileSync(path.join(root, "src/i18n/client-keys.json"), `${JSON.stringify(keys, null, 0).replaceAll('","', '",\n"')}\n`);
console.log(`${keys.length} of ${Object.keys(catalog).length} texts go to the browser`);
