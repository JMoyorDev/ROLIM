import {
  addEquipment, bookEquipment, collectBooking, deleteCategory as deleteCategoryRequest,
  deleteEquipment as deleteEquipmentRequest, getBookings, getInventory, getSession, returnBooking
} from "./api.js";
import "./qr-generator.js";
import "./qr-scanner.js";

const ALL_EQUIPMENT = "All equipment";
const CATEGORY_COLORS = {
  Sensors: "bg-emerald-50 text-emerald-800",
  Microcontrollers: "bg-indigo-50 text-indigo-800",
  Actuators: "bg-orange-50 text-orange-800",
  Power: "bg-violet-50 text-violet-800"
};
const REFRESH_INTERVAL = 30000;

let equipment = [];
let categories = [];
let studentFilter = ALL_EQUIPMENT;
let adminFilter = ALL_EQUIPMENT;
let refreshTimer;
let qrGenerator = null;
let qrScanner = null;
let qrItemsSignature = "";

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
  return categories.some((entry) => entry.name === category) ? category : "Other";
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

function renderFilters(root, selected, onAttribute) {
  const filterCategories = [ALL_EQUIPMENT, ...categories.map((category) => category.name)];
  root.innerHTML = filterCategories.map((category) => `
    <button type="button" class="rounded-md px-3 py-2 text-sm font-semibold transition ${selected === category ? "border border-forest/10 bg-[#e8eee6] text-forest" : "text-slate-600 hover:bg-slate-100 hover:text-ink"}"
      data-filter="${escapeHtml(category)}" aria-pressed="${selected === category}">
      ${escapeHtml(category)}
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
    const categoryMatches = selected === ALL_EQUIPMENT || getCategory(item) === selected;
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
  const available = Number(item.bookable_qty ?? getAvailable(item));
  const category = getCategory(item);
  return `<article class="group overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-card">
    <div class="relative h-44 overflow-hidden bg-[#e7eee5] sm:h-48">
      ${imageMarkup(item)}
    <span class="absolute left-3 top-3 rounded-md bg-white/95 px-2.5 py-1.5 font-mono text-[11px] font-medium tracking-wide text-forest">${escapeHtml(category)}</span>
    <span class="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold ${available > 0 ? "bg-emerald-50/95 text-emerald-800" : "bg-red-50/95 text-red-700"}">
        <span class="h-1.5 w-1.5 rounded-full ${available > 0 ? "bg-emerald-500" : "bg-red-500"}"></span>${available > 0 ? `Available (${available} left)` : "Out of Stock"}
      </span>
    </div>
  <div class="p-4 sm:p-5">
    <div class="flex items-start justify-between gap-3"><h3 class="font-display text-lg font-bold leading-6 text-ink">${escapeHtml(getName(item))}</h3></div>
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
  const total = equipment.reduce((sum, item) => sum + getAvailable(item), 0);
  const summary = [{ category: "All categories", quantity: total }, ...categories.map((category) => ({
    category: category.name,
    quantity: equipment.filter((item) => getCategory(item) === category.name).reduce((sum, item) => sum + getAvailable(item), 0)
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
  const firstUnit = Array.isArray(item.units) ? item.units[0] : null;
  return `<article class="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm">
    <div class="relative h-40 overflow-hidden bg-[#e7eee5] sm:h-44">${imageMarkup(item)}
      <span class="absolute left-3 top-3 rounded-md px-2.5 py-1.5 font-mono text-[11px] font-medium ${CATEGORY_COLORS[category] || "bg-slate-100 text-slate-700"}">${escapeHtml(category)}</span>
      <span class="absolute right-3 top-3 rounded-md bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-slate-700">${available} available</span>
    </div>
    <div class="p-4 sm:p-5">
      <div class="flex items-start justify-between gap-2"><h3 class="font-display text-lg font-bold leading-6">${escapeHtml(getName(item))}</h3><span class="shrink-0 rounded-md bg-[#f2f4ef] px-2 py-1 font-mono text-xs text-forest">${Array.isArray(item.units) ? item.units.length : 0} items</span></div>
      <p class="mt-2 text-sm leading-6 text-slate-600">${escapeHtml(getDescription(item))}</p>
      <div class="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <span class="truncate pr-2 text-xs text-slate-600">${escapeHtml(item.location || `${Array.isArray(item.units) ? item.units.length : 0} individual items`)}</span>
        <div class="flex flex-wrap gap-2">
          ${firstUnit ? `<button type="button" data-qr-action="generate" data-qr-id="${escapeHtml(firstUnit.qr_id)}" class="shrink-0 rounded-md border border-forest/20 px-3 py-2.5 text-sm font-bold text-forest hover:bg-[#edf2eb]">Generate item QR</button>` : ""}
          <button type="button" data-delete-equipment="${escapeHtml(getEquipmentId(item))}" class="shrink-0 rounded-md border border-red-200 px-3 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50">Delete equipment</button>
        </div>
      </div>
    </div>
  </article>`;
}

function formatBookingDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

function renderBookings(bookings) {
  const rows = document.getElementById("booking-rows");
  rows.innerHTML = bookings.map((booking) => {
    const statusClass = booking.status === "Booked"
      ? "bg-amber-50 text-amber-800"
      : booking.status === "Collected"
        ? "bg-blue-50 text-blue-800"
        : "bg-emerald-50 text-emerald-800";
    const action = booking.status === "Booked"
      ? `<button type="button" data-collect-booking="${booking.id}" class="rounded-md bg-forest px-3 py-2 text-xs font-bold text-white hover:bg-emerald-950">Mark collected</button>`
      : booking.status === "Collected"
        ? `<button type="button" data-return-booking="${booking.id}" class="rounded-md border border-forest/20 px-3 py-2 text-xs font-bold text-forest hover:bg-[#edf2eb]">Mark returned</button>`
        : "—";
    return `
    <tr>
      <td class="px-4 py-3 font-semibold text-ink">${escapeHtml(booking.student_name || "Unknown student")}</td>
      <td class="px-4 py-3 text-slate-600"><span class="block font-mono text-xs">${escapeHtml(booking.student_id || "—")}</span><span class="block text-xs">${escapeHtml(booking.department || "Department not recorded")}</span></td>
      <td class="px-4 py-3"><span class="block font-semibold">${escapeHtml(booking.equipment_name)}</span><span class="text-xs text-slate-600">${escapeHtml(booking.category)}</span></td>
      <td class="px-4 py-3">1</td>
      <td class="px-4 py-3 font-mono text-xs">${escapeHtml(booking.qr_id || "—")}</td>
      <td class="px-4 py-3"><span class="rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass}">${escapeHtml(booking.status)}</span></td>
      <td class="px-4 py-3 text-xs text-slate-600"><span class="block">Booked ${escapeHtml(formatBookingDate(booking.booked_at))}</span><span class="block">${booking.collected_at ? `Collected ${escapeHtml(formatBookingDate(booking.collected_at))}` : ""}</span><span class="block">${booking.returned_at ? `Returned ${escapeHtml(formatBookingDate(booking.returned_at))}` : ""}</span></td>
      <td class="px-4 py-3">${action}</td>
    </tr>`;
  }).join("");
  document.getElementById("booking-empty").classList.toggle("hidden", bookings.length !== 0);
}

function syncQrGenerator() {
  const items = equipment.flatMap((item) => (Array.isArray(item.units) ? item.units : []).map((unit) => ({
    id: unit.qr_id,
    name: getName(item),
    category: getCategory(item)
  })));
  const signature = JSON.stringify({ items, categories });
  if (qrGenerator && signature === qrItemsSignature) return;
  if (!window.ROLIMQRGenerator) {
    toast("The QR generator could not be loaded.", true);
    return;
  }
  if (!qrGenerator) {
    qrGenerator = window.ROLIMQRGenerator.init({ items, categories });
  } else {
    qrGenerator.setItems(items);
    qrGenerator.setCategories(categories);
  }
  qrItemsSignature = signature;
}

function openQrScanner() {
  const modal = document.getElementById("qr-scan-modal");
  if (!modal.open) modal.showModal();
  if (qrScanner) return;
  if (!window.ROLIMQRScanner) {
    toast("The QR scanner could not be loaded.", true);
    return;
  }
  try {
    qrScanner = window.ROLIMQRScanner.init({
      endpoint: "../backend/api/return.php",
      onReturned: async () => {
        await Promise.all([loadEquipment({ silent: true }), loadBookings()]);
        toast("Item returned and inventory updated.");
      }
    });
  } catch (error) {
    toast(error.message, true);
  }
}

async function loadBookings() {
  const status = document.getElementById("booking-status");
  try {
    const bookings = await getBookings();
    renderBookings(bookings);
    status.textContent = `Showing ${bookings.length} booking${bookings.length === 1 ? "" : "s"}.`;
    status.className = "py-3 text-sm text-slate-600";
  } catch (error) {
    console.error("Could not load student bookings.", error);
    status.textContent = error.message;
    status.className = "py-3 text-sm text-red-700";
  }
}

async function updateBookingStatus(bookingId, action) {
  const isCollecting = action === "collect";
  const confirmation = isCollecting
    ? "Confirm that the student has physically taken this item out of the lab?"
    : "Confirm that this item has physically been returned to the lab?";
  if (!window.confirm(confirmation)) return;
  try {
    if (isCollecting) {
      await collectBooking(bookingId);
      toast("Item marked collected; in-lab stock decreased.");
    } else {
      await returnBooking(bookingId);
      toast("Item marked returned; in-lab stock increased.");
    }
    await Promise.all([loadEquipment({ silent: true }), loadBookings()]);
  } catch (error) {
    console.error(`Could not mark booking ${bookingId} as ${action === "collect" ? "collected" : "returned"}.`, error);
    toast(error.message, true);
  }
}

function renderAdmin() {
  const filterRoot = document.getElementById("admin-filters");
  const grid = document.getElementById("admin-equipment");
  if (adminFilter !== ALL_EQUIPMENT && !categories.some((category) => category.name === adminFilter)) {
    adminFilter = ALL_EQUIPMENT;
  }
  const categorySelect = document.querySelector('#equipment-form select[name="category"]');
  const selectedCategory = categorySelect.value;
  categorySelect.replaceChildren(...categories.map((category) => new Option(category.name, category.name)));
  if (categories.some((category) => category.name === selectedCategory)) {
    categorySelect.value = selectedCategory;
  } else if (categories.length > 0) {
    categorySelect.value = categories[0].name;
  }
  document.getElementById("open-add-equipment").disabled = categories.length === 0;
  document.getElementById("admin-category-list").innerHTML = categories.map((category) => {
    const itemCount = equipment.filter((item) => item.category === category.name).length;
    return `<div class="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-3 py-2">
      <span class="text-sm font-semibold">${escapeHtml(category.name)} <span class="font-normal text-slate-500">· ${itemCount} item${itemCount === 1 ? "" : "s"}</span></span>
      <button type="button" data-delete-category="${escapeHtml(category.name)}" ${itemCount > 0 ? "disabled title=\"Delete all equipment in this category first\"" : ""} class="rounded-md border border-red-200 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50">Delete</button>
    </div>`;
  }).join("");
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
    const inventory = await getInventory();
    equipment = inventory.equipment;
    categories = inventory.categories;
    if (page === "student") renderStudent();
    else {
      renderAdmin();
      syncQrGenerator();
    }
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
    adminFilter = ALL_EQUIPMENT;
    await loadEquipment({ silent: true });
  } catch (error) {
    console.error("Could not add equipment.", error);
    toast(error.message, true);
  } finally {
    submit.disabled = false;
  }
}

async function handleDeleteEquipment(equipmentId) {
  const item = equipment.find((candidate) => String(getEquipmentId(candidate)) === equipmentId);
  if (!item || !window.confirm(`Delete "${getName(item)}"? Its returned booking history will also be deleted. Equipment with items not yet returned cannot be deleted.`)) {
    return;
  }
  try {
    await deleteEquipmentRequest(equipmentId);
    toast("Equipment deleted.");
    await Promise.all([loadEquipment({ silent: true }), loadBookings()]);
  } catch (error) {
    console.error("Could not delete equipment.", error);
    toast(error.message, true);
  }
}

async function handleDeleteCategory(category) {
  if (!window.confirm(`Delete the "${category}" category? Only empty categories can be deleted.`)) {
    return;
  }
  try {
    await deleteCategoryRequest(category);
    toast("Category deleted.");
    await loadEquipment({ silent: true });
  } catch (error) {
    console.error("Could not delete category.", error);
    toast(error.message, true);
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
    const deleteButton = event.target.closest("[data-delete-equipment]");
    if (deleteButton) {
      handleDeleteEquipment(deleteButton.dataset.deleteEquipment);
      return;
    }
    const button = event.target.closest('[data-qr-action="generate"]');
    if (button && qrGenerator) qrGenerator.open(button.dataset.qrId);
  });
  document.getElementById("admin-category-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-delete-category]");
    if (button && !button.disabled) handleDeleteCategory(button.dataset.deleteCategory);
  });
  document.getElementById("booking-rows").addEventListener("click", (event) => {
    const collectButton = event.target.closest("[data-collect-booking]");
    if (collectButton) {
      updateBookingStatus(collectButton.dataset.collectBooking, "collect");
      return;
    }
    const returnButton = event.target.closest("[data-return-booking]");
    if (returnButton) updateBookingStatus(returnButton.dataset.returnBooking, "return");
  });
  document.querySelectorAll('[data-qr-action="scan"]').forEach((button) => {
    button.addEventListener("click", openQrScanner);
  });
  document.getElementById("qr-scan-modal").addEventListener("close", () => {
    if (qrScanner) {
      qrScanner.stop().catch((error) => toast(`Could not stop camera: ${error.message}`, true));
    }
  });
  renderAdmin();
  loadEquipment();
  loadBookings();
  refreshTimer = window.setInterval(() => {
    if (!document.hidden) {
      loadEquipment({ silent: true });
      loadBookings();
    }
  }, REFRESH_INTERVAL);
}

wireCommonInteractions();
if (document.body.dataset.page === "student") startStudentPage();
if (document.body.dataset.page === "admin") startAdminPage();
window.addEventListener("pagehide", () => window.clearInterval(refreshTimer));
