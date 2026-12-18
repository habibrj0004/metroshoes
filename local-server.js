/**
 * Metro Shoes — tiny static web server (Node.js, zero dependencies).
 *
 * Run:   node server.js          (then open http://localhost:3000)
 * Port:  PORT=8080 node server.js
 *
 * Serves the files in this folder, adds security headers, protects against
 * path traversal, hides server/config files, shows 404.html for unknown pages and
 * exposes a small JSON API (/api/health, /api/products, /api/orders) backed by db.json.
 */
"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".xml": "application/xml; charset=utf-8",
};

// Files that must never be served to the browser.
const HIDDEN = new Set(["local-server.js", "package.json", "package-lock.json", "vercel.json", "readme.md", "store.js.map", "start-windows.bat", "start-mac-linux.sh", "db.json", "validate.js", "build-data.js", "schema.json", ".env", ".env.example", ".vercelignore"]);
const COMPRESSIBLE = new Set([".html", ".css", ".js", ".json", ".svg", ".txt"]);

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { ...SECURITY_HEADERS, ...headers });
  res.end(body);
}


/* ───────── JSON file database + API ───────── */
const DB_FILE = path.join(ROOT, "db.json");
const ADMIN_KEY = process.env.ADMIN_KEY || "";
function readDb() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, "utf8")); } catch { return { orders: [] }; }
}
function writeDb(db) {
  const tmp = DB_FILE + ".tmp";
  try { fs.writeFileSync(tmp, JSON.stringify(db, null, 2)); fs.renameSync(tmp, DB_FILE); return true; } catch { return false; }
}
function json(res, status, data) {
  send(res, status, JSON.stringify(data), { "Content-Type": MIME[".json"], "Cache-Control": "no-store" });
}
function readBody(req, limit = 100000) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", c => { size += c.length; if (size > limit) { reject(new Error("too large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}
async function handleApi(req, res, pathname) {
  if (pathname === "/api/health") return json(res, 200, { ok: true, name: "metro-shoes", time: new Date().toISOString() });
  if (pathname === "/api/products" && req.method === "GET") {
    try { return json(res, 200, JSON.parse(fs.readFileSync(path.join(ROOT, "products.json"), "utf8"))); }
    catch { return json(res, 500, { error: "products.json missing. Run: node build-data.js" }); }
  }
  if (pathname === "/api/orders") {
    if (req.method === "GET") {
      if (!ADMIN_KEY || req.headers["x-admin-key"] !== ADMIN_KEY) return json(res, 403, { error: "Forbidden" });
      return json(res, 200, readDb().orders || []);
    }
    if (req.method === "POST") {
      let order;
      try { order = JSON.parse(await readBody(req)); } catch { return json(res, 400, { error: "Invalid JSON" }); }
      if (!order || !/^MS-\d+$/.test(order.id || "") || !Array.isArray(order.lines)) return json(res, 422, { error: "Invalid order" });
      delete order.card; delete order.cvc;           // never keep card data
      const db = readDb(); db.orders = (db.orders || []).filter(o => o.id !== order.id); db.orders.unshift(order);
      return writeDb(db) ? json(res, 201, { ok: true, id: order.id }) : json(res, 500, { error: "Could not save" });
    }
  }
  return json(res, 404, { error: "Unknown endpoint" });
}

function notFound(req, res) {
  const page = path.join(ROOT, "404.html");
  fs.readFile(page, (err, data) => {
    if (err) return send(res, 404, "404 — Page not found", { "Content-Type": "text/plain; charset=utf-8" });
    send(res, 404, req.method === "HEAD" ? undefined : data, { "Content-Type": MIME[".html"], "Cache-Control": "no-store" });
  });
}

function serveFile(req, res, filePath, stat) {
  const ext = path.extname(filePath).toLowerCase();
  const type = MIME[ext] || "application/octet-stream";
  const headers = {
    "Content-Type": type,
    "Last-Modified": stat.mtime.toUTCString(),
    // HTML is always re-checked; images and icons can be cached for a day.
    "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=86400",
    Vary: "Accept-Encoding",
  };

  if (req.method === "HEAD") return send(res, 200, undefined, { ...headers, "Content-Length": stat.size });

  const wantsGzip = /\bgzip\b/.test(req.headers["accept-encoding"] || "");
  const stream = fs.createReadStream(filePath);
  stream.on("error", () => send(res, 500, "Server error", { "Content-Type": "text/plain; charset=utf-8" }));

  if (wantsGzip && COMPRESSIBLE.has(ext)) {
    res.writeHead(200, { ...SECURITY_HEADERS, ...headers, "Content-Encoding": "gzip" });
    stream.pipe(zlib.createGzip()).pipe(res);
  } else {
    res.writeHead(200, { ...SECURITY_HEADERS, ...headers, "Content-Length": stat.size });
    stream.pipe(res);
  }
}

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    return send(res, 400, "Bad request", { "Content-Type": "text/plain; charset=utf-8" });
  }

  if (pathname.startsWith("/api/")) return handleApi(req, res, pathname).catch(() => json(res, 500, { error: "Server error" }));

  if (req.method !== "GET" && req.method !== "HEAD") {
    return send(res, 405, "Method not allowed", { Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8" });
  }

  if (pathname.includes("\0")) return send(res, 400, "Bad request", { "Content-Type": "text/plain; charset=utf-8" });
  if (pathname.endsWith("/")) pathname += "index.html";

  const filePath = path.join(ROOT, path.normalize(pathname));
  const base = path.basename(filePath).toLowerCase();

  // Block path traversal, dotfiles and private project files.
  if (!filePath.startsWith(ROOT + path.sep) || base.startsWith(".") || HIDDEN.has(base)) return notFound(req, res);

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) return notFound(req, res);
    serveFile(req, res, filePath, stat);
  });
});

server.on("clientError", (_err, socket) => socket.end("HTTP/1.1 400 Bad Request\r\n\r\n"));

server.listen(PORT, HOST, () => {
  console.log("");
  console.log("  Metro Shoes is running");
  console.log(`  ➜  Local:   http://localhost:${PORT}`);
  console.log("  Press Ctrl+C to stop.");
  console.log("");
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") console.error(`Port ${PORT} is already in use. Try:  PORT=${PORT + 1} node server.js`);
  else console.error(err);
  process.exit(1);
});

// Graceful shutdown.
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => server.close(() => process.exit(0)));
