"use strict";
/* ═════════ Helpers ═════════ */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } } };
const S = { cur: store.get("ms_cur", "PKR"), cart: store.get("ms_cart", []), orders: store.get("ms_orders", []), theme: store.get("ms_theme", "light"), promo: store.get("ms_promo", ""), pay: "CARD" };
const byId = id => PRODUCTS.find(p => p.id === id);
const eff = p => p.sale || p.price;
const conv = pkr => S.cur === "GBP" ? Math.round(pkr / CONFIG.rate * 100) / 100 : pkr;
const fmt = (n, cur = S.cur) => cur === "GBP" ? "£" + Number(n).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "Rs " + Math.round(n).toLocaleString("en-PK");
const money = pkr => fmt(conv(pkr));
const stars = r => `<div class="stars" aria-label="${r} out of 5">${"★".repeat(Math.round(r))}<i>${"★".repeat(5 - Math.round(r))}</i></div>`;
const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const stock = (p, ci, size) => { const n = hash(p.id + ci + size) % 13; return n < 1 ? 0 : n; };
const icons = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>', moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>', bag: '<path d="M6 7h12l1 13H5z"/><path d="M9 7a3 3 0 0 1 6 0"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  truck: '<path d="M3 6h11v10H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>', refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>', spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>', check: '<path d="m5 12 5 5L20 7"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>', bank: '<path d="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18"/>', cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', chev: '<path d="m6 9 6 6 6-6"/>', phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${icons[n]}</svg>`;
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("show"); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove("show"), 2300); }
const saveCart = () => { store.set("ms_cart", S.cart); updateBadge(); };
const cartCount = () => S.cart.reduce((a, i) => a + i.qty, 0);
function updateBadge() { const n = cartCount(); $("#bCart").innerHTML = ic("bag") + (n ? `<span class="badge">${n}</span>` : ""); }

/* ═════════ Pricing (mirrors the delivery, VAT and promo rules) ═════════ */
function price(lines, cur, payment, promoCode) {
  const unit = p => cur === "GBP" ? Math.round(eff(p) / CONFIG.rate * 100) / 100 : eff(p);
  const goodsPkr = lines.reduce((a, l) => a + eff(byId(l.id)) * l.qty, 0);
  const goods = lines.reduce((a, l) => a + unit(byId(l.id)) * l.qty, 0);
  const pr = PROMOS[(promoCode || "").toUpperCase()];
  let discount = 0, promoOk = false;
  if (pr && goodsPkr >= pr.min) { promoOk = true; discount = pr.pct ? goods * pr.pct / 100 : (cur === "GBP" ? pr.off / CONFIG.rate : pr.off); }
  discount = Math.round(discount * 100) / 100;
  const after = goods - discount;
  const delivery = !lines.length ? 0 : cur === "GBP" ? (after >= 75 ? 0 : 4.99) : (after >= 10000 ? 0 : after >= 5000 ? 150 : 250);
  const cod = payment === "COD" && cur === "PKR" && lines.length ? CONFIG.codFee : 0;
  const total = Math.round((after + delivery + cod) * 100) / 100;
  const tax = Math.round(total * CONFIG.vat[cur] / (1 + CONFIG.vat[cur]) * 100) / 100;
  return { goods, discount, delivery, cod, total, tax, promoOk, limit: payment === "COD" && cur === "PKR" && total > CONFIG.codMax ? `Cash on delivery is available up to ${fmt(CONFIG.codMax, "PKR")}.` : "" };
}

/* ═════════ Reusable view pieces ═════════ */
function card(p) {
  return `<a class="card fade" href="#/product/${p.id}"><div class="im"><img src="${p.img}" alt="${esc(p.name)}" loading="lazy">${p.sale ? '<span class="tag">SALE</span>' : ""}</div>
  <div class="meta"><div><div class="cat">${p.sub}</div><h3>${esc(p.name)}</h3></div><div class="price">${p.sale ? `<s>${money(p.price)}</s>` : ""}${money(eff(p))}</div></div>${stars(p.rating)}</a>`;
}
function bankPanel(cur, ref, amount) {
  const b = BANK[cur], rows = [...b.rows, ...(amount ? [["Amount", amount]] : []), ["Payment reference", ref || "Your order number"]];
  return `<div class="panel bank"><div style="display:flex;gap:10px;align-items:center;margin-bottom:6px;font-weight:600">${ic("bank")} ${b.title}</div><dl>
    ${rows.map(([k, v]) => `<div class="kv"><dt>${k}</dt><dd>${esc(v)} ${k === "Bank" ? "" : `<button class="cp" data-copy="${esc(v)}" aria-label="Copy ${esc(k)}">${ic("copy")}</button>`}</dd></div>`).join("")}</dl>
    <p class="note" style="margin:14px 0 0">${b.note} Orders are held for 48 hours while we wait for the transfer.</p>
    <p class="note" style="background:var(--soft);padding:9px 12px;border-radius:10px;margin:10px 0 0">Demo store: these are sample account details — do not send real money.</p></div>`;
}
function summary(lines, p, cur) {
  return lines.map(l => { const pr = byId(l.id); return `<div class="r"><span>${esc(pr.name)} <small class="mute">${l.colour}${l.size && l.size !== "One size" ? " · " + l.size : ""} ×${l.qty}</small></span><span>${fmt((cur === "GBP" ? Math.round(eff(pr) / CONFIG.rate * 100) / 100 : eff(pr)) * l.qty, cur)}</span></div>`; }).join("") +
    `<div class="r"><span class="mute">Goods</span><span>${fmt(p.goods, cur)}</span></div>${p.discount ? `<div class="r gold"><span>Discount</span><span>−${fmt(p.discount, cur)}</span></div>` : ""}
     <div class="r"><span class="mute">Delivery</span><span>${p.delivery ? fmt(p.delivery, cur) : "Free"}</span></div>${p.cod ? `<div class="r"><span class="mute">COD fee</span><span>${fmt(p.cod, cur)}</span></div>` : ""}
     <div class="r t"><span>Total</span><span>${fmt(p.total, cur)}</span></div><p class="note" style="text-align:right;margin:2px 0 0">Includes ${fmt(p.tax, cur)} VAT</p>`;
}

