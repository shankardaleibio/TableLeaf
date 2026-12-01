"use strict";

const STORAGE_KEY = "tableleaf_pwa_v2";
const DB_NAME = "TableLeafDB";
const DB_STORE = "appState";
const ADMIN_SESSION_KEY = "tableleaf_admin_unlocked";
// SHA-256 hash of "Shankar@2006"
const ADMIN_PASSWORD_HASH = "c0f9bf1b2cad8f183dc315c8283bbd698fec674feb784fe7d9caf87ed6d49191";

const DEFAULT_DATA = {
  profile: {
    name: "Your Hotel Name",
    tagline: "Freshly prepared dishes, warm hospitality.",
    phone: "",
    logo: "",
    whatsapp: "919692394982"
  },
  baseUrl: window.location.href.split("?")[0].split("#")[0],
  foods: [
    { id: "f1", name: "Masala Dosa", price: 80, category: "Breakfast", desc: "Crispy golden rice crepe served with coconut chutney & hot sambar.", type: "veg", image: "", available: true },
    { id: "f2", name: "Special Veg Thali", price: 140, category: "Main Course", desc: "Steamed rice, dal fry, seasonal sabzi, paneer, papad & sweet.", type: "veg", image: "", available: true },
    { id: "f3", name: "Paneer Butter Masala", price: 170, category: "Main Course", desc: "Cottage cheese cubes simmered in creamy tomato-cashew gravy.", type: "veg", image: "", available: true },
    { id: "f4", name: "Homestyle Chicken Curry", price: 210, category: "Main Course", desc: "Tender chicken slow-cooked with roasted Indian spices.", type: "nonveg", image: "", available: true },
    { id: "f5", name: "Masala Chai", price: 20, category: "Drinks", desc: "Aromatic ginger and cardamom tea brewed fresh.", type: "veg", image: "", available: true },
    { id: "f6", name: "Hot Gulab Jamun (2 Pcs)", price: 50, category: "Dessert", desc: "Soft khoya dumplings soaked in saffron-cardamom syrup.", type: "veg", image: "", available: true }
  ],
  tables: [
    { id: "t1", name: "Table 1" },
    { id: "t2", name: "Table 2" },
    { id: "t3", name: "Table 3" },
    { id: "t4", name: "Table 4" }
  ]
};

let appData = JSON.parse(JSON.stringify(DEFAULT_DATA));
let activeCategory = "All";
let activeDiet = "all";
let cart = {};
let drawerOpen = false;
let isAdminUnlocked = sessionStorage.getItem(ADMIN_SESSION_KEY) === "true";

/* ---------- PASSWORD HASHING ---------- */
async function sha256(text) {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, "0")).join("");
}

/* ---------- INDEXEDDB + LOCALSTORAGE PERSISTENCE ---------- */
function openIDB() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) return reject(new Error("No IndexedDB"));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(DB_STORE)) {
        req.result.createObjectStore(DB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadState() {
  try {
    const db = await openIDB();
    const idbData = await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const req = tx.objectStore(DB_STORE).get(STORAGE_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    if (idbData && idbData.profile && Array.isArray(idbData.foods)) {
      appData = normalizeData(idbData);
      return;
    }
  } catch (_) {}

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      appData = normalizeData(JSON.parse(raw));
    }
  } catch (_) {}
}

function normalizeData(saved) {
  return {
    profile: {
      name: saved.profile?.name || DEFAULT_DATA.profile.name,
      tagline: saved.profile?.tagline || DEFAULT_DATA.profile.tagline,
      phone: saved.profile?.phone || "",
      logo: saved.profile?.logo || "",
      whatsapp: saved.profile?.whatsapp || DEFAULT_DATA.profile.whatsapp
    },
    baseUrl: saved.baseUrl || DEFAULT_DATA.baseUrl,
    foods: Array.isArray(saved.foods) ? saved.foods : DEFAULT_DATA.foods,
    tables: Array.isArray(saved.tables) ? saved.tables : DEFAULT_DATA.tables
  };
}

async function persistState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
  } catch (e) {
    console.warn("LocalStorage quota warning:", e);
  }
  try {
    const db = await openIDB();
    const tx = db.transaction(DB_STORE, "readwrite");
    tx.objectStore(DB_STORE).put(appData, STORAGE_KEY);
  } catch (_) {}
}

