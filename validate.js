"use strict";
/* Project self-check: JS syntax, referenced files, product images, JSON files.  Run: node validate.js */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const dir = __dirname;
let errors = 0;
const fail = msg => { errors++; console.error("  ✗ " + msg); };
const ok = msg => console.log("  ✓ " + msg);
const exists = f => fs.existsSync(path.join(dir, f));

// 1. JavaScript syntax
for (const f of fs.readdirSync(dir).filter(n => n.endsWith(".js"))) {
  try { new vm.Script(fs.readFileSync(path.join(dir, f), "utf8"), { filename: f }); ok(f + " parses"); } catch (e) { fail(f + ": " + e.message); }
}

// 2. JSON files
for (const f of fs.readdirSync(dir).filter(n => n.endsWith(".json") || n.endsWith(".webmanifest"))) {
  try { JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); ok(f + " is valid JSON"); } catch (e) { fail(f + ": " + e.message); }
}

// 3. Files referenced from index.html
const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
for (const m of html.matchAll(/(?:src|href)="([^"#:]+\.[a-z0-9]+)"/gi)) if (!exists(m[1])) fail("index.html references missing file " + m[1]);

// 4. Product images and unique ids
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(dir, "products.js"), "utf8") + "\nthis.P = PRODUCTS;", ctx);
const ids = new Set();
for (const p of ctx.P) {
  if (ids.has(p.id)) fail("duplicate product id " + p.id); ids.add(p.id);
  if (!exists(p.img)) fail(`${p.name}: image ${p.img} is missing`);
  if (p.sale && p.sale >= p.price) fail(`${p.name}: sale price must be below price`);
}
ok(`${ctx.P.length} products checked`);

// 5. Image names are case-exact (Vercel/Linux is case-sensitive)
const real = new Set(fs.readdirSync(dir));
for (const p of ctx.P) if (exists(p.img) && !real.has(p.img)) fail(`${p.img}: letter case differs from the file on disk`);

console.log(errors ? `\n${errors} problem(s) found.` : "\nAll checks passed.");
process.exit(errors ? 1 : 0);
