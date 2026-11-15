import { addEquipment, bookEquipment, getEquipment, getSession } from "./api.js";
import "./qr-generator.js";
import "./qr-scanner.js";

const CATEGORIES = ["All equipment", "Sensors", "Microcontrollers", "Actuators", "Power", "Other"];
const CATEGORY_COLORS = {
  Sensors: "bg-emerald-50 text-emerald-800",
  Microcontrollers: "bg-indigo-50 text-indigo-800",
  Actuators: "bg-orange-50 text-orange-800",
  Power: "bg-violet-50 text-violet-800"
};
const REFRESH_INTERVAL = 30000;

let equipment = [];
let studentFilter = "All equipment";
let adminFilter = "All equipment";
let refreshTimer;
let qrGenerator = null;
let qrScanner = null;

const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
})[character]);

function getId(item) {
  return item.qr_id ?? item.equipment_id ?? item.id ?? "";
}

function getEquipmentId(item) {
  return item.id ?? item.equipment_id ?? "";
}

function getName(item) {
  return item.name ?? item.equipment_name ?? "Unnamed equipment";
}

function getCategory(item) {
  const category = String(item.category ?? "");
  return CATEGORIES.includes(category) && category !== "All equipment" ? category : "Other";
}

function getAvailable(item) {
  const value = item.available_qty ?? item.available_count ?? item.available ?? item.quantity ?? 0;
  const count = Number(value);
  return Number.isFinite(count) ? Math.max(0, count) : 0;
}

function getImage(item) {
  const image = item.image_url ?? item.image_path ?? item.image ?? item.photo_url ?? item.photo ?? "";
  if (typeof image !== "string" || !image.trim()) return "";
  const value = image.trim();
  if (/^uploads\/[a-z0-9_-]+\.(?:png|jpe?g|webp)$/i.test(value)) return `../backend/${value}`;
  if (/^(https?:\/\/|\/|\.\/|\.\.\/)/i.test(value)) return value;
  if (/^data:image\/(?:png|jpeg|webp);base64,/i.test(value)) return value;
  return "";
}

function getDescription(item) {
  return item.description ?? item.details ?? "Available to borrow from the robotics lab.";
}

function categoryCount(category) {
  return equipment.filter((item) => category === "All equipment" || getCategory(item) === category).length;
}

function renderFilters(root, selected, onAttribute) {
  root.innerHTML = CATEGORIES.map((category) => `
    <button type="button" class="rounded-md px-3 py-2 text-sm font-semibold transition ${selected === category ? "border border-forest/10 bg-[#e8eee6] text-forest" : "text-slate-600 hover:bg-slate-100 hover:text-ink"}"
      data-filter="${escapeHtml(category)}" aria-pressed="${selected === category}">
      ${escapeHtml(category)} <span class="ml-1 font-mono text-xs text-slate-500">${categoryCount(category)}</span>
    </button>`).join("");
  root.onclick = (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    onAttribute(button.dataset.filter);
  };
}

function filteredEquipment(selected, query) {
  const needle = query.trim().toLowerCase();
  return equipment.filter((item) => {
    const categoryMatches = selected === "All equipment" || getCategory(item) === selected;
    const text = `${getName(item)} ${getCategory(item)} ${getId(item)} ${item.location ?? ""}`.toLowerCase();
    return categoryMatches && (!needle || text.includes(needle));
  });
}

function imageMarkup(item, className = "h-full w-full object-cover") {
  const image = getImage(item);
  if (!image) {
    return `<div class="grid h-full w-full place-items-center bg-gradient-to-br from-[#e7eee5] to-[#dce8df] text-4xl text-forest/60" role="img" aria-label="No equipment photo">⌁</div>`;
  }
  return `<img class="${className}" src="${escapeHtml(image)}" alt="${escapeHtml(getName(item))}" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><div hidden class="grid h-full w-full place-items-center bg-[#e7eee5] text-4xl text-forest/60" role="img" aria-label="Photo unavailable">⌁</div>`;
}