/* ---------- UTILITIES ---------- */
function escapeHTML(val) {
  return String(val ?? "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function safeURL(url) {
  if (!url) return "";
  try {
    const u = new URL(url, window.location.href);
    return ["http:", "https:"].includes(u.protocol) ? u.href : "";
  } catch {
    return "";
  }
}

function formatINR(num) {
  return "₹" + Number(num || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add("hidden"), 2600);
}

function getTableParam() {
  return new URLSearchParams(window.location.search).get("table");
}

/* ---------- VIEW & PASSWORD GATE ---------- */
function switchView(view) {
  if (view === "admin" && !isAdminUnlocked) {
    openAuthModal();
    return;
  }

  const isCustomer = view === "customer";
  document.getElementById("customerView").classList.toggle("hidden", !isCustomer);
  document.getElementById("adminView").classList.toggle("hidden", isCustomer);
  document.getElementById("customerTab").classList.toggle("active", isCustomer);
  document.getElementById("adminTab").classList.toggle("active", !isCustomer);
  document.getElementById("customerTab").setAttribute("aria-selected", String(isCustomer));
  document.getElementById("adminTab").setAttribute("aria-selected", String(!isCustomer));

  if (!isCustomer) renderAdmin();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function openAuthModal() {
  document.getElementById("authError").classList.add("hidden");
  const input = document.getElementById("adminPasswordInput");
  input.value = "";
  document.getElementById("authModal").classList.remove("hidden");
  setTimeout(() => input.focus(), 50);
}

function closeAuthModal() {
  document.getElementById("authModal").classList.add("hidden");
}

async function verifyAdminPassword(e) {
  e.preventDefault();
  const entered = document.getElementById("adminPasswordInput").value;
  let valid = false;

  if (window.crypto && window.crypto.subtle) {
    const hash = await sha256(entered);
    valid = hash === ADMIN_PASSWORD_HASH;
  } else {
    valid = entered === "Shankar@2006";
  }

  if (valid) {
    isAdminUnlocked = true;
    sessionStorage.setItem(ADMIN_SESSION_KEY, "true");
    document.getElementById("adminTab").textContent = "Manage 🔓";
    closeAuthModal();
    switchView("admin");
    showToast("Manage section unlocked");
  } else {
    document.getElementById("authError").classList.remove("hidden");
    document.getElementById("adminPasswordInput").select();
  }
}

function lockAdmin() {
  isAdminUnlocked = false;
  sessionStorage.removeItem(ADMIN_SESSION_KEY);
  document.getElementById("adminTab").textContent = "Manage 🔒";
  switchView("customer");
  showToast("Manage section locked");
}

/* ---------- CUSTOMER MENU RENDERING ---------- */
function renderProfile() {
  const { name, tagline, phone, logo } = appData.profile;
  document.title = `${name} | Digital Menu`;
  document.getElementById("brandTitle").textContent = name;
  document.getElementById("hotelTitle").textContent = name;
  document.getElementById("hotelSubtitle").textContent = tagline;
  document.getElementById("footerHotelNote").textContent = `Thank you for visiting ${name} • Powered by TableLeaf`;

  const logoEl = document.getElementById("brandLogo");
  const validLogo = safeURL(logo);
  logoEl.innerHTML = validLogo ? `<img src="${escapeHTML(validLogo)}" alt="Logo">` : "✦";

  const phoneLink = document.getElementById("hotelPhoneLink");
  if (phone) {
    phoneLink.href = "tel:" + phone.replace(/[^+\d]/g, "");
    phoneLink.textContent = "📞 " + phone;
    phoneLink.classList.remove("hidden");
  } else {
    phoneLink.classList.add("hidden");
  }

  const tableId = getTableParam();
  const table = appData.tables.find(t => t.id === tableId);
  const banner = document.getElementById("tableBanner");
  if (table) {
    banner.textContent = `📍 Seated at ${table.name}`;
    banner.classList.remove("hidden");
  } else {
    banner.classList.add("hidden");
  }
}

function setDiet(diet) {
  activeDiet = diet;
  document.querySelectorAll(".diet-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.diet === diet);
  });
  renderMenu();
}

function setCategory(cat) {
  activeCategory = cat;
  renderMenu();
}

function renderCategories() {
  const categories = ["All", ...new Set(appData.foods.map(f => f.category.trim()).filter(Boolean))];
  if (!categories.includes(activeCategory)) activeCategory = "All";

  document.getElementById("categoryChips").innerHTML = categories.map(cat => `
    <button class="chip ${cat === activeCategory ? "active" : ""}" onclick="setCategory('${escapeHTML(cat)}')">
      ${escapeHTML(cat)}
    </button>
  `).join("");
}

function renderMenu() {
  renderCategories();
  const query = document.getElementById("searchBox").value.trim().toLowerCase();

  const filtered = appData.foods.filter(food => {
    const matchCat = activeCategory === "All" || food.category === activeCategory;
    const matchDiet = activeDiet === "all" || food.type === activeDiet;
    const matchSearch = !query || `${food.name} ${food.category} ${food.desc}`.toLowerCase().includes(query);
    return matchCat && matchDiet && matchSearch;
  });

  document.getElementById("menuSectionTitle").textContent = activeCategory === "All" ? "Full Menu" : activeCategory;
  document.getElementById("menuCountText").textContent = `${filtered.length} dish${filtered.length === 1 ? "" : "es"} found`;

  const grid = document.getElementById("menuGrid");
  if (!filtered.length) {
    grid.innerHTML = `<div class="empty-state">No dishes match your filter. Try clearing search or dietary filters.</div>`;
    return;
  }

  grid.innerHTML = filtered.map(food => {
    const imgUrl = safeURL(food.image);
    const qty = cart[food.id] || 0;
    const dietBadge = food.type === "nonveg"
      ? `<span class="badge-tag"><span class="dot-nonveg"></span> NON-VEG</span>`
      : food.type === "veg"
        ? `<span class="badge-tag"><span class="dot-veg"></span> VEG</span>`
        : `<span class="badge-tag">SPECIAL</span>`;

    const actionHtml = !food.available
      ? `<button class="btn-secondary full-width" disabled>Sold Out</button>`
      : qty > 0
        ? `<div class="card-qty-bar">
             <button type="button" onclick="updateCart('${food.id}', -1)" aria-label="Decrease quantity">−</button>
             <span>${qty} in cart</span>
             <button type="button" onclick="updateCart('${food.id}', 1)" aria-label="Increase quantity">＋</button>
           </div>`
        : `<button class="btn-primary full-width" onclick="updateCart('${food.id}', 1)">＋ Add to Order</button>`;

    return `
      <article class="food-card">
        <div class="food-thumb">
          ${imgUrl ? `<img src="${escapeHTML(imgUrl)}" alt="${escapeHTML(food.name)}" loading="lazy" onerror="this.remove()">` : "🍲"}
          <div class="food-badges">
            ${dietBadge}
            ${!food.available ? `<span class="badge-tag badge-soldout">SOLD OUT</span>` : ""}
          </div>
        </div>
        <div class="food-body">
          <div class="food-top">
            <h4>${escapeHTML(food.name)}</h4>
            <span class="price-tag">${formatINR(food.price)}</span>
          </div>
          <p class="food-desc">${escapeHTML(food.desc || "Prepared fresh to order.")}</p>
          ${actionHtml}
        </div>
      </article>
    `;
  }).join("");
}

/* ---------- CART & CHECKOUT ---------- */
function updateCart(foodId, delta) {
  const food = appData.foods.find(f => f.id === foodId);
  if (!food || (!food.available && delta > 0)) return;

  const next = (cart[foodId] || 0) + delta;
  if (next <= 0) {
    delete cart[foodId];
  } else {
    cart[foodId] = next;
    if (delta > 0 && next === 1) showToast(`Added ${food.name}`);
  }
  renderMenu();
  renderCart();
}

function clearCart() {
  cart = {};
  drawerOpen = false;
  renderMenu();
  renderCart();
}

function toggleCartDrawer() {
  drawerOpen = !drawerOpen;
  document.getElementById("cartDrawer").classList.toggle("hidden", !drawerOpen);
  document.getElementById("cartExpandBtn").textContent = drawerOpen ? "Hide ▼" : "Details ▲";
}

function renderCart() {
  const items = Object.entries(cart)
    .map(([id, qty]) => ({ food: appData.foods.find(f => f.id === id), qty }))
    .filter(entry => entry.food && entry.qty > 0);

  const panel = document.getElementById("cartPanel");
  if (!items.length) {
    panel.classList.add("hidden");
    drawerOpen = false;
    return;
  }

  panel.classList.remove("hidden");
  document.getElementById("cartDrawer").classList.toggle("hidden", !drawerOpen);

  let totalQty = 0;
  let totalAmount = 0;

  document.getElementById("cartItems").innerHTML = items.map(({ food, qty }) => {
    const lineTotal = food.price * qty;
    totalQty += qty;
    totalAmount += lineTotal;
    return `
      <div class="cart-item-row">
        <span>${escapeHTML(food.name)} <span class="muted">(${formatINR(food.price)})</span></span>
        <div class="qty-controls">
          <button class="btn-secondary btn-sm" onclick="updateCart('${food.id}', -1)">−</button>
          <strong>${qty}</strong>
          <button class="btn-secondary btn-sm" onclick="updateCart('${food.id}', 1)">＋</button>
          <strong style="min-width:62px;text-align:right">${formatINR(lineTotal)}</strong>
        </div>
      </div>
    `;
  }).join("");

  document.getElementById("cartCount").textContent = `${totalQty} item${totalQty === 1 ? "" : "s"}`;
  document.getElementById("cartTotal").textContent = formatINR(totalAmount);
}

function openCheckoutModal() {
  const items = Object.entries(cart)
    .map(([id, qty]) => ({ food: appData.foods.find(f => f.id === id), qty }))
    .filter(entry => entry.food && entry.qty > 0);

  if (!items.length) return;

  let total = 0;
  const linesHtml = items.map(({ food, qty }) => {
    const sub = food.price * qty;
    total += sub;
    return `<div class="checkout-line"><span>${escapeHTML(food.name)} × ${qty}</span><span>${formatINR(sub)}</span></div>`;
  }).join("");

  document.getElementById("checkoutSummary").innerHTML = `
    ${linesHtml}
    <div class="checkout-total"><span>Total Payable</span><span>${formatINR(total)}</span></div>
  `;

  const urlTable = getTableParam();
  const select = document.getElementById("orderTableSelect");
  select.innerHTML = `<option value="">Takeaway / Not at a table</option>` +
    appData.tables.map(t => `<option value="${escapeHTML(t.id)}" ${t.id === urlTable ? "selected" : ""}>${escapeHTML(t.name)}</option>`).join("");

  document.getElementById("checkoutModal").classList.remove("hidden");
}

function closeCheckoutModal() {
  document.getElementById("checkoutModal").classList.add("hidden");
}

function sendWhatsAppOrder() {
  const items = Object.entries(cart)
    .map(([id, qty]) => ({ food: appData.foods.find(f => f.id === id), qty }))
    .filter(entry => entry.food && entry.qty > 0);

  if (!items.length) return;

  let phone = String(appData.profile.whatsapp || "").replace(/\D/g, "");
  if (phone.length === 10) phone = "91" + phone;
  if (!phone) {
    alert("WhatsApp order number is not configured. Go to Manage → Restaurant Profile.");
    return;
  }

  let total = 0;
  const orderLines = items.map(({ food, qty }) => {
    const sub = food.price * qty;
    total += sub;
    return `• ${food.name} x${qty} — ${formatINR(sub)}`;
  });

  const selectedTableId = document.getElementById("orderTableSelect").value;
  const tableObj = appData.tables.find(t => t.id === selectedTableId);
  const custName = document.getElementById("customerNameInput").value.trim();
  const note = document.getElementById("cookingNoteInput").value.trim();

  const message = [
    `*New Order — ${appData.profile.name}*`,
    tableObj ? `📍 *Table:* ${tableObj.name}` : `🛍️ *Order Type:* Takeaway / Counter`,
    custName ? `👤 *Guest:* ${custName}` : "",
    "",
    ...orderLines,
    "",
    `💰 *Total: ${formatINR(total)}*`,
    note ? `📝 *Note:* ${note}` : "",
    "",
    "Please confirm my order."
  ].filter(Boolean).join("\n");

  closeCheckoutModal();
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, "_blank", "noopener");
}

