"use strict";
/* ═════════ Accounts, admin dashboard and optional server sync ═════════
   Data lives in the browser (localStorage) so the site works with no server at all:
   double-click index.html, run `node local-server.js`, or deploy to Vercel.
   NOTE: browser-side login is a demo. Real security needs a server-side auth service. */

const KEYS = { users: "ms_users", session: "ms_session", overrides: "ms_overrides" };
const ADMIN_SEED = { email: "admin@metroshoes.pk", pass: "Admin@123" };
const EMAIL_RE = /^\S+@\S+\.\S+$/;

async function sha(text) {
  try {
    if (window.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ms:" + text));
      return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
    }
  } catch { /* fall through to the simple hash */ }
  return "f" + hash("ms:" + text).toString(16);
}

const Auth = {
  users: () => store.get(KEYS.users, []),
  save: list => store.set(KEYS.users, list),
  user() { const id = store.get(KEYS.session, null); return Auth.users().find(u => u.id === id) || null; },
  isAdmin() { const u = Auth.user(); return !!u && u.role === "admin"; },
  async seed() {
    const list = Auth.users();
    if (list.some(u => u.role === "admin")) return;
    list.push({ id: "u-admin", name: "Store Admin", email: ADMIN_SEED.email, role: "admin", pass: await sha(ADMIN_SEED.pass), created: new Date().toISOString() });
    Auth.save(list);
  },
  async signup(name, email, pass) {
    email = email.trim().toLowerCase();
    const list = Auth.users();
    if (list.some(u => u.email === email)) return "An account with that email already exists.";
    const u = { id: "u-" + Date.now().toString(36), name: name.trim(), email, role: "customer", pass: await sha(pass), created: new Date().toISOString() };
    list.push(u); Auth.save(list); store.set(KEYS.session, u.id);
    return "";
  },
  async login(email, pass) {
    email = email.trim().toLowerCase();
    const u = Auth.users().find(x => x.email === email);
    if (!u || u.pass !== await sha(pass)) return "Incorrect email or password.";
    store.set(KEYS.session, u.id);
    return "";
  },
  logout() { store.set(KEYS.session, null); }
};

/* Optional mirror of orders to local-server.js (/api/orders). Silently does nothing on static hosting. */
const Api = {
  ok: false,
  async probe() {
    try { const r = await fetch("api/health", { cache: "no-store" }); Api.ok = r.ok && (await r.json()).ok === true; } catch { Api.ok = false; }
    return Api.ok;
  },
  async post(path, body) {
    if (!Api.ok) return;
    try { await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); } catch { /* offline */ }
  }
};

/* Catalogue overrides edited from the admin panel (price, sale price, visibility). */
const PRODUCTS_ALL = PRODUCTS.map(p => ({ ...p }));
function applyCatalogue() {
  const ov = store.get(KEYS.overrides, {});
  PRODUCTS.length = 0;
  PRODUCTS_ALL.forEach(base => { const x = { ...base, ...(ov[base.id] || {}) }; if (!x.hidden) PRODUCTS.push(x); });
}
applyCatalogue();

Object.assign(icons, {
  dash: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20a7 7 0 0 1 14 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a7 7 0 0 1 4 6"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'
});

/* ───────── helpers for the new views ───────── */
const field = (id, label, type = "text", extra = "", err = "") =>
  `<div class="fld"><label for="${id}">${label}</label><input id="${id}" type="${type}" ${extra}><div class="err">${err}</div></div>`;
const flag = (id, bad) => { const f = $("#" + id).closest(".fld"); f.classList.toggle("bad", bad); return !bad; };
const when = iso => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const sumBy = (orders, cur) => orders.filter(o => o.cur === cur).reduce((a, o) => a + o.total, 0);

function authShell(title, lead, body) {
  return `<div class="wrap page"><div class="auth fade">
    <div class="auth-img"><img src="editorial.jpg" alt="Metro Shoes collection"><div><span class="caps gold">Metro Shoes</span><h2>Step into style.</h2><p>Track orders, save your details and check out faster.</p></div></div>
    <div class="panel auth-form"><div class="caps gold">${title.eyebrow}</div><h1>${title.h}</h1><p class="mute" style="margin:0 0 22px">${lead}</p>${body}</div></div></div>`;
}