function studentCard(item) {
  const available = getAvailable(item);
  const category = getCategory(item);
  const id = getId(item);
  return `<article class="group overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-card">
    <div class="relative h-44 overflow-hidden bg-[#e7eee5] sm:h-48">
      ${imageMarkup(item)}
    <span class="absolute left-3 top-3 rounded-md bg-white/95 px-2.5 py-1.5 font-mono text-[11px] font-medium tracking-wide text-forest">${escapeHtml(category)}</span>
    <span class="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold ${available > 0 ? "bg-emerald-50/95 text-emerald-800" : "bg-red-50/95 text-red-700"}">
        <span class="h-1.5 w-1.5 rounded-full ${available > 0 ? "bg-emerald-500" : "bg-red-500"}"></span>${available > 0 ? `Available (${available} left)` : "Out of Stock"}
      </span>
    </div>
  <div class="p-4 sm:p-5">
    <div class="flex items-start justify-between gap-3"><h3 class="font-display text-lg font-bold leading-6 text-ink">${escapeHtml(getName(item))}</h3><span class="shrink-0 pt-1 font-mono text-xs text-slate-500">${escapeHtml(id || "—")}</span></div>
    <p class="mt-2 min-h-10 text-sm leading-6 text-slate-600">${escapeHtml(getDescription(item))}</p>
    <div class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
      <span class="max-w-[55%] truncate text-xs text-slate-600">${escapeHtml(item.location || "Robotics lab")}</span>
      <button type="button" data-book="${escapeHtml(getEquipmentId(item))}" ${available < 1 ? "disabled" : ""} class="rounded-md px-3.5 py-2.5 text-sm font-bold ${available > 0 ? "bg-forest text-white hover:bg-emerald-950" : "cursor-not-allowed bg-slate-100 text-slate-500"}">Book equipment <span class="ml-1 text-leaf">↗</span></button>
      </div>
    </div>
  </article>`;
}

function renderStudent() {
  const filterRoot = document.getElementById("student-filters");
  const grid = document.getElementById("student-equipment");
  const visible = filteredEquipment(studentFilter, document.getElementById("student-search").value);
  renderFilters(filterRoot, studentFilter, (category) => {
    studentFilter = category;
    renderStudent();
  });
  grid.innerHTML = visible.map(studentCard).join("");
  document.getElementById("student-empty").classList.toggle("hidden", visible.length !== 0);
  document.getElementById("student-item-count").textContent = equipment.length;
  grid.onclick = async (event) => {
    const button = event.target.closest("[data-book]");
    if (!button || button.disabled) return;
    const item = equipment.find((candidate) => String(getEquipmentId(candidate)) === button.dataset.book);
    if (!item) return;
    try {
      const session = await getSession();
      if (!session.authenticated || session.user.role !== "student") {
        toast("Sign in with a student account to book equipment.", true);
        window.location.assign("login.html");
        return;
      }
      document.getElementById("booking-equipment-id").value = getEquipmentId(item);
      document.getElementById("booking-item-name").textContent = `${getName(item)} · ${getId(item)}`;
      document.getElementById("booking-user").textContent = `Booking as ${session.user.full_name || session.user.student_name}`;
      document.getElementById("booking-modal").showModal();
    } catch (error) {
      toast(error.message, true);
    }
  };
}

function renderSummary() {
  const categories = ["Sensors", "Microcontrollers", "Actuators", "Power"];
  const total = equipment.reduce((sum, item) => sum + getAvailable(item), 0);
  const summary = [{ category: "All categories", quantity: total }, ...categories.map((category) => ({
    category,
    quantity: equipment.filter((item) => getCategory(item) === category).reduce((sum, item) => sum + getAvailable(item), 0)
  }))];
  document.getElementById("admin-summary").innerHTML = summary.map((entry, index) => `
    <article class="rounded-lg border border-slate-200 ${index === 0 ? "bg-[#e2eee4]" : "bg-white"} p-4 shadow-sm sm:p-5">
      <p class="font-mono text-xs font-medium tracking-wide text-slate-600">${escapeHtml(entry.category)}</p>
      <p class="mt-3 font-display text-3xl font-extrabold leading-none tracking-tight text-ink sm:text-4xl">${entry.quantity}<span class="ml-2 font-body text-sm font-medium text-slate-600">units</span></p>
    </article>`).join("");
}