/* ---------- ADMIN MANAGEMENT ---------- */
function renderAdmin() {
  document.getElementById("hotelNameInput").value = appData.profile.name;
  document.getElementById("taglineInput").value = appData.profile.tagline;
  document.getElementById("whatsappInput").value = appData.profile.whatsapp;
  document.getElementById("phoneInput").value = appData.profile.phone;
  document.getElementById("logoInput").value = appData.profile.logo;
  document.getElementById("baseUrlInput").value = appData.baseUrl;

  renderAdminFoods();
  renderTables();
}

async function saveProfile() {
  appData.profile.name = document.getElementById("hotelNameInput").value.trim() || "Your Hotel Name";
  appData.profile.tagline = document.getElementById("taglineInput").value.trim();
  appData.profile.whatsapp = document.getElementById("whatsappInput").value.trim().replace(/\D/g, "");
  appData.profile.phone = document.getElementById("phoneInput").value.trim();
  appData.profile.logo = document.getElementById("logoInput").value.trim();

  await persistState();
  renderProfile();
  showToast("Profile updated!");
}

function renderAdminFoods() {
  document.getElementById("adminFoodCount").textContent = appData.foods.length;
  const list = document.getElementById("adminFoodList");

  if (!appData.foods.length) {
    list.innerHTML = `<div class="empty-state">No dishes added yet. Click "+ Add Dish" to build your menu.</div>`;
    return;
  }

  list.innerHTML = appData.foods.map(food => `
    <div class="admin-row">
      <div>
        <strong>${escapeHTML(food.name)}</strong>
        <div class="muted">${escapeHTML(food.category)} • ${formatINR(food.price)} • ${food.type === "nonveg" ? "Non-Veg" : "Veg"} • ${food.available ? "✅ Available" : "❌ Sold Out"}</div>
      </div>
      <div class="admin-row-actions">
        <button class="btn-secondary btn-sm" onclick="editFood('${food.id}')">Edit</button>
        <button class="btn-secondary btn-sm" onclick="toggleStock('${food.id}')">${food.available ? "Mark Sold Out" : "Mark Available"}</button>
        <button class="btn-danger btn-sm" onclick="deleteFood('${food.id}')">Delete</button>
      </div>
    </div>
  `).join("");
}

