# TableLeaf — Digital QR Restaurant Menu (PWA)

A zero-dependency, offline-capable digital restaurant menu and WhatsApp ordering system designed for **GitHub Pages**.

## Features
- **Modular GitHub Pages Architecture:** Cleanly separated `index.html`, `style.css`, `app.js`, `manifest.json`, and `sw.js`.
- **Offline Support & Dual Persistence:** Caches app assets via Service Worker and stores menu/table data in **IndexedDB** with `localStorage` fallback.
- **Smart Menu Filtering:** Instant search, category tabs, and **Veg / Non-Veg** dietary toggles.
- **Interactive Cart & Checkout:** Quantity controls right on dish cards, expandable cart drawer, guest name, and cooking instructions before sending a formatted **WhatsApp order**.
- **Table QR Generator:** Generate unique `?table=t1` QR codes per table, download individual PNGs, or print a ready-to-cut QR card sheet.
- **Data Portability:** Export full backups as `.json` or export menu items as `.csv` for spreadsheets.

## Deploy to GitHub Pages
1. Create a new repository on GitHub (e.g., `tableleaf-menu`).
2. Upload all 5 files (`index.html`, `style.css`, `app.js`, `manifest.json`, `sw.js`) to the root folder.
3. Go to **Settings → Pages → Build and deployment → Source: Deploy from a branch (`main` / `root`)**.
4. Open your live GitHub Pages URL, tap **Manage**, paste your live URL into **GitHub Pages / Public Menu URL**, and print your Table QR codes.