/* ───────── Views ───────── */
Views.login = () => {
  if (Auth.user()) { location.hash = "#/account"; return ""; }
  return authShell({ eyebrow: "Welcome back", h: "Sign in" }, "Sign in to see your orders and check out faster.",
    `<form id="lgForm" novalidate>${field("lgE", "Email", "email", 'autocomplete="email"', "Enter a valid email")}${field("lgP", "Password", "password", 'autocomplete="current-password"', "Enter your password")}
    <div id="lgMsg"></div><button class="btn block" type="submit">Sign in</button></form>
    <p class="note" style="margin-top:16px">New to Metro Shoes? <a class="gold" href="#/signup"><b>Create an account</b></a></p>
    <p class="note" style="background:var(--soft);padding:10px 12px;border-radius:10px">Admin demo login: <b>${ADMIN_SEED.email}</b> / <b>${ADMIN_SEED.pass}</b></p>`);
};

Views.signup = () => {
  if (Auth.user()) { location.hash = "#/account"; return ""; }
  return authShell({ eyebrow: "Join us", h: "Create your account" }, "It takes less than a minute.",
    `<form id="suForm" novalidate>${field("suN", "Full name", "text", 'autocomplete="name"', "Enter your full name")}${field("suE", "Email", "email", 'autocomplete="email"', "Enter a valid email")}
    ${field("suP", "Password", "password", 'autocomplete="new-password"', "Use at least 8 characters with a letter and a number")}${field("suC", "Confirm password", "password", 'autocomplete="new-password"', "Passwords do not match")}
    <div id="suMsg"></div><button class="btn block" type="submit">Create account</button></form>
    <p class="note" style="margin-top:16px">Already registered? <a class="gold" href="#/login"><b>Sign in</b></a></p>`);
};

Views.account = () => {
  const u = Auth.user();
  if (!u) { location.hash = "#/login"; return ""; }
  const mine = S.orders.filter(o => o.uid === u.id || o.email.toLowerCase() === u.email);
  return `<div class="wrap page"><div class="caps gold">My account</div><h1>Hello, ${esc(u.name.split(" ")[0])}</h1>
    <div class="layout" style="margin-top:24px"><div><h3 style="font-size:24px;margin-bottom:12px">Your orders</h3>
      ${mine.length ? `<div class="panel">${mine.map(o => `<a class="rowitem" href="#/order/${o.id}"><div class="grow"><b>${o.id}</b><div class="mute" style="font-size:13px">${when(o.date)} · ${STAGES[o.stage]}</div></div><div class="price">${fmt(o.total, o.cur)}</div></a>`).join("")}</div>`
        : `<div class="panel empty" style="padding:48px 20px"><h2 style="font-size:24px">No orders yet</h2><p>When you place an order it will appear here.</p><a class="btn" href="#/shop">Start shopping</a></div>`}</div>
      <aside class="panel"><h3 style="font-size:24px;margin-bottom:10px">Profile</h3><p style="margin:0;line-height:1.8"><b>${esc(u.name)}</b><br><span class="mute">${esc(u.email)}</span><br><span class="mute">Member since ${when(u.created)}</span></p>
      <div class="cta" style="margin-top:20px">${u.role === "admin" ? '<a class="btn sm gold" href="#/admin">Open admin</a>' : ""}<button class="btn sm ghost" id="lgOut">Sign out</button></div></aside></div></div>`;
};