function openFoodModal() {
  document.getElementById("foodForm").reset();
  document.getElementById("foodId").value = "";
  document.getElementById("modalTitle").textContent = "Add Menu Item";
  document.getElementById("foodModal").classList.remove("hidden");
}

function editFood(id) {
  const food = appData.foods.find(f => f.id === id);
  if (!food) return;
  document.getElementById("foodId").value = food.id;
  document.getElementById("foodName").value = food.name;
  document.getElementById("foodPrice").value = food.price;
  document.getElementById("foodCategory").value = food.category;
  document.getElementById("foodDesc").value = food.desc || "";
  document.getElementById("foodType").value = food.type || "veg";
  document.getElementById("foodAvailable").value = String(!!food.available);
  document.getElementById("foodImage").value = food.image || "";
  document.getElementById("modalTitle").textContent = "Edit Menu Item";
  document.getElementById("foodModal").classList.remove("hidden");
}

function closeFoodModal() {
  document.getElementById("foodModal").classList.add("hidden");
}

async function saveFood(e) {
  e.preventDefault();
  const id = document.getElementById("foodId").value || ("f" + Date.now());
  const item = {
    id,
    name: document.getElementById("foodName").value.trim(),
    price: Number(document.getElementById("foodPrice").value),
    category: document.getElementById("foodCategory").value.trim(),
    desc: document.getElementById("foodDesc").value.trim(),
    type: document.getElementById("foodType").value,
    available: document.getElementById("foodAvailable").value === "true",
    image: document.getElementById("foodImage").value.trim()
  };

  const idx = appData.foods.findIndex(f => f.id === id);
  if (idx >= 0) appData.foods[idx] = item;
  else appData.foods.push(item);

  await persistState();
  closeFoodModal();
  renderMenu();
  renderAdminFoods();
  showToast("Dish saved!");
}

