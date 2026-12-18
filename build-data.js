"use strict";
/* Generates products.json (used by GET /api/products) from products.js.  Run: node build-data.js */
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "products.js"), "utf8");
const ctx = vm.createContext({});
vm.runInContext(source + "\nthis.__out = { CONFIG, PROMOS, PRODUCTS };", ctx);
const { CONFIG, PROMOS, PRODUCTS } = ctx.__out;
fs.writeFileSync(path.join(__dirname, "products.json"), JSON.stringify({ currency: "PKR", rate: CONFIG.rate, promos: PROMOS, products: PRODUCTS }, null, 2) + "\n");
console.log(`products.json written (${PRODUCTS.length} products)`);