Views.admin = (tab = "overview") => {
  if (!Auth.isAdmin()) {
    return authShell({ eyebrow: "Staff only", h: "Admin sign in" }, "Sign in with an administrator account to continue.",
      `<form id="lgForm" novalidate>${field("lgE", "Email", "email", 'autocomplete="email"', "Enter a valid email")}${field("lgP", "Password", "password", 'autocomplete="current-password"', "Enter your password")}
      <div id="lgMsg"></div><button class="btn block" type="submit">Sign in</button></form>
      <p class="note" style="background:var(--soft);padding:10px 12px;border-radius:10px;margin-top:16px">Demo admin: <b>${ADMIN_SEED.email}</b> / <b>${ADMIN_SEED.pass}</b></p>`);
  }
  const tabs = [["overview", "dash", "Overview"], ["orders", "box", "Orders"], ["products", "bag", "Products"], ["customers", "users", "Customers"]];
  if (!tabs.some(t => t[0] === tab)) tab = "overview";
  const orders = S.orders, users = Auth.users();
  const panes = {
    overview: () => `<div class="stat-grid">${[["Orders", orders.length], ["Revenue (PKR)", fmt(sumBy(orders, "PKR"), "PKR")], ["Revenue (GBP)", fmt(sumBy(orders, "GBP"), "GBP")], ["Customers", users.filter(x => x.role === "customer").length], ["Live products", PRODUCTS.length + " / " + PRODUCTS_ALL.length], ["Awaiting action", orders.filter(o => o.stage < 4).length]]
      .map(([k, v]) => `<div class="panel stat"><span class="caps mute">${k}</span><b>${v}</b></div>`).join("")}</div>
      <h3 style="font-size:22px;margin:30px 0 12px">Latest orders</h3>${orderTable(orders.slice(0, 5), false)}
      <p class="note" style="margin-top:14px">Server sync: <b>${Api.ok ? "connected to local-server.js" : "browser storage only"}</b>. Orders and accounts are stored in this browser.</p>`,
    orders: () => `<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px"><h3 style="font-size:22px">All orders (${orders.length})</h3><button class="btn sm ghost" id="clearOrders">Clear all orders</button></div>${orderTable(orders, true)}`,
    products: () => `<h3 style="font-size:22px;margin-bottom:6px">Catalogue (${PRODUCTS_ALL.length})</h3><p class="note" style="margin:0 0 12px">Prices are in PKR. Changes save instantly and show across the store.</p>
      <div class="tw"><table><thead><tr><th>Product</th><th>Price</th><th>Sale</th><th>Visible</th></tr></thead><tbody>${PRODUCTS_ALL.map(b => {
        const x = { ...b, ...(store.get(KEYS.overrides, {})[b.id] || {}) };
        return `<tr><td><div style="display:flex;gap:12px;align-items:center"><img src="${b.img}" alt="" style="width:44px;height:44px;border-radius:8px;object-fit:cover"><div><b>${esc(b.name)}</b><div class="mute" style="font-size:12px">${b.cat} · ${b.sub}</div></div></div></td>
        <td><input class="mini" type="number" min="0" data-pid="${b.id}" data-k="price" value="${x.price}"></td><td><input class="mini" type="number" min="0" data-pid="${b.id}" data-k="sale" value="${x.sale || ""}" placeholder="—"></td>
        <td><input type="checkbox" style="width:auto" data-pid="${b.id}" data-k="hidden" ${x.hidden ? "" : "checked"}></td></tr>`; }).join("")}</tbody></table></div><button class="btn sm ghost" id="resetCat" style="margin-top:14px">Reset catalogue to defaults</button>`,
    customers: () => `<h3 style="font-size:22px;margin-bottom:12px">Accounts (${users.length})</h3><div class="tw"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th><th>Orders</th><th></th></tr></thead><tbody>${users.map(x =>
      `<tr><td>${esc(x.name)}</td><td>${esc(x.email)}</td><td><span class="chip ${x.role === "admin" ? "on" : ""}" style="padding:3px 12px;font-size:12px">${x.role}</span></td><td>${when(x.created)}</td><td>${orders.filter(o => o.uid === x.id || o.email.toLowerCase() === x.email).length}</td>
      <td>${x.role === "admin" ? "" : `<button class="link" data-deluser="${x.id}" style="margin:0">Delete</button>`}</td></tr>`).join("")}</tbody></table></div>`
  };
  return `<div class="wrap page"><div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap"><div><div class="caps gold">Admin</div><h1>Dashboard</h1></div><button class="btn sm ghost" id="lgOut">${ic("out")} Sign out</button></div>
    <div class="chips admin-tabs">${tabs.map(([k, i, l]) => `<a class="chip ${k === tab ? "on" : ""}" href="#/admin/${k}" style="display:inline-flex;gap:8px;align-items:center">${ic(i)}${l}</a>`).join("")}</div>${panes[tab]()}</div>`;
};