function adminCard(item) {
  const category = getCategory(item);
  const available = getAvailable(item);
  return `<article class="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
    <div class="relative h-40 overflow-hidden bg-[#e7eee5] sm:h-44">${imageMarkup(item)}
      <span class="absolute left-3 top-3 rounded-md px-2.5 py-1.5 font-mono text-[11px] font-medium ${CATEGORY_COLORS[category] || "bg-slate-100 text-slate-700"}">${escapeHtml(category)}</span>
      <span class="absolute right-3 top-3 rounded-md bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-slate-700">${available} available</span>
    </div>
    <div class="p-4 sm:p-5">
      <div class="flex items-start justify-between gap-2"><h3 class="font-display text-lg font-bold leading-6">${escapeHtml(getName(item))}</h3><span class="shrink-0 rounded-md bg-[#f2f4ef] px-2 py-1 font-mono text-xs text-forest">${escapeHtml(getId(item) || "NO QR ID")}</span></div>
      <p class="mt-2 text-sm leading-6 text-slate-600">${escapeHtml(getDescription(item))}</p>
      <div class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <span class="truncate pr-2 text-xs text-slate-600">${escapeHtml(item.location || "Robotics lab")}</span>
        <button type="button" data-qr-action="generate" data-qr-id="${escapeHtml(getId(item))}" class="shrink-0 rounded-md border border-forest/20 px-3 py-2.5 text-sm font-bold text-forest hover:bg-[#edf2eb]">Generate QR</button>
      </div>
    </div>
  </article>`;
}

function renderAdmin() {
  const filterRoot = document.getElementById("admin-filters");
  const grid = document.getElementById("admin-equipment");
  const visible = filteredEquipment(adminFilter, document.getElementById("admin-search").value);
  renderFilters(filterRoot, adminFilter, (category) => {
    adminFilter = category;
    renderAdmin();
  });
  grid.innerHTML = visible.map(adminCard).join("");
  document.getElementById("admin-empty").classList.toggle("hidden", visible.length !== 0);
  document.getElementById("admin-count").textContent = `${equipment.length} items`;
  renderSummary();
}

function setStatus(page, message, isError = false) {
  const status = document.getElementById(`${page}-status`);
  status.textContent = message;
  status.className = `py-3 text-sm ${isError ? "text-red-700" : "text-slate-600"}`;
}

function toast(message, isError = false) {
  const region = document.getElementById("toast-region");
  const element = document.createElement("div");
  element.className = `rounded-md px-4 py-3 text-sm text-white shadow-lg ${isError ? "bg-red-800" : "bg-forest"}`;
  element.textContent = message;
  region.append(element);
  window.setTimeout(() => element.remove(), 4500);
}

async function loadEquipment({ silent = false } = {}) {
  const page = document.body.dataset.page;
  if (!silent) setStatus(page, "Loading equipment…");
  try {
    equipment = await getEquipment();
    if (qrGenerator) qrGenerator.setItems(equipment);
    if (page === "student") renderStudent();
    else renderAdmin();
    setStatus(page, `Showing live inventory · Updated ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`);
  } catch (error) {
    console.error("Could not load equipment from the ROLIM API.", error);
    setStatus(page, error.message, true);
  }
}

async function handleBooking(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('[type="submit"]');
  const data = new FormData(form);
  submit.disabled = true;
  try {
    await bookEquipment({
      equipment_id: data.get("equipment_id")
    });
    form.reset();
    document.getElementById("booking-modal").close();
    toast("Booking request sent to the lab team.");
    await loadEquipment({ silent: true });
  } catch (error) {
    console.error("Could not submit booking request.", error);
    toast(error.message, true);
  } finally {
    submit.disabled = false;
  }
}