/* ═════════ Pages ═════════ */
const Views = {
  home() {
    const feat = PRODUCTS.filter(p => p.featured).slice(0, 8), best = [...PRODUCTS].sort((a, b) => b.rating - a.rating).slice(0, 4), sale = PRODUCTS.filter(p => p.sale).slice(0, 4);
    const count = c => PRODUCTS.filter(p => p.cat === c).length;
    return `<section class="hero"><div class="wrap"><div class="fade">
        <div class="caps gold" style="display:flex;gap:8px;align-items:center">${ic("spark")} The new season edit</div>
        <h1>Every step deserves a little more <em>style.</em></h1>
        <p class="lead">Thoughtfully selected footwear, handbags and finishing touches — made for the high street, delivered to Pakistan and the UK.</p>
        <div class="cta"><a class="btn" href="#/shop">Shop the collection ${ic("arrow")}</a><a class="btn ghost" href="#/shop/Shoes">Shop shoes</a></div>
        <div class="stats"><div><span class="caps mute">Styles</span><b>${PRODUCTS.length}+</b></div><div><span class="caps mute">Delivery</span><b>48h</b></div><div><span class="caps mute">Returns</span><b>14 days</b></div></div></div>
      <div class="heroimg fade"><img src="hero.jpg" alt="Shopper carrying Metro Shoes bags"><div class="float"><div><span class="caps mute">Featured</span><b>${esc(PRODUCTS[0].name)}</b></div><span class="serif" style="font-size:18px">${money(eff(PRODUCTS[0]))}</span></div></div></div></section>
    <div class="strip"><div class="wrap">
      <div class="perk">${ic("truck")}<div><b>Free delivery</b><span>On orders over Rs 10,000 in Pakistan</span></div></div>
      <div class="perk">${ic("refresh")}<div><b>14-day returns</b><span>Unworn items, original packaging</span></div></div>
      <div class="perk">${ic("shield")}<div><b>Secure checkout</b><span>Card, Metro Bank transfer and COD</span></div></div>
      <div class="perk">${ic("spark")}<div><b>Live stock</b><span>Per size and colour, updated instantly</span></div></div></div></div>
    <section class="blk"><div class="wrap"><div class="sech"><div><div class="caps gold">Shop by type</div><h2>Find your next favourite</h2></div><a class="more" href="#/shop">View all →</a></div>
      <div class="tiles">
        <a class="tile" href="#/shop/Shoes"><img src="heel.jpg" alt="Shoes"><div><span class="caps">${count("Shoes")} styles</span><h3>Shoes</h3><p>Heels, flats, sandals &amp; sneakers</p></div></a>
        <a class="tile" href="#/shop/Handbags"><img src="tote.jpg" alt="Handbags"><div><span class="caps">${count("Handbags")} styles</span><h3>Handbags</h3><p>Totes, clutches &amp; crossbody</p></div></a>
        <a class="tile" href="#/shop/Accessories"><img src="classic-leather-belt.jpg" alt="Accessories"><div><span class="caps">${count("Accessories")} styles</span><h3>Accessories</h3><p>Belts, scarves, wallets &amp; more</p></div></a></div></div></section>
    <section class="blk"><div class="wrap"><div class="sech"><div><div class="caps gold">The edit</div><h2>Featured this season</h2></div><a class="more" href="#/shop">View all →</a></div><div class="grid">${feat.map(card).join("")}</div></div></section>
    <section class="blk"><div class="wrap"><div class="promise"><div><span class="caps gold">The Metro promise</span><h2>Quiet luxury, honest prices.</h2><p>Every pair is cut from full-grain leather and finished by hand. We keep the range small, the quality high and the prices fair.</p><a class="btn gold" href="#/about">Our story ${ic("arrow")}</a></div><img src="editorial.jpg" alt="Boutique rail of clothing"></div></div></section>
    <section class="blk"><div class="wrap two"><div><div class="caps gold">Best sellers</div><h2 style="margin:8px 0 14px;font-size:clamp(28px,4vw,40px)">Loved by our customers</h2>
      ${best.map(p => `<a class="rowitem" href="#/product/${p.id}"><img src="${p.img}" alt=""><div class="grow"><div class="caps mute" style="font-size:10px">${p.sub}</div><h4>${esc(p.name)}</h4>${stars(p.rating)}</div><div class="price">${money(eff(p))}</div></a>`).join("")}</div>
      <div class="panel"><div class="caps gold">On sale</div><h3 style="font-size:26px;margin:8px 0 12px">Last-chance prices</h3>
      ${sale.map(p => `<a class="sale-line" href="#/product/${p.id}"><img src="${p.img}" alt=""><div><b>${esc(p.name)}</b><small><s>${money(p.price)}</s>${money(p.sale)}</small></div></a>`).join("")}</div></div></section>`;
  },
  shop(cat) {
    cat = ["Shoes", "Handbags", "Accessories"].includes(cat) ? cat : "All"; const f = Views.shop.f = Views.shop.f && Views.shop.f.cat === cat ? Views.shop.f : { cat, sub: "All", q: "", sort: "featured" };
    const subs = ["All", ...new Set(PRODUCTS.filter(p => cat === "All" || p.cat === cat).map(p => p.sub))];
    return `<div class="wrap page"><div class="caps gold">Collection</div><h1>${cat === "All" ? "All products" : cat}</h1><p class="mute" id="shopCount"></p>
      <div class="chips">${["All", "Shoes", "Handbags", "Accessories"].map(c => `<a class="chip ${c === cat ? "on" : ""}" href="#/shop${c === "All" ? "" : "/" + c}">${c}</a>`).join("")}</div>
      <div class="chips" style="margin-top:-6px">${subs.map(s => `<button class="chip ${s === f.sub ? "on" : ""}" data-sub="${s}">${s}</button>`).join("")}</div>
      <div class="bar"><input id="sq" placeholder="Search this collection…" value="${esc(f.q)}"><select id="ss"><option value="featured">Featured</option><option value="low" ${f.sort === "low" ? "selected" : ""}>Price: low to high</option><option value="high" ${f.sort === "high" ? "selected" : ""}>Price: high to low</option><option value="rating" ${f.sort === "rating" ? "selected" : ""}>Top rated</option></select></div>
      <div class="grid" id="shopGrid"></div></div>`;
  },
  product(id) {
    const p = byId(id); if (!p) return Views.notfound();
    const st = Views.product.st = { id, ci: 0, size: p.sizes.length === 1 ? p.sizes[0] : null, qty: 1 }; const rel = PRODUCTS.filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 4);
    return `<div class="wrap page"><a class="mute" href="#/shop/${p.cat}" style="font-size:13px">← Back to ${p.cat}</a><div class="pdp" style="margin-top:22px"><div class="big"><img src="${p.img}" alt="${esc(p.name)}"></div><div id="pdpInfo"></div></div>
      <div class="sech" style="margin-top:80px"><h2>You may also like</h2></div><div class="grid">${rel.map(card).join("")}</div></div>`;
  },
  cart() {
    if (!S.cart.length) return `<div class="wrap empty"><h2>Your bag is empty</h2><p>Browse the collection and add something you love.</p><a class="btn" href="#/shop">Start shopping</a></div>`;
    const pr = price(S.cart, S.cur, "CARD", S.promo);
    return `<div class="wrap page"><h1>Your bag</h1><div class="layout" style="margin-top:24px"><div>${S.cart.map((l, i) => { const p = byId(l.id); return `<div class="line"><img src="${p.img}" alt=""><div><h4>${esc(p.name)}</h4><div class="mute" style="font-size:13px">${l.colour}${l.size !== "One size" ? " · EU " + l.size : ""}</div>
        <div class="qty" style="margin-top:10px"><button data-q="${i}" data-d="-1" aria-label="Less">−</button><span>${l.qty}</span><button data-q="${i}" data-d="1" aria-label="More">+</button></div><br><button class="link" data-rm="${i}">Remove</button></div><div class="price">${money(eff(p) * l.qty)}</div></div>`; }).join("")}</div>
      <aside class="panel sticky sum"><h3 style="font-size:24px;margin-bottom:8px">Order summary</h3>
        <div class="promo"><input id="promo" placeholder="Promo code" value="${esc(S.promo)}"><button class="btn sm ghost" id="applyPromo">Apply</button></div>
        ${S.promo && !pr.promoOk ? `<p class="note" style="color:var(--danger)">Code ${esc(S.promo)} is invalid or needs a higher spend.</p>` : ""}${pr.promoOk ? `<p class="note gold">Code ${esc(S.promo.toUpperCase())} applied.</p>` : ""}
        <div class="r"><span class="mute">Goods</span><span>${fmt(pr.goods)}</span></div>${pr.discount ? `<div class="r gold"><span>Discount</span><span>−${fmt(pr.discount)}</span></div>` : ""}<div class="r"><span class="mute">Delivery</span><span>${pr.delivery ? fmt(pr.delivery) : "Free"}</span></div>
        <div class="r t"><span>Total</span><span>${fmt(pr.total)}</span></div><p class="note">Try WELCOME10, FLAT500 or PLUM15.</p><a class="btn gold block" href="#/checkout" style="margin-top:14px">Checkout</a></aside></div></div>`;
  },
  checkout() {
    if (!S.cart.length) return Views.cart();
    return `<div class="wrap page"><a class="mute" href="#/cart" style="font-size:13px">← Back to bag</a><h1>Checkout</h1><div class="layout" style="margin-top:22px"><form id="coForm" novalidate>
      <div class="panel"><div class="lbl" style="margin-top:0">Deliver to</div><div class="seg"><button type="button" class="opt-card ${S.cur === "PKR" ? "on" : ""}" data-cur="PKR"><div><b>Pakistan</b><small>Prices in PKR · COD &amp; bank available</small></div></button><button type="button" class="opt-card ${S.cur === "GBP" ? "on" : ""}" data-cur="GBP"><div><b>United Kingdom</b><small>Prices in GBP · card &amp; Metro Bank</small></div></button></div>
        <div class="f2"><div class="fld"><label for="fn">Full name</label><input id="fn" autocomplete="name"><div class="err">Enter your full name</div></div><div class="fld"><label for="fm">Mobile</label><input id="fm" autocomplete="tel" placeholder="${S.cur === "GBP" ? "07700 900123" : "0300 1234567"}"><div class="err">Enter a valid ${S.cur === "GBP" ? "UK" : "Pakistani"} mobile number</div></div></div>
        <div class="fld"><label for="fe">Email</label><input id="fe" type="email" autocomplete="email"><div class="err">Enter a valid email address</div></div>
        <div class="fld"><label for="fa">Street address</label><input id="fa" autocomplete="street-address"><div class="err">Enter your delivery address</div></div></div>
      <div class="panel" style="margin-top:20px"><div class="lbl" style="margin-top:0">Payment</div><div class="pm" id="pm"></div><div id="payBody"></div></div></form>
      <aside class="panel sticky sum" id="coSum"></aside></div></div>`;
  },
  order(id) {
    const o = S.orders.find(x => x.id === id); if (!o) return `<div class="wrap empty"><h2>Order not found</h2><p>Orders are stored on the device that placed them. Use Track order with your order number and email.</p><a class="btn" href="#/track">Track an order</a></div>`;
    const idx = o.stage;
    return `<div class="wrap page" style="max-width:860px"><div class="panel" style="padding:36px"><div style="display:flex;gap:14px;align-items:flex-start"><span class="gold" style="margin-top:6px">${ic("check")}</span><div><div class="caps gold">Order confirmed</div><h1 style="margin:6px 0">Thank you, ${esc(o.name.split(" ")[0])}!</h1><p class="mute" style="margin:0">Order <b class="serif" style="color:var(--ink)">${o.id}</b> was placed on ${new Date(o.date).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}.</p></div></div>
      <div class="steps">${STAGES.map((s, i) => `<div class="step ${i <= idx ? "d" : ""}">${s}</div>`).join("")}</div><p style="margin:0">Current status: <b>${STAGES[idx]}</b> ${idx < STAGES.length - 1 ? `<button class="link" style="color:var(--mute);margin:0 0 0 10px" data-advance="${o.id}">Demo: advance status</button>` : ""}</p>
      <div class="cols2" style="margin-top:28px"><div><div class="caps mute">Deliver to</div><p style="margin:8px 0 0"><b>${esc(o.name)}</b><br>${esc(o.address)}<br>${esc(o.mobile)} · ${esc(o.email)}</p></div><div><div class="caps mute">Payment</div><p style="margin:8px 0 0"><b>${o.payment === "CARD" ? `Card ${o.brand} •••• ${o.last4}` : o.payment === "COD" ? "Cash on delivery" : "Bank transfer"}</b>${o.promo ? `<br><span class="mute">Promo ${esc(o.promo)} applied</span>` : ""}</p></div></div>
      <div class="sum" style="margin-top:28px"><div class="caps mute" style="margin-bottom:6px">Items</div>${o.lines.map(l => `<div class="r"><span>${esc(l.name)} <small class="mute">${l.colour}${l.size !== "One size" ? " · " + l.size : ""} ×${l.qty}</small></span><span>${fmt(l.unit * l.qty, o.cur)}</span></div>`).join("")}
        <div class="r"><span class="mute">Goods</span><span>${fmt(o.goods, o.cur)}</span></div>${o.discount ? `<div class="r gold"><span>Discount</span><span>−${fmt(o.discount, o.cur)}</span></div>` : ""}<div class="r"><span class="mute">Delivery</span><span>${o.delivery ? fmt(o.delivery, o.cur) : "Free"}</span></div>${o.cod ? `<div class="r"><span class="mute">COD fee</span><span>${fmt(o.cod, o.cur)}</span></div>` : ""}<div class="r t"><span>Total</span><span>${fmt(o.total, o.cur)}</span></div><p class="note" style="text-align:right">Includes ${fmt(o.tax, o.cur)} VAT</p></div>
      ${o.payment === "BANK" ? `<div style="margin-top:26px"><div class="caps mute" style="margin-bottom:10px">Complete your bank transfer</div>${bankPanel(o.cur, o.id, fmt(o.total, o.cur))}</div>` : ""}
      <div class="cta" style="margin-top:30px;padding-top:24px;border-top:1px solid var(--line)"><a class="btn" href="#/shop">Continue shopping</a><button class="btn ghost" onclick="window.print()">Print receipt</button><a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent("Hi Metro Shoes, my order " + o.id)}">Message us</a></div></div></div>`;
  },
  track() {
    return `<div class="wrap page" style="max-width:760px"><div class="caps gold">Help</div><h1>Track your order</h1><p class="mute">Enter your order number and the email used at checkout.</p>
      <form id="trForm" class="panel" style="margin-top:20px"><div class="f2"><div class="fld"><label for="tn">Order number</label><input id="tn" placeholder="MS-1001"></div><div class="fld"><label for="te">Email</label><input id="te" type="email" placeholder="you@example.com"></div></div><div id="trMsg"></div><button class="btn">Track order</button></form>
      ${S.orders.length ? `<h3 style="margin:34px 0 10px;font-size:24px">Orders on this device</h3><div class="panel">${S.orders.map(o => `<a class="rowitem" href="#/order/${o.id}"><div class="grow"><b>${o.id}</b><div class="mute" style="font-size:13px">${new Date(o.date).toLocaleDateString("en-GB")} · ${STAGES[o.stage]}</div></div><div class="price">${fmt(o.total, o.cur)}</div></a>`).join("")}</div>` : ""}</div>`;
  },
  payments() {
    return `<div class="wrap page"><div class="caps gold">Payments</div><h1>Payment methods &amp; bank details</h1><p class="mute" style="max-width:640px">Choose how you would like to pay at checkout. Prices include VAT (18% Pakistan, 20% UK). Card payments run in sandbox mode in this demo store.</p>
      <div class="cols3" style="margin-top:30px">${[["card", "Debit / credit card", "Pakistan &amp; United Kingdom", "Visa, Mastercard, American Express and UnionPay. Your card is checked instantly at checkout."], ["bank", "Bank transfer", "PKR &amp; GBP", "Pay from your banking app using the account details below. We hold your order for 48 hours."], ["cash", "Cash on delivery", "Pakistan only", "Pay the courier on arrival, up to Rs 50,000. A flat Rs 100 handling fee applies."]].map(([i, t, w, d]) => `<div class="panel"><span class="gold">${ic(i)}</span><h3 style="font-size:22px;margin:14px 0 4px">${t}</h3><div class="caps mute" style="font-size:10.5px">${w}</div><p class="mute" style="font-size:14px;line-height:1.7">${d}</p></div>`).join("")}</div>
      <h2 style="margin:56px 0 8px;font-size:34px">Bank transfer details</h2><p class="mute">Always use your order number (for example MS-1001) as the payment reference.</p><div class="cols2" style="margin-top:20px">${bankPanel("GBP")}${bankPanel("PKR")}</div>
      <h2 style="margin:56px 0 12px;font-size:34px">Card details</h2><div class="cta" style="margin-bottom:16px">${["Visa", "Mastercard", "American Express", "UnionPay"].map(b => `<span class="chip">${b}</span>`).join("")}</div>
      <p class="mute" style="max-width:700px;line-height:1.7">Enter the card number, the name on the card, the expiry date (MM/YY) and the 3 or 4 digit security code. We never store a full card number or CVC — only the brand and last four digits.</p>
      <h3 style="margin:28px 0 10px;font-size:22px">Sandbox test cards</h3><div class="tw"><table><thead><tr><th>Card number</th><th>Brand</th><th>Result</th></tr></thead><tbody>${TEST_CARDS.map(([n, b, r]) => `<tr><td style="font-family:ui-monospace,Consolas,monospace">${n}</td><td>${b}</td><td style="color:var(--${r === "Approved" ? "ok" : "danger"})">${r}</td></tr>`).join("")}</tbody></table></div>
      <p class="note" style="margin-top:10px">Use any future expiry date and any 3-digit CVC (4 digits for American Express).</p></div>`;
  },
  faq() {
    const q = [["How long does delivery take?", "Pakistan: 2–4 working days. United Kingdom: 5–7 working days. Delivery is free over Rs 10,000 in Pakistan and over £75 in the UK."], ["Which payment methods do you accept?", "Visa, Mastercard, American Express and UnionPay cards, bank transfer (Metro Bank for GBP, a local bank for PKR) and cash on delivery in Pakistan."], ["Is my card information safe?", "Card details are validated in your browser and never stored in full. This demo store runs in sandbox mode and no money moves."], ["How does bank transfer work?", "Choose Bank transfer at checkout, place the order, then pay the amount shown to the account on your order page using your order number as the reference. Orders are held for 48 hours."], ["Can I return an item?", "Yes — within 14 days of delivery if it is unworn, in its original box and with the tags attached. Refunds go to the original payment method within 7 working days."], ["How do I find my size?", "Shoes use EU sizes 36–41. Each product page shows live stock per size and colour."], ["How can I track my order?", "Use the Track order page with your order number and email."], ["Do you ship to the UK?", "Yes. Switch the currency to GBP to see UK prices, UK VAT and UK delivery rates."]];
    return `<div class="wrap page" style="max-width:780px"><div class="caps gold">Help</div><h1>Frequently asked questions</h1><div style="margin-top:26px;border-top:1px solid var(--line)">${q.map(([a, b]) => `<details><summary>${a}${ic("chev")}</summary><p>${b}</p></details>`).join("")}</div><p class="mute" style="margin-top:26px">Still need help? <a href="#/contact" class="gold" style="text-decoration:underline">Contact customer care</a>.</p></div>`;
  },
  about() {
    return `<div class="wrap page" style="max-width:820px"><div class="caps gold">Our story</div><h1>Footwear, made for real life</h1><div class="mute" style="font-size:16px;line-height:1.85;margin-top:22px"><p>Metro Shoes began as a single high-street shop with a simple idea: good leather, honest prices and service that remembers your name. Today we design footwear, handbags and accessories for customers across Pakistan and the United Kingdom.</p><p>Every style is cut from full-grain leather, finished by hand and tested for a full day on pavement. Our range stays small on purpose — we would rather perfect twenty styles than ship two hundred we do not believe in.</p><p>We ship from our own stockroom, which means stock is accurate down to the size and colour you see on each product page.</p></div>
      <div class="cols3" style="margin-top:36px">${[["20+", "Signature styles"], ["48h", "Typical dispatch"], ["14 days", "Easy returns"]].map(([a, b]) => `<div class="panel" style="text-align:center"><b class="serif" style="font-size:34px;font-weight:500">${a}</b><div class="mute">${b}</div></div>`).join("")}</div><div class="cta" style="margin-top:34px"><a class="btn" href="#/shop">Shop the collection</a><a class="btn ghost" href="#/contact">Contact us</a></div></div>`;
  },
  contact() {
    return `<div class="wrap page"><div class="caps gold">Contact</div><h1>We are here to help</h1><div class="layout" style="margin-top:26px"><form class="panel" id="ctForm"><div class="f2"><div class="fld"><label for="cn">Your name</label><input id="cn"></div><div class="fld"><label for="ce">Email</label><input id="ce" type="email"></div></div><div class="fld"><label for="cm">Message</label><textarea id="cm" rows="6" placeholder="Include your order number if you have one"></textarea></div><button class="btn">Send via WhatsApp</button></form>
      <div class="panel"><h3 style="font-size:24px;margin-bottom:14px">Customer care</h3><p class="mute" style="line-height:1.8">${ic("phone")} +92 21 1234 5678<br>Mon–Sat, 10am–7pm PKT<br><br>Email: ${CONFIG.email}<br><br>Store: 42 Main Boulevard, Gulberg III, Lahore</p></div></div></div>`;
  },
  notfound() { return `<div class="wrap empty"><div class="caps gold">Error 404</div><h2 style="font-size:42px;margin:10px 0">Page not found</h2><p>The page you are looking for does not exist or has moved.</p><a class="btn" href="#/">Back to home</a></div>`; }
};

