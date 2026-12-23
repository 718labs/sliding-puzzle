import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const root = new URL("../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");

test("manifest is installable standalone with 192/512/maskable icons", () => {
  const m = JSON.parse(read("manifest.webmanifest"));
  assert.equal(m.display, "standalone");
  assert.equal(m.start_url, "."); assert.equal(m.scope, ".");
  const sizes = m.icons.map((i) => `${i.sizes}:${i.purpose}`);
  assert.ok(sizes.includes("192x192:any"));
  assert.ok(sizes.includes("512x512:any"));
  assert.ok(sizes.includes("512x512:maskable"));
  for (const i of m.icons) assert.ok(existsSync(new URL(i.src.replace("./", ""), root)), i.src);
});

test("index wires versioned assets, favicons, install instructions", () => {
  const html = read("index.html");
  assert.match(html, /app\.js\?v=20261223-sp01/);
  assert.match(html, /app\.css\?v=20261223-sp01/);
  assert.match(html, /favicon\.ico/);
  assert.match(html, /apple-touch-icon\.png/);
  assert.match(html, /Install on your phone/);
  assert.match(html, /Add to Home Screen/);
});

test("service worker precaches shell, cache tied to asset version", () => {
  const sw = read("sw.js");
  assert.match(sw, /sliding-puzzle-20261223-sp01/);
  assert.match(sw, /manifest\.webmanifest/);
  assert.match(sw, /icon-512\.png/);
});

test("unified pointer input incl swipe; hover gated to fine pointers", () => {
  const app = read("src/app.js"), css = read("src/styles/app.css");
  assert.match(app, /pointerdown/); assert.match(app, /pointerup/);
  assert.match(app, /swipe\(/);
  assert.doesNotMatch(app, /touchstart|mousedown/);
  assert.match(css, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.match(css, /overflow-x: hidden/);
  assert.match(css, /touch-action: none/);
});

test("binary icons exist at repo root", () => {
  for (const f of ["favicon.ico", "favicon-32.png", "apple-touch-icon.png",
                   "icon-192.png", "icon-512.png", "maskable-512.png"])
    assert.ok(existsSync(new URL(f, root)), f);
});
