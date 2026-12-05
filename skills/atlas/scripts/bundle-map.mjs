import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const jsDir = resolve(here, "../assets/atlas/js");

const MODULES = [
  "./pages.js",
  "./frames.js",
  "./layout.js",
  "./route-grid.js",
  "./routes.js",
  "./map.js",
];

function transformModule(source) {
  const exported = [];
  let out = source.replace(
    /^import\s+\{([^}]+)\}\s+from\s+"(\.\/[^"]+)";\s*$/gm,
    (_, names, spec) => {
      const bindings = names
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => s.replace(/\s+as\s+/, ": "))
        .join(", ");
      return `const { ${bindings} } = __require(${JSON.stringify(spec)});`;
    },
  );
  out = out.replace(
    /^export\s+(async\s+function|function|const)\s+([A-Za-z_$][\w$]*)/gm,
    (_, kw, name) => {
      exported.push(name);
      return `${kw} ${name}`;
    },
  );
  out = out.replace(/^export\s+\{([^}]+)\};\s*$/gm, (_, names) => {
    for (const part of names.split(",")) {
      const name = part.trim();
      if (name) exported.push(name);
    }
    return "";
  });
  const tail = exported.map((name) => `  __exports.${name} = ${name};`).join("\n");
  return `${out}\n${tail}\n`;
}

export function buildAtlasMapBundle() {
  const entries = MODULES.map((spec) => {
    const file = resolve(jsDir, spec);
    const body = transformModule(readFileSync(file, "utf8"));
    return `  ${JSON.stringify(spec)}(__exports, __require) {\n${body}\n  }`;
  }).join(",\n");

  return `/* Bundled from assets/atlas/js/ (pages, frames, layout, route-grid, routes, map) for file:// use. */
(() => {
  const __modules = {
${entries}
  };
  const __cache = new Map();
  function __require(id) {
    if (__cache.has(id)) return __cache.get(id);
    const fn = __modules[id];
    if (!fn) throw new Error("Unknown module: " + id);
    const exports = {};
    __cache.set(id, exports);
    fn(exports, __require);
    return exports;
  }
  const { createMap, createFullscreen, mountMaps, parseMapScripts } = __require("./map.js");
  const { parsePage, positionLines, NODE_KINDS } = __require("./pages.js");
  globalThis.AtlasMap = {
    createMap,
    createFullscreen,
    mountMaps,
    parseMapScripts,
    parsePage,
    positionLines,
    NODE_KINDS,
  };
})();
`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = process.argv[2];
  if (!out) {
    console.error("Usage: node bundle-map.mjs <out-file>");
    process.exit(1);
  }
  writeFileSync(resolve(out), buildAtlasMapBundle(), "utf8");
  console.log(`Wrote ${out}`);
}