async function toggleStock(id) {
  const food = appData.foods.find(f => f.id === id);
  if (!food) return;
  food.available = !food.available;
  if (!food.available) delete cart[id];
  await persistState();
  renderMenu();
  renderCart();
  renderAdminFoods();
}

async function deleteFood(id) {
  const food = appData.foods.find(f => f.id === id);
  if (!food || !confirm(`Delete "${food.name}" from menu?`)) return;
  appData.foods = appData.foods.filter(f => f.id !== id);
  delete cart[id];
  await persistState();
  renderMenu();
  renderCart();
  renderAdminFoods();
  showToast("Dish deleted");
}

/* ---------- TABLE QR CODES ---------- */
function getTableURL(table) {
  const rawBase = (appData.baseUrl || window.location.href.split("?")[0]).trim();
  try {
    const u = new URL(rawBase, window.location.href);
    u.searchParams.set("table", table.id);
    return u.href;
  } catch {
    return `${rawBase}?table=${encodeURIComponent(table.id)}`;
  }
}

function renderTables() {
  const grid = document.getElementById("tableGrid");
  if (!appData.tables.length) {
    grid.innerHTML = `<div class="empty-state">No tables yet. Add a table to generate its QR code.</div>`;
    return;
  }

  grid.innerHTML = appData.tables.map(t => `
    <div class="table-card">
      <strong>${escapeHTML(t.name)}</strong>
      <div class="qr-box" id="qr-${t.id}"></div>
      <div class="muted" style="margin-bottom:10px">${escapeHTML(t.id)}</div>
      <div class="admin-row-actions" style="justify-content:center">
        <button class="btn-secondary btn-sm" onclick="downloadQR('${t.id}')">PNG</button>
        <button class="btn-secondary btn-sm" onclick="renameTable('${t.id}')">Rename</button>
        <button class="btn-danger btn-sm" onclick="deleteTable('${t.id}')">Delete</button>
      </div>
    </div>
  `).join("");

  appData.tables.forEach(t => {
    const box = document.getElementById(`qr-${t.id}`);
    if (!box) return;
    if (typeof QRCode === "undefined") {
      box.textContent = "QR library loading...";
      return;
    }
    new QRCode(box, {
      text: getTableURL(t),
      width: 140,
      height: 140,
      colorDark: "#071526",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel.M
    });
  });
}