/* ═════════ Page behaviours (run after a view is rendered) ═════════ */
const After = {
  shop(cat) {
    cat = ["Shoes", "Handbags", "Accessories"].includes(cat) ? cat : "All";
    const f = Views.shop.f, draw = () => {
      let L = PRODUCTS.filter(p => (cat === "All" || p.cat === cat) && (f.sub === "All" || p.sub === f.sub) && (!f.q || (p.name + p.sub + p.cat).toLowerCase().includes(f.q.toLowerCase())));
      if (f.sort === "low") L.sort((a, b) => eff(a) - eff(b)); else if (f.sort === "high") L.sort((a, b) => eff(b) - eff(a)); else if (f.sort === "rating") L.sort((a, b) => b.rating - a.rating);
      $("#shopGrid").innerHTML = L.length ? L.map(card).join("") : '<p class="mute">No products match your filters.</p>'; $("#shopCount").textContent = L.length + " items";
    };
    draw(); $("#sq").oninput = e => { f.q = e.target.value; draw(); }; $("#ss").onchange = e => { f.sort = e.target.value; draw(); };
    $$("[data-sub]").forEach(b => b.onclick = () => { f.sub = b.dataset.sub; $$("[data-sub]").forEach(x => x.classList.toggle("on", x === b)); draw(); });
  },
  product() {
    const st = Views.product.st, p = byId(st.id), info = $("#pdpInfo");
    const paint = () => {
      const c = p.colours[st.ci], av = st.size ? stock(p, st.ci, st.size) : null;
      info.innerHTML = `<div class="caps gold">${p.cat} · ${p.sub}</div><h1>${esc(p.name)}</h1>${stars(p.rating)}<div class="p">${p.sale ? `<s>${money(p.price)}</s>` : ""}${money(eff(p))}</div><p class="mute" style="line-height:1.75">${esc(p.blurb)}</p>
        <div class="lbl">Colour — ${c.name}</div><div class="opts">${p.colours.map((x, i) => `<button class="opt ${i === st.ci ? "on" : ""}" data-ci="${i}"><span class="sw" style="background:${x.hex}"></span>${x.name}</button>`).join("")}</div>
        ${p.sizes.length > 1 ? `<div class="lbl">Size (EU)</div><div class="opts">${p.sizes.map(s => `<button class="opt ${s === st.size ? "on" : ""} ${stock(p, st.ci, s) ? "" : "out"}" data-size="${s}">${s}</button>`).join("")}</div>` : ""}
        ${av !== null && av > 0 && av <= 4 ? `<div class="low">Only ${av} left in this size</div>` : ""}
        <div class="lbl">Quantity</div><div class="qty"><button data-qd="-1" aria-label="Less">−</button><span>${st.qty}</span><button data-qd="1" aria-label="More">+</button></div>
        <div style="margin-top:26px"><button class="btn block" id="add">Add to bag</button></div>
        <div class="assure"><div>${ic("truck")} Free delivery over Rs 10,000 · UK free over £75</div><div>${ic("refresh")} 14-day returns, unworn with tags</div><div>${ic("shield")} Secure sandbox checkout — card, Metro Bank or COD</div></div>`;
      $$("[data-ci]", info).forEach(b => b.onclick = () => { st.ci = +b.dataset.ci; paint(); }); $$("[data-size]", info).forEach(b => b.onclick = () => { st.size = b.dataset.size; paint(); });
      $$("[data-qd]", info).forEach(b => b.onclick = () => { st.qty = Math.max(1, Math.min(5, st.qty + +b.dataset.qd)); paint(); });
      $("#add").onclick = () => {
        if (!st.size) return toast("Please choose a size");
        if (!stock(p, st.ci, st.size)) return toast("That size is sold out");
        const colour = p.colours[st.ci].name, ex = S.cart.find(l => l.id === p.id && l.colour === colour && l.size === st.size);
        if (ex) ex.qty = Math.min(5, ex.qty + st.qty); else S.cart.push({ id: p.id, colour, size: st.size, qty: st.qty });
        saveCart(); toast("Added to your bag"); 
      };
    };
    paint();
  },
  cart() {
    $$("[data-q]").forEach(b => b.onclick = () => { const l = S.cart[+b.dataset.q]; l.qty = Math.max(1, Math.min(5, l.qty + +b.dataset.d)); saveCart(); route(); });
    $$("[data-rm]").forEach(b => b.onclick = () => { S.cart.splice(+b.dataset.rm, 1); saveCart(); route(); });
    const ap = $("#applyPromo"); if (ap) ap.onclick = () => { S.promo = $("#promo").value.trim().toUpperCase(); store.set("ms_promo", S.promo); route(); };
  },
  checkout() {
    const pm = () => [["CARD", "card", "Debit / credit card", "Visa, Mastercard, Amex or UnionPay", true], ["BANK", "bank", "Bank transfer", S.cur === "GBP" ? "Metro Bank · details shown on your order" : "Local bank · details shown on your order", true], ["COD", "cash", "Cash on delivery", S.cur === "PKR" ? "Pay the courier · Rs 100 fee" : "Pakistan only", S.cur === "PKR"]];
    const paintPay = () => {
      if (S.pay === "COD" && S.cur !== "PKR") S.pay = "CARD";
      $("#pm").innerHTML = pm().map(([id, i, t, d, ok]) => `<button type="button" class="opt-card ${S.pay === id ? "on" : ""} ${ok ? "" : "off"}" data-pay="${id}">${ic(i)}<div><b>${t}</b><small>${d}</small></div></button>`).join("");
      $("#payBody").innerHTML = S.pay === "CARD" ? `<div class="fld"><label for="cnum">Card number <span class="brand" id="brand"></span></label><input id="cnum" inputmode="numeric" autocomplete="cc-number" placeholder="4242 4242 4242 4242"><div class="err">Enter a valid card number</div></div>
        <div class="fld"><label for="chold">Name on card</label><input id="chold" autocomplete="cc-name"><div class="err">Enter the name on the card</div></div>
        <div class="f2"><div class="fld"><label for="cexp">Expiry (MM/YY)</label><input id="cexp" inputmode="numeric" placeholder="MM/YY" maxlength="5"><div class="err">Use a future date as MM/YY</div></div><div class="fld"><label for="ccvc">CVC</label><input id="ccvc" inputmode="numeric" maxlength="4" placeholder="123"><div class="err">Enter the 3 or 4 digit code</div></div></div>
        <p class="note">${ic("lock")} Sandbox only — no money moves. 4242 4242 4242 4242 succeeds, 4000 0000 0000 0002 is declined.</p>` : S.pay === "BANK" ? bankPanel(S.cur) : `<div class="alert good" style="margin:0">Pay the courier in cash when your order arrives. A flat Rs 100 handling fee applies, for orders up to ${fmt(CONFIG.codMax, "PKR")}.</div>`;
      const cn = $("#cnum"); if (cn) { cn.oninput = () => { const d = cn.value.replace(/\D/g, "").slice(0, 19); cn.value = /^3[47]/.test(d) ? [d.slice(0, 4), d.slice(4, 10), d.slice(10, 15)].filter(Boolean).join(" ") : d.replace(/(.{4})/g, "$1 ").trim(); $("#brand").textContent = brandOf(d).toUpperCase(); };
        $("#cexp").oninput = e => { const d = e.target.value.replace(/\D/g, "").slice(0, 4); e.target.value = d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d; }; }
      $$("[data-pay]").forEach(b => b.onclick = () => { S.pay = b.dataset.pay; paintPay(); paintSum(); });
      $$("#payBody [data-copy]").forEach(wireCopy);
    };
    const paintSum = () => { const pr = price(S.cart, S.cur, S.pay, S.promo); $("#coSum").innerHTML = `<h3 style="font-size:24px;margin-bottom:10px">Order summary</h3>${summary(S.cart, pr, S.cur)}${pr.limit ? `<div class="alert bad" style="margin-top:14px">${pr.limit}</div>` : ""}<div id="coErr"></div><button class="btn gold block" id="pay" style="margin-top:16px" ${pr.limit ? "disabled" : ""}>${S.pay === "BANK" ? "Place order" : "Pay " + fmt(pr.total)}</button><p class="note" style="text-align:center;margin-top:10px">${ic("lock")} Sandbox checkout — nothing is charged</p>`; $("#pay").onclick = submit; };
    const bad = (id, cond) => { const f = $("#" + id).closest(".fld"); f.classList.toggle("bad", cond); return !cond; };
    function submit() {
      const mob = $("#fm").value.replace(/[\s-]/g, ""), phoneOk = S.cur === "GBP" ? /^(\+44|0)7\d{9}$/.test(mob) : /^(\+?92|0)?3\d{9}$/.test(mob);
      let ok = [bad("fn", $("#fn").value.trim().length < 2), bad("fm", !phoneOk), bad("fe", !/^\S+@\S+\.\S+$/.test($("#fe").value.trim())), bad("fa", $("#fa").value.trim().length < 5)].every(Boolean), brand = "", last4 = "";
      if (S.pay === "CARD") {
        const d = $("#cnum").value.replace(/\D/g, ""), m = /^(\d{2})\/(\d{2})$/.exec($("#cexp").value), now = new Date(), cvcLen = brandOf(d) === "Amex" ? 4 : 3;
        const expOk = m && +m[1] >= 1 && +m[1] <= 12 && (2000 + +m[2] > now.getFullYear() || (2000 + +m[2] === now.getFullYear() && +m[1] >= now.getMonth() + 1));
        ok = [bad("cnum", d.length < 13 || !luhn(d)), bad("chold", $("#chold").value.trim().length < 2), bad("cexp", !expOk), bad("ccvc", $("#ccvc").value.length !== cvcLen)].every(Boolean) && ok;
        if (ok) { const r = d === "4000000000000002" ? "Your card was declined. Try another card." : d === "4000000000009995" ? "Insufficient funds on this test card." : ""; if (r) { $("#coErr").innerHTML = `<div class="alert bad" style="margin-top:14px">${r}</div>`; return; } brand = brandOf(d); last4 = d.slice(-4); }
      }
      if (!ok) { $("#coErr").innerHTML = '<div class="alert bad" style="margin-top:14px">Please fix the highlighted fields.</div>'; $(".bad")?.scrollIntoView({ behavior: "smooth", block: "center" }); return; }
      const pr = price(S.cart, S.cur, S.pay, S.promo), n = Math.max(1000, ...S.orders.map(o => +o.id.slice(3))) + 1;
      const o = { id: "MS-" + n, uid: (typeof Auth !== "undefined" && Auth.user() ? Auth.user().id : null), date: new Date().toISOString(), cur: S.cur, name: $("#fn").value.trim(), email: $("#fe").value.trim(), mobile: $("#fm").value.trim(), address: $("#fa").value.trim(), payment: S.pay, brand, last4, promo: pr.promoOk ? S.promo : "", stage: 0,
        lines: S.cart.map(l => { const p = byId(l.id); return { name: p.name, colour: l.colour, size: l.size, qty: l.qty, unit: S.cur === "GBP" ? Math.round(eff(p) / CONFIG.rate * 100) / 100 : eff(p) }; }), goods: pr.goods, discount: pr.discount, delivery: pr.delivery, cod: pr.cod, total: pr.total, tax: pr.tax };
      S.orders.unshift(o); store.set("ms_orders", S.orders); if (typeof Api !== "undefined") Api.post("api/orders", o); S.cart = []; S.promo = ""; store.set("ms_promo", ""); saveCart(); location.hash = "#/order/" + o.id;
    }
    $("#coForm").addEventListener("input", e => e.target.closest(".fld")?.classList.remove("bad"));
    paintPay(); paintSum(); $$("[data-cur]").forEach(b => b.onclick = () => setCur(b.dataset.cur));
  },
  order(id) {
    const b = $("[data-advance]"); if (b) b.onclick = () => { const o = S.orders.find(x => x.id === id); o.stage = Math.min(STAGES.length - 1, o.stage + 1); store.set("ms_orders", S.orders); route(); };
    $$("[data-copy]").forEach(wireCopy);
  },
  track() {
    $("#trForm").onsubmit = e => { e.preventDefault(); const id = $("#tn").value.trim().toUpperCase(), em = $("#te").value.trim().toLowerCase(), o = S.orders.find(x => x.id === id && x.email.toLowerCase() === em);
      if (o) location.hash = "#/order/" + o.id; else $("#trMsg").innerHTML = '<div class="alert bad">No order on this device matches that number and email.</div>'; };
  },
  payments() { $$("[data-copy]").forEach(wireCopy); },
  contact() { $("#ctForm").onsubmit = e => { e.preventDefault(); window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(`Hi Metro Shoes, I am ${$("#cn").value || "a customer"} (${$("#ce").value}). ${$("#cm").value}`)}`, "_blank", "noopener"); }; }
};
function luhn(n) { let s = 0, a = false; for (let i = n.length - 1; i >= 0; i--) { let d = +n[i]; if (a) { d *= 2; if (d > 9) d -= 9; } s += d; a = !a; } return s % 10 === 0; }
function brandOf(d) { return /^4/.test(d) ? "Visa" : /^(5[1-5]|2[2-7])/.test(d) ? "Mastercard" : /^3[47]/.test(d) ? "Amex" : /^62/.test(d) ? "UnionPay" : ""; }
function wireCopy(b) { b.onclick = () => { navigator.clipboard?.writeText(b.dataset.copy).then(() => toast("Copied")).catch(() => toast("Copy not available")); }; }
function setCur(c) { S.cur = c; store.set("ms_cur", c); route(); }

/* ═════════ Router, theme, search ═════════ */
function route() {
  const [, name = "", arg] = (location.hash.replace(/^#\/?/, "/") || "/").split("/"); const key = name || "home";
  const view = Object.prototype.hasOwnProperty.call(Views, key) ? key : "notfound";
  $("#app").innerHTML = `<div class="fade">${Views[view](arg)}</div>`;
  if (After[view]) After[view](arg);
  $$(".links a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === location.hash || (view === "track" && a.getAttribute("href") === "#/track")));
  $("#links").classList.remove("open"); document.title = (view === "home" ? "Metro Shoes — Footwear, Bags & Accessories" : "Metro Shoes — " + (view[0].toUpperCase() + view.slice(1)));
  $$("[data-cur]", $(".topbar")).forEach(b => b.style.fontWeight = b.dataset.cur === S.cur ? "700" : "400"); updateBadge();
  if (route.last !== location.hash) window.scrollTo(0, 0);
  route.last = location.hash;
}
function setTheme(t) { S.theme = t; store.set("ms_theme", t); document.documentElement.dataset.theme = t; $("#bTheme").innerHTML = ic(t === "dark" ? "sun" : "moon"); }
const veil = $("#veil");
$("#bSearch").innerHTML = ic("search"); $("#bUser").innerHTML = ic("user"); $("#bMenu").innerHTML = ic("menu");
$("#bSearch").onclick = () => { veil.classList.add("open"); $("#q").value = ""; $("#qres").innerHTML = ""; setTimeout(() => $("#q").focus(), 30); };
veil.onclick = e => { if (e.target === veil) veil.classList.remove("open"); }; document.addEventListener("keydown", e => { if (e.key === "Escape") veil.classList.remove("open"); });
$("#q").oninput = e => { const t = e.target.value.toLowerCase().trim(), L = t ? PRODUCTS.filter(p => (p.name + p.sub + p.cat).toLowerCase().includes(t)).slice(0, 6) : [];
  $("#qres").innerHTML = L.map(p => `<a class="rowitem" href="#/product/${p.id}" onclick="veil.classList.remove('open')"><img src="${p.img}" alt=""><div class="grow"><b>${esc(p.name)}</b><div class="mute" style="font-size:13px">${p.sub}</div></div><div class="price">${money(eff(p))}</div></a>`).join("") || (t ? '<p class="mute" style="margin:14px 4px 0">No matches.</p>' : ""); };
$("#bTheme").onclick = () => setTheme(S.theme === "dark" ? "light" : "dark"); $("#bMenu").onclick = () => $("#links").classList.toggle("open");
$$("[data-cur]", $(".topbar")).forEach(b => b.onclick = () => setCur(b.dataset.cur));
$("#yr").textContent = new Date().getFullYear(); setTheme(S.theme); 
