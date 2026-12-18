# Metro Shoes

Footwear, handbags and accessories storefront for Pakistan and the UK. Plain HTML, CSS and JavaScript with an optional zero-dependency Node.js server. **No `pnpm`, no `npm install`, no build step, no Supabase.**

## Run it (pick one)

| How | Steps |
| --- | --- |
| Double-click | Open `index.html` in any browser |
| Node.js 18+ | `node local-server.js` (or `npm start`, or double-click `start-windows.bat`), then open http://localhost:3000 |
| Vercel | Upload every file to the root of a GitHub repo, import it in Vercel, deploy (no settings needed) |

## Pages (all inside `index.html`, hash routing)

Home, Shop, Product, Bag, Checkout, Order confirmation, Track order, Payments and bank details, FAQ, About, Contact, 404, **Login, Sign up, My account, Admin dashboard** (Overview, Orders, Products, Customers).

## Admin

Open `#/admin` (footer link "Staff login"). Demo account: `admin@metroshoes.pk` / `Admin@123`.
Change it in `account.js` (`ADMIN_SEED`) **before** going live, or delete the seeded user from the Customers tab after creating your own admin.

> Login and data storage run in the visitor's browser (localStorage), so each device has its own accounts and orders. That is a demo-grade setup. For a real shop, put authentication and orders behind a server or hosted database.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Page shell (header, footer, script tags) |
| `styles.css` | All styling, light and dark theme, responsive |
| `products.js` | Settings (`CONFIG`), bank details, promo codes, product catalogue |
| `store.js` | Store logic: router, shop, product, bag, checkout, orders |
| `account.js` | Login, signup, account page, admin dashboard, catalogue overrides |
| `boot.js` | Start-up and image fallback |
| `local-server.js` | Node.js static server + JSON API (`/api/health`, `/api/products`, `/api/orders`) |
| `db.json` | Server database (orders). Git-ignored, recreated automatically |
| `products.json` | Generated catalogue for the API (`node build-data.js`) |
| `schema.json` | JSON Schema for products, users and orders |
| `build-data.js`, `validate.js` | `npm run data` / `npm run validate` (checks syntax, JSON, images) |
| `manifest.webmanifest`, `robots.txt` | Web app manifest and crawler rules |
| `vercel.json` | Vercel settings |
| `.gitignore`, `.gitattributes`, `.editorconfig`, `.nvmrc`, `.env.example` | Git and editor configuration |
| `*.jpg`, `*.png`, `*.svg` | Product photos, logo and icons |

## Edit your details (VS Code)

Open `products.js`: `CONFIG` (GBP rate, WhatsApp, email, VAT), `BANK` (replace the sample account numbers), `PROMOS` (WELCOME10, FLAT500, PLUM15) and `PRODUCTS`. To add a product, drop its photo in the project root (exact, case-sensitive file name) and add an entry. Run `node validate.js` to confirm every image exists.

## Server API (only when running `node local-server.js`)

- `GET /api/health` returns `{ ok: true }`
- `GET /api/products` returns the catalogue
- `POST /api/orders` stores an order in `db.json` (the store does this automatically after checkout)
- `GET /api/orders` requires the `ADMIN_KEY` environment variable and an `x-admin-key` header

On Vercel the site is served as static files; the order mirror is skipped and everything keeps working from browser storage.

## Notes

- Checkout is a sandbox. Test cards: `4242 4242 4242 4242` approved, `4000 0000 0000 0002` declined.
- Bank details are sample values until you replace them.