async function addTable() {
  const nextNum = appData.tables.length + 1;
  const name = prompt("Enter table name:", `Table ${nextNum}`);
  if (!name || !name.trim()) return;
  appData.tables.push({ id: "t" + Date.now(), name: name.trim() });
  await persistState();
  renderTables();
  showToast("Table QR generated!");
}

async function renameTable(id) {
  const table = appData.tables.find(t => t.id === id);
  if (!table) return;
  const name = prompt("Rename table:", table.name);
  if (!name || !name.trim()) return;
  table.name = name.trim();
  await persistState();
  renderTables();
  renderProfile();
}

async function deleteTable(id) {
  const table = appData.tables.find(t => t.id === id);
  if (!table || !confirm(`Delete ${table.name}?`)) return;
  appData.tables = appData.tables.filter(t => t.id !== id);
  await persistState();
  renderTables();
}

async function saveBaseUrl() {
  const val = document.getElementById("baseUrlInput").value.trim();
  try {
    const parsed = new URL(val);
    if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
    appData.baseUrl = parsed.href;
    await persistState();
    renderTables();
    showToast("QR website URL updated!");
  } catch {
    alert("Please enter a valid URL starting with https://");
  }
}

function downloadQR(id) {
  const table = appData.tables.find(t => t.id === id);
  const box = document.getElementById(`qr-${id}`);
  const canvas = box?.querySelector("canvas");
  const img = box?.querySelector("img");
  const dataUrl = canvas ? canvas.toDataURL("image/png") : img?.src;
  if (!table || !dataUrl) return;

  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = `${table.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-qr.png`;
  a.click();
}