async function handleAddEquipment(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('[type="submit"]');
  const photo = form.elements.image.files[0];
  if (photo && (!["image/png", "image/jpeg", "image/webp"].includes(photo.type) || photo.size > 5 * 1024 * 1024)) {
    toast("Choose a PNG, JPG, or WebP photo smaller than 5 MB.", true);
    return;
  }
  submit.disabled = true;
  const data = new FormData(form);
  try {
    await addEquipment(data);
    form.reset();
    document.getElementById("equipment-modal").close();
    toast("Equipment added to inventory.");
    adminFilter = "All equipment";
    await loadEquipment({ silent: true });
  } catch (error) {
    console.error("Could not add equipment.", error);
    toast(error.message, true);
  } finally {
    submit.disabled = false;
  }
}

function wireCommonInteractions() {
  document.querySelectorAll("[data-close-dialog]").forEach((button) => {
    button.addEventListener("click", () => button.closest("dialog").close());
  });
  document.querySelectorAll("dialog").forEach((dialog) => {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });
  const qrModal = document.getElementById("qr-modal");
  if (qrModal) {
    qrModal.addEventListener("close", () => {
      if (qrScanner) {
        qrScanner.stop().catch((error) => {
          console.error("Could not stop the ROLIM QR scanner.", error);
        });
      }
    });
  }
  document.querySelectorAll("[data-current-year]").forEach((element) => {
    element.textContent = new Date().getFullYear();
  });
}

function startStudentPage() {
  document.getElementById("student-search").addEventListener("input", renderStudent);
  document.getElementById("booking-form").addEventListener("submit", handleBooking);
  renderStudent();
  loadEquipment();
  refreshTimer = window.setInterval(() => {
    if (!document.hidden) loadEquipment({ silent: true });
  }, REFRESH_INTERVAL);
}

function startAdminPage() {
  document.getElementById("admin-search").addEventListener("input", renderAdmin);
  document.getElementById("open-add-equipment").addEventListener("click", () => document.getElementById("equipment-modal").showModal());
  document.getElementById("equipment-form").addEventListener("submit", handleAddEquipment);
  document.getElementById("admin-equipment").addEventListener("click", (event) => {
    const button = event.target.closest('[data-qr-action="generate"]');
    if (button && qrGenerator) qrGenerator.open(button.dataset.qrId);
  });
  document.querySelectorAll('[data-qr-action="scan"]').forEach((button) => {
    button.addEventListener("click", openQrModal);
  });
  qrGenerator = window.ROLIMQRGenerator.init({ items: equipment });
  renderAdmin();
  loadEquipment();
  refreshTimer = window.setInterval(() => {
    if (!document.hidden) loadEquipment({ silent: true });
  }, REFRESH_INTERVAL);
}

function openQrModal() {
  const dialog = document.getElementById("qr-modal");
  document.getElementById("qr-modal-title").textContent = "Scan equipment return";
  document.getElementById("qr-modal-copy").textContent = "Scan an equipment QR label to record the oldest active booking as returned.";
  dialog.showModal();
  try {
    if (!qrScanner) {
      qrScanner = window.ROLIMQRScanner.init({
        containerId: "qr-scanner",
        endpoint: "../backend/api/return.php",
        onReturned: () => loadEquipment({ silent: true })
      });
    }
    qrScanner.start();
  } catch (error) {
    console.error("Could not initialize the ROLIM QR scanner.", error);
    document.getElementById("qr-modal-copy").textContent = `QR scanner unavailable: ${error.message}`;
  }
}

wireCommonInteractions();
if (document.body.dataset.page === "student") startStudentPage();
if (document.body.dataset.page === "admin") startAdminPage();
window.addEventListener("pagehide", () => window.clearInterval(refreshTimer));
