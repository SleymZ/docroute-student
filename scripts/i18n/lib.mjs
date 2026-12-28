// Shared by the i18n scripts and tests: which English texts the site can
// show (extractKeys) and which of them the browser itself has to translate
// (clientKeys).
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const skipFiles = [/src\/data\/universities\.json$/, /src\/i18n\//, /\.test\.ts$/, /src\/app\/api\/(?!timetable-image)/, /src\/lib\/supabase\//];
// Properties whose values are names, identifiers or citations, not prose.
const skipProps = new Set([
  "id", "key", "href", "url", "src", "slug", "className", "class", "style", "type", "name", "rel", "target", "method",
  "role", "htmlFor", "autoComplete", "inputMode", "variant", "icon", "as", "lang", "dir", "fill", "stroke",
  "d", "viewBox", "xmlns", "publisher", "authority", "checkedAt", "code", "countryCode", "value", "university",
  "universityName", "faculty", "facultyName", "programName", "programmeName", "nativeName", "localName", "email",
  "website", "sourceIds", "sourceId", "group", "color", "tone", "status", "kind", "field", "level", "mode", "path",
  "image", "alt-src", "domain", "route", "query", "param", "format", "locale", "data-print-hide", "accept", "pattern",
  "transform", "points", "x", "y", "cx", "cy", "r", "width", "height", "strokeWidth", "strokeLinecap", "strokeLinejoin",
  "gradientUnits", "offset", "stopColor", "fillRule", "clipRule", "markerEnd", "preserveAspectRatio", "version",
  "city", "shortName", "abbreviation", "acronym", "titleNative", "originalTitle",
]);
const skipCalls = /^(require|import|getElementById|querySelector|querySelectorAll|from|eq|neq|select|order|in|is|ilike|like|rpc|single|maybeSingle|insert|update|upsert|delete|cookies|get|set|has|getItem|setItem|removeItem|addEventListener|removeEventListener|matchMedia|test|match|replace|split|startsWith|endsWith|includes|indexOf|join|padStart|toLocaleString|format|DateTimeFormat|NumberFormat|DisplayNames|fetch|redirect|URL|URLSearchParams|append|searchParams|createElement|setAttribute|getAttribute|removeAttribute|dispatchEvent|Event|CustomEvent|Error|TypeError|log|warn|error|info|debug|assert|parse|stringify|filter|map|find|some|every|sort|localeCompare|push|channel|on|storage|bucket|upload|download|remove|createSignedUrl|getPublicUrl|signInWithOAuth|signInWithPassword|signUp|resetPasswordForEmail|exchangeCodeForSession|exec|RegExp|notFound|permanentRedirect|revalidatePath|toUpperCase|toLowerCase|trim|slice|substring|at|charAt|normalize|encodeURIComponent|decodeURIComponent|Intl|header|headers|json|text|blob|setHeader|Response|NextResponse|rewrite|next|cache|Symbol|Number|Boolean|String|Date|keys|values|entries|freeze|create|assign|defineProperty|structuredClone|postMessage|open|close|write|scrollIntoView|focus|blur|click|submit|reset|preventDefault|startTransition|useState|useRef|useMemo|useCallback|useId|useEffect|useContext|createContext|localFont|Inter|Geist_Mono|Map|Set|WeakMap|sendBeacon|track|capture|identify)$/;

// Paths are compared with forward slashes, also on Windows.
const relative = (root, file) => path.relative(root, file).split(path.sep).join("/");

function files(dir) {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) out.push(...files(full));
    else if (/\.(ts|tsx)$/.test(name) && !name.endsWith(".d.ts")) out.push(full);
  }
  return out;
}

