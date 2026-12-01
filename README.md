# TableLeaf — Digital QR Restaurant Menu (PWA)

A zero-dependency, offline-capable digital restaurant menu and WhatsApp ordering system designed for **GitHub Pages**, with password-protected **Manage** access (`Shankar@2006`).

## Features
- **Password-Protected Manage Tab:** Tapping **Manage 🔒** prompts for the staff password (`Shankar@2006`), verified via SHA-256 hash and stored for the active browser session with a one-click **Lock Manage** button.
- **Modular GitHub Pages Architecture:** Cleanly separated `index.html`, `style.css`, `app.js`, `manifest.json`, and `sw.js`.
- **Offline Support & Dual Persistence:** Caches app assets via Service Worker and stores menu/table data in **IndexedDB** with `localStorage` fallback.
- **Table QR Generator:** Generate unique `?table=t1` QR codes per table, download individual PNGs, or print a ready-to-cut QR card sheet.
