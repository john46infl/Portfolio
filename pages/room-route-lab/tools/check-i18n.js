"use strict";

require("../i18n.js");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const en = globalThis.RoomRouteI18n.messages.en;
const zh = globalThis.RoomRouteI18n.messages.zh;
const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const keys = new Set();

const patterns = [
  /\bt\(\s*["']([^"']+)["']/g,
  /data-i18n="([^"]+)"/g,
  /data-i18n-html="([^"]+)"/g,
  /data-i18n-title="([^"]+)"/g,
  /data-i18n-aria-label="([^"]+)"/g,
];

for (const source of [app, html]) {
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(source))) keys.add(match[1]);
  }
}

// Keys constructed dynamically in app.js.
for (const type of ["double", "gallery", "square", "elbow", "tee", "zig", "horseshoe", "cross", "spine"]) {
  keys.add(`room.${type}.name`);
  keys.add(`room.${type}.glyph`);
}
for (const reason of [
  "missingData",
  "unknownType",
  "outOfBounds",
  "notOnPath",
  "endpoint",
  "overlap",
  "unknown",
  "resource",
  "nodeOutside",
  "endpointFixed",
  "nodeBlocked",
  "routeConflict",
  "dropInside",
  "roomDropInside",
  "cannotBuild",
  "routeReverted",
  "roomReverted",
  "space",
]) {
  keys.add(`reason.${reason}`);
}

const missing = [...keys].filter((key) => !(key in en) || !(key in zh)).sort();
console.log(`Used keys: ${keys.size}`);
if (missing.length) {
  console.error("Missing keys:");
  for (const key of missing) console.error(`- ${key}`);
  process.exitCode = 1;
} else {
  console.log("All keys present in both languages.");
}

const extra = Object.keys(en)
  .filter((key) => !(key in zh))
  .concat(Object.keys(zh).filter((key) => !(key in en)))
  .sort();
if (extra.length) {
  console.error("Keys missing in one dictionary:");
  for (const key of extra) console.error(`- ${key}`);
  process.exitCode = 1;
}