const norm = (text) => text.replace(/\s+/g, " ").trim();
function isProse(text) {
  const value = norm(text);
  if (!/[A-Za-z]{2}/.test(value)) return false;
  if (/^(https?:|mailto:|tel:|\/|@\/|\.\.?\/|#|data:)/.test(value)) return false;
  if (/^[a-z0-9_.:\-\/@#?=&%]+$/.test(value)) return false; // ids, paths, css
  if (/^[A-Z0-9_]+$/.test(value) && value.length <= 3) return false; // codes
  if (/^[\w-]+(\s[\w-]+)*$/.test(value) && /(^|\s)(flex|grid|px|rem|text-|bg-|min-h|h-full|antialiased)/.test(value)) return false;
  if (/^[\d\s.,:%+\-–€$£()]+$/.test(value)) return false;
  if (/^(var|translate|rotate|scale|matrix|rgba?|hsla?|light-dark|url|calc)\(/.test(value)) return false;
  if (/^[MLHVCSQTAZmlhvcsqtaz][\d\s.,MLHVCSQTAZmlhvcsqtaz-]+$/.test(value)) return false; // SVG paths
  if (/^[\w-]+:[\w-]+(\s[\w-]+:[\w-]+)*$/.test(value)) return false;
  return true;
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", ndash: "–", mdash: "—", hellip: "…", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", middot: "·", rarr: "→", larr: "←", times: "×", euro: "€", copy: "©", laquo: "«", raquo: "»" };
function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name) => {
    if (name[0] === "#") return String.fromCodePoint(name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : Number(name.slice(1)));
    return ENTITIES[name] ?? whole;
  });
}

function jsxTextValue(raw) {
  const text = decodeEntities(raw);
  // Same whitespace rules as the JSX compiler: lines are trimmed, a line
  // break between words becomes one space.
  const lines = text.split(/\r\n|\n|\r/);
  if (lines.length === 1) return text;
  return lines
    .map((line, index) => {
      let value = line.replace(/\t/g, " ");
      if (index !== 0) value = value.replace(/^\s+/, "");
      if (index !== lines.length - 1) value = value.replace(/\s+$/, "");
      return value;
    })
    .filter(Boolean)
    .join(" ");
}

let keys = new Map();
function add(text, file) {
  const key = norm(text);
  if (!isProse(key.replace(/\{\d+\}|<\d+\/>/g, " "))) return;
  if (!keys.has(key)) keys.set(key, new Set());
  keys.get(key).add(file);
}

function templateKey(node) {
  let text = node.head.text;
  node.templateSpans.forEach((span, index) => {
    text += `{${index}}${span.literal.text}`;
  });
  return text;
}

function stringOf(expr) {
  if (!expr) return null;
  if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) return expr.text;
  return null;
}

function childrenKey(children) {
  let text = "";
  let slot = 0;
  let element = 0;
  let pieces = [];
  for (const child of children) {
    if (ts.isJsxText(child)) {
      const value = jsxTextValue(child.text);
      if (/^\s*$/.test(child.text) && /\n/.test(child.text)) continue;
      text += value;
      pieces.push(value);
    } else if (ts.isJsxExpression(child)) {
      if (!child.expression) continue;
      const literal = stringOf(child.expression);
      if (literal !== null) {
        text += literal;
        pieces.push(literal);
      } else if (ts.isJsxElement(child.expression) || ts.isJsxSelfClosingElement(child.expression) || ts.isJsxFragment(child.expression)) {
        text += `<${element++}/>`;
      } else {
        text += `{${slot++}}`;
      }
    } else {
      text += `<${element++}/>`;
    }
  }
  return { text, pieces };
}

const CITATION_PROPS = new Set(["title", "label", "publisher", "authority", "url", "href", "id", "key", "checkedAt", "language", "country", "code", "official"]);
function isCitation(object) {
  if (!ts.isObjectLiteralExpression(object)) return false;
  const props = object.properties.filter((p) => p.name).map((p) => [p.name.getText(), p.initializer]);
  const link = props.find(([name]) => name === "url" || name === "href");
  if (!link) return false;
  if (link[1] && ts.isStringLiteral(link[1]) && link[1].text.startsWith("/")) return false;
  return props.some(([name]) => name === "publisher") || props.every(([name]) => CITATION_PROPS.has(name));
}

function visit(node, file) {
  if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isTypeNode(node) && !ts.isTypeLiteralNode(node)) return;
  if (ts.isLiteralTypeNode(node)) return;

  if (ts.isJsxElement(node) || ts.isJsxFragment(node)) {
    const tag = ts.isJsxElement(node) ? node.openingElement.tagName.getText() : "";
    if (!["script", "style", "code", "pre", "kbd", "samp"].includes(tag)) {
      const { text, pieces } = childrenKey(node.children);
      add(text, file);
      // The runtime joins text and variables into one string, so pieces
      // are looked up only next to inline elements, and only when the
      // whole sentence has no entry: keep the ones that read on their own.
      if (/<\d+\/>/.test(text)) {
        for (const piece of pieces) if (/^\s*[A-Z]/.test(piece) && norm(piece).split(" ").length >= 2) add(piece, file);
      }
    }
  }

  if (ts.isJsxAttribute(node)) {
    const name = node.name.getText();
    if (skipProps.has(name) || name.startsWith("on") || name.startsWith("data-")) return;
  }

  if (ts.isPropertyAssignment(node)) {
    const name = node.name.getText().replace(/^["']|["']$/g, "");
    if (skipProps.has(name)) return;
    // A citation object ({ title, url, publisher }) keeps its own words. A
    // link to our own page and an object that carries more than a citation
    // (a step of the timetable) are ours to translate.
    if (/^(title|publisher|label)$/.test(name) && isCitation(node.parent)) return;
  }

  if (ts.isCallExpression(node)) {
    const callee = node.expression.getText().split(".").pop();
    if (skipCalls.test(callee)) {
      // still visit arguments that are functions/objects (e.g. map(callback))
      for (const arg of node.arguments) if (!ts.isStringLiteral(arg) && !ts.isNoSubstitutionTemplateLiteral(arg) && !ts.isTemplateExpression(arg)) visit(arg, file);
      visit(node.expression, file);
      return;
    }
  }
  if (ts.isElementAccessExpression(node)) { visit(node.expression, file); return; }
  if (ts.isBinaryExpression(node) && /^(===|!==|==|!=)$/.test(node.operatorToken.getText())) return;
  if (ts.isCaseClause(node)) { node.statements.forEach((s) => visit(s, file)); return; }

  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    if (ts.isJsxAttribute(node.parent)) add(decodeEntities(node.text), file);
    else if (!ts.isPropertyAssignment(node.parent) || node.parent.initializer === node) add(node.text, file);
    return;
  }
  if (ts.isTemplateExpression(node)) {
    add(templateKey(node), file);
    node.templateSpans.forEach((span) => visit(span.expression, file));
    return;
  }
  ts.forEachChild(node, (child) => visit(child, file));
}

/** { key: [files] }: every piece of English text the site can show, in the
 *  form the JSX runtime looks it up (src/i18n/translate.ts): whitespace
 *  collapsed, variables as {0}, {1}…, inline elements as <0/>, <1/>… */
export function extractKeys(root) {
  keys = new Map();
  const sourceFiles = files(path.join(root, "src")).filter((file) => !skipFiles.some((re) => re.test(relative(root, file))));
  for (const file of sourceFiles) {
    const text = fs.readFileSync(file, "utf8");
    if (/^["']use server["']/.test(text)) continue;
    visit(parse(file, text), relative(root, file));
  }
  return Object.fromEntries([...keys.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([key, set]) => [key, [...set].sort()]));
}

function parse(file, text) {
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
}

// ---------------------------------------------------------------- the browser

/** Pages below these folders get every translation (their layout wraps them
 *  in <FullDictionary>): they build routes in the browser. */
export const FULL_DICTIONARY_SEGMENTS = ["src/app/route/", "src/app/explore/universities/", "src/app/countries/[code]/"];

/** Server files whose texts are handed to client components as data. */
const HANDED_TO_BROWSER = ["src/lib/top-universities.ts", "src/data/top-computer-science.ts"];

function moduleGraph(root) {
  const src = path.join(root, "src");
  const find = (from, spec) => {
    const base = spec.startsWith("@/") ? path.join(src, spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
    if (!base) return null;
    return [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`, `${base}/index.tsx`].find(
      (file) => fs.existsSync(file) && fs.statSync(file).isFile(),
    ) ?? null;
  };
  const graph = new Map();
  for (const file of files(src)) {
    const text = fs.readFileSync(file, "utf8");
    const imports = [];
    const walk = (node) => {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && !node.isTypeOnly && !node.importClause?.isTypeOnly) {
        const named = node.importClause?.namedBindings;
        const typesOnly = named && ts.isNamedImports(named) && named.elements.length > 0 && !node.importClause.name && named.elements.every((item) => item.isTypeOnly);
        const target = typesOnly ? null : find(file, node.moduleSpecifier.text);
        if (target) imports.push(target);
      }
      if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteral(node.arguments[0])) {
        const target = find(file, node.arguments[0].text);
        if (target) imports.push(target);
      }
      ts.forEachChild(node, walk);
    };
    walk(parse(file, text));
    const directive = /^(?:\s*(?:\/\*[\s\S]*?\*\/|\/\/.*))*\s*["']use (client|server)["']/.exec(text)?.[1] ?? null;
    graph.set(file, { imports, directive });
  }
  return graph;
}

/** The files that run in the browser on a page that has only the short
 *  dictionary: client components of its server tree and what they import. */
export function browserFiles(root) {
  const graph = moduleGraph(root);
  const entries = new Set();
  const seen = new Set();
  const server = (file) => {
    const node = graph.get(file);
    if (!node || seen.has(file)) return;
    seen.add(file);
    if (node.directive === "client") entries.add(file);
    else node.imports.forEach(server);
  };
  for (const file of graph.keys()) {
    const name = relative(root, file);
    if (!/(^|\/)(page|layout|not-found|error)\.tsx$/.test(name)) continue;
    if (!FULL_DICTIONARY_SEGMENTS.some((segment) => name.startsWith(segment))) server(file);
  }
  const reached = new Set();
  const browser = (file) => {
    const node = graph.get(file);
    if (!node || reached.has(file) || node.directive === "server") return;
    reached.add(file);
    node.imports.forEach(browser);
  };
  entries.forEach(browser);
  return [...new Set([...reached].map((file) => relative(root, file)).concat(HANDED_TO_BROWSER))].sort();
}

/** The catalog keys the browser needs on such a page. */
export function clientKeys(root, catalogKeys) {
  const extracted = extractKeys(root);
  const wanted = browserFiles(root);
  const inBrowser = new Set(wanted);
  const source = norm(wanted.map((file) => fs.readFileSync(path.join(root, file), "utf8")).join("\n"));
  return catalogKeys
    .filter((key) => {
      if (extracted[key]) return extracted[key].some((file) => inBrowser.has(file));
      // Country names and single words are not extracted: look for the text.
      const longest = key.split(/\{\d+\}|<\d+\/>/).map((part) => part.trim()).sort((a, b) => b.length - a.length)[0];
      return longest.length > 1 && source.includes(longest);
    })
    .sort();
}