function orderTable(list, editable) {
  if (!list.length) return '<div class="panel empty" style="padding:40px 20px">No orders yet. Place one from the store to see it here.</div>';
  return `<div class="tw"><table><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Payment</th><th>Total</th><th>Status</th></tr></thead><tbody>${list.map(o =>
    `<tr><td><a class="gold" href="#/order/${o.id}"><b>${o.id}</b></a></td><td>${when(o.date)}</td><td>${esc(o.name)}<div class="mute" style="font-size:12px">${esc(o.email)}</div></td><td>${o.payment}</td><td>${fmt(o.total, o.cur)}</td>
    <td>${editable ? `<select class="mini" data-stage="${o.id}">${STAGES.map((s, i) => `<option value="${i}" ${i === o.stage ? "selected" : ""}>${s}</option>`).join("")}</select>` : STAGES[o.stage]}</td></tr>`).join("")}</tbody></table></div>`;
}

/* ───────── Behaviours ───────── */
function wireLogout() { const b = $("#lgOut"); if (b) b.onclick = () => { Auth.logout(); toast("Signed out"); location.hash = "#/"; renderUserIcon(); }; }
function wireLogin(next) {
  const f = $("#lgForm"); if (!f) return;
  f.onsubmit = async e => {
    e.preventDefault();
    const okE = flag("lgE", !EMAIL_RE.test($("#lgE").value.trim())), okP = flag("lgP", !$("#lgP").value);
    if (!okE || !okP) return;
    const err = await Auth.login($("#lgE").value, $("#lgP").value);
    if (err) { $("#lgMsg").innerHTML = `<div class="alert bad">${err}</div>`; return; }
    toast("Signed in"); renderUserIcon(); location.hash = next === "admin" && !Auth.isAdmin() ? "#/account" : next === "admin" ? "#/admin" : "#/account"; route();
  };
}
After.login = () => wireLogin("account");
After.signup = () => {
  const f = $("#suForm"); if (!f) return;
  f.addEventListener("input", e => e.target.closest(".fld")?.classList.remove("bad"));
  f.onsubmit = async e => {
    e.preventDefault();
    const p = $("#suP").value, ok = [flag("suN", $("#suN").value.trim().length < 2), flag("suE", !EMAIL_RE.test($("#suE").value.trim())), flag("suP", p.length < 8 || !/[a-z]/i.test(p) || !/\d/.test(p)), flag("suC", p !== $("#suC").value)].every(Boolean);
    if (!ok) return;
    const err = await Auth.signup($("#suN").value, $("#suE").value, p);
    if (err) { $("#suMsg").innerHTML = `<div class="alert bad">${err}</div>`; return; }
    toast("Welcome to Metro Shoes"); renderUserIcon(); location.hash = "#/account";
  };
};
After.account = wireLogout;
After.admin = tab => {
  wireLogin("admin"); wireLogout();
  $$("[data-stage]").forEach(s => s.onchange = () => { const o = S.orders.find(x => x.id === s.dataset.stage); if (o) { o.stage = +s.value; store.set("ms_orders", S.orders); toast(o.id + " → " + STAGES[o.stage]); } });
  const co = $("#clearOrders"); if (co) co.onclick = () => { if (!co.dataset.sure) { co.dataset.sure = "1"; co.textContent = "Click again to confirm"; return; } S.orders = []; store.set("ms_orders", []); toast("Orders cleared"); route(); };
  $$("[data-pid]").forEach(inp => inp.onchange = () => {
    const ov = store.get(KEYS.overrides, {}), id = inp.dataset.pid, k = inp.dataset.k, row = ov[id] = ov[id] || {};
    if (k === "hidden") row.hidden = !inp.checked; else { const n = Math.max(0, Math.round(+inp.value || 0)); row[k] = n || (k === "sale" ? null : PRODUCTS_ALL.find(p => p.id === id).price); inp.value = row[k] || ""; }
    store.set(KEYS.overrides, ov); applyCatalogue(); toast("Saved");
  });
  const rc = $("#resetCat"); if (rc) rc.onclick = () => { store.set(KEYS.overrides, {}); applyCatalogue(); toast("Catalogue reset"); route(); };
  $$("[data-deluser]").forEach(b => b.onclick = () => { Auth.save(Auth.users().filter(u => u.id !== b.dataset.deluser)); toast("Account deleted"); route(); });
};

function renderUserIcon() {
  const u = Auth.user(), b = $("#bUser"); if (!b) return;
  b.setAttribute("href", u ? "#/account" : "#/login"); b.setAttribute("aria-label", u ? "My account" : "Sign in");
  b.innerHTML = ic("user") + (u ? '<span class="badge dot"></span>' : "");
}