function printAllQR() {
  if (!appData.tables.length || typeof QRCode === "undefined") return;
  document.getElementById("printHotelName").textContent = appData.profile.name;
  const grid = document.getElementById("printGrid");
  grid.innerHTML = "";

  appData.tables.forEach(t => {
    const card = document.createElement("div");
    card.className = "print-card";
    const h3 = document.createElement("h3");
    h3.textContent = t.name;
    const qrDiv = document.createElement("div");
    qrDiv.className = "qr-box";
    const urlP = document.createElement("p");
    urlP.textContent = getTableURL(t);
    card.append(h3, qrDiv, urlP);
    grid.appendChild(card);

    new QRCode(qrDiv, { text: getTableURL(t), width: 140, height: 140 });
  });

  setTimeout(() => window.print(), 400);
}

/* ---------- BACKUP & EXPORT ---------- */
function exportJSON() {
  const blob = new Blob([JSON.stringify(appData, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `tableleaf-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportCSV() {
  const rows = [["ID", "Name", "Category", "Price", "Dietary Type", "Available", "Description"]];
  appData.foods.forEach(f => {
    rows.push([
      f.id,
      `"${String(f.name).replace(/"/g, '""')}"`,
      `"${String(f.category).replace(/"/g, '""')}"`,
      f.price,
      f.type,
      f.available ? "Yes" : "No",
      `"${String(f.desc || "").replace(/"/g, '""')}"`
    ]);
  });
  const blob = new Blob([rows.map(r => r.join(",")).join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "tableleaf-menu.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importJSON(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!parsed.profile || !Array.isArray(parsed.foods)) throw new Error();
      if (!confirm("Replace current menu with imported backup?")) return;
      appData = normalizeData(parsed);
      cart = {};
      await persistState();
      renderProfile();
      renderMenu();
      renderCart();
      renderAdmin();
      showToast("Backup restored!");
    } catch {
      alert("Invalid TableLeaf JSON backup file.");
    } finally {
      e.target.value = "";
    }
  };
  reader.readAsText(file);
}

async function resetData() {
  if (!confirm("Reset everything back to demo data?")) return;
  appData = JSON.parse(JSON.stringify(DEFAULT_DATA));
  cart = {};
  await persistState();
  renderProfile();
  renderMenu();
  renderCart();
  renderAdmin();
  showToast("Demo data restored");
}

/* ---------- SERVICE WORKER & BOOT ---------- */
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

(async function init() {
  await loadState();
  if (isAdminUnlocked) {
    document.getElementById("adminTab").textContent = "Manage 🔓";
  }
  renderProfile();
  renderMenu();
  renderCart();
})();
